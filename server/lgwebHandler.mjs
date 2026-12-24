import os from 'node:os';
import { WebSocketServer } from 'ws';
import { parseLgShellCommand } from './lgCommandParser.mjs';

/**
 * Checks ngrok's standard local agent API (127.0.0.1:4040/api/tunnels) with a tiny timeout
 * so the LG Earth Rig API QR dialog can auto-fill the live `https://` tunnel URL when running.
 */
async function getNgrokHttpsUrl(preferredPort = '') {
  try {
    const res = await fetch('http://127.0.0.1:4040/api/tunnels', {
      signal: AbortSignal.timeout(250),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const tunnels = Array.isArray(data?.tunnels)
      ? data.tunnels.filter((t) => typeof t?.public_url === 'string' && t.public_url.startsWith('https://'))
      : [];
    if (!tunnels.length) return null;
    if (preferredPort) {
      const exact = tunnels.find((t) => String(t?.config?.addr || '').includes(String(preferredPort)));
      if (exact) return exact.public_url.replace(/\/+$/, '');
    }
    return tunnels[0].public_url.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

function getLanIps() {
  try {
    const nets = os.networkInterfaces();
    const out = [];
    for (const ifaces of Object.values(nets || {})) {
      for (const net of ifaces || []) {
        if ((net.family === 'IPv4' || net.family === 4) && !net.internal && net.address) {
          out.push(net.address);
        }
      }
    }
    return out;
  } catch {
    return [];
  }
}

/**
 * Shared LGWeb Drop-In Liquid Galaxy HTTP REST + WebSocket Rig Receiver.
 *
 * Mounted directly inside:
 *  1. Vite dev server (`vite.config.js`) -> zero-config `npm run dev` on :5173
 *  2. Standalone Node server (`server/lgweb-server.mjs`) -> production rig on :3000
 */
export function createLgWebRigController() {
  const channels = new Map();
  const commandLog = [];
  let lastOrbitTarget = null;
  let commandCounter = 0;

  function joinChannel(ws, channel) {
    if (ws._channel && channels.has(ws._channel)) {
      channels.get(ws._channel).delete(ws);
    }
    ws._channel = channel;
    if (!channels.has(channel)) channels.set(channel, new Set());
    channels.get(channel).add(ws);
  }

  function broadcastToRig(channelName, message, excludeWs = null) {
    const room = channels.get(channelName || 'lgearth-sync-v1');
    if (!room) return 0;
    const raw = typeof message === 'string' ? message : JSON.stringify(message);
    let sent = 0;
    for (const peer of room) {
      if (peer !== excludeWs && peer.readyState === 1) {
        peer.send(raw);
        sent++;
      }
    }
    return sent;
  }

  function summarizePayload(action, p = {}) {
    if (action === 'FLY_TO' || action === 'BUILD_ORBIT') {
      return `${Number(p.latitude).toFixed(3)}°, ${Number(p.longitude).toFixed(3)}° · range ${Math.round(p.elevation || 0)}m · tilt ${Math.round(p.tilt || 0)}°`;
    }
    if (action === 'SEND_KML') {
      const sz = p.kmzBase64 ? `${Math.round((p.kmzBase64.length * 3) / 4)}B KMZ` : `${(p.kml || '').length} bytes`;
      return `${p.filename || 'upload.kml'} (${sz})`;
    }
    if (action === 'TIMELINE_CONTROL') {
      return `Timeline → ${String(p.action || 'toggle').toUpperCase()}${p.speed ? ` (${p.speed}×)` : ''}`;
    }
    if (action === 'TOUR_CONTROL') {
      return `Tour → ${String(p.action || 'toggle').toUpperCase()}`;
    }
    if (action === 'SHOW_BALLOON') return p.title || 'KML HTML Balloon → Right Screen';
    if (action === 'SHOW_LOGO') return p.title || 'KML ScreenOverlay Logo → Left Screen';
    if (action === 'START_ORBIT') return '360° Orbital Fly-Around Active';
    if (action === 'STOP_ORBIT') return 'Orbit Stopped';
    if (action === 'CLEAN_VISUALIZATION') return 'Cleared KML Layers';
    if (action === 'CLEAN_BALLOON') return 'Cleared Right Screen Balloon';
    if (action === 'CLEAN_LOGOS') return 'Cleared Left Screen Logo';
    if (action === 'SET_PLANET') return `Planet → ${String(p.planet || 'earth').toUpperCase()}`;
    if (action === 'RELAUNCH') return 'Rig Reset / Relaunch';
    return p.command || action;
  }

  function dispatchLgCommand(route, action, payload, channel = 'lgearth-sync-v1') {
    const entry = {
      id: ++commandCounter,
      ts: Date.now(),
      time: new Date().toISOString().slice(11, 19) + 'Z',
      route,
      action,
      summary: summarizePayload(action, payload),
    };
    commandLog.unshift(entry);
    if (commandLog.length > 40) commandLog.length = 40;

    const envelope = {
      senderId: 'lgweb-server',
      channel,
      type: 'LG_COMMAND',
      command: {
        id: entry.id,
        action,
        payload,
        route,
        ts: entry.ts,
        time: entry.time,
        summary: entry.summary,
      },
    };

    let delivered = 0;
    if (channel === '*') {
      for (const ch of channels.keys()) {
        delivered += broadcastToRig(ch, { ...envelope, channel: ch });
      }
    } else {
      delivered = broadcastToRig(channel, envelope);
      // Also deliver default-channel API pushes to any active isolated rig simulator rooms
      if (channel === 'lgearth-sync-v1') {
        for (const ch of channels.keys()) {
          if (ch.startsWith('lgweb-rig-')) {
            delivered += broadcastToRig(ch, { ...envelope, channel: ch });
          }
        }
      }
    }
    console.log(`[lgweb-api] ${route} -> ${action} (${entry.summary}) [screens: ${delivered}]`);
    return { entry, delivered };
  }

  function setCors(res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, X-LGWeb-Channel, ngrok-skip-browser-warning, X-Requested-With'
    );
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
    res.setHeader('Access-Control-Max-Age', '86400');
  }

  function sendJson(res, statusCode, body) {
    setCors(res);
    res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(body));
  }

  function readRawBody(req, maxBytes = 15 * 1024 * 1024) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      let total = 0;
      req.on('data', (chunk) => {
        total += chunk.length;
        if (total > maxBytes) {
          reject(new Error('Payload too large'));
          req.destroy();
          return;
        }
        chunks.push(chunk);
      });
      req.on('end', () => resolve(Buffer.concat(chunks)));
      req.on('error', reject);
    });
  }

  function parseMultipart(buffer, contentType) {
    const m = contentType.match(/boundary=(?:"([^"]+)"|([^\s;]+))/i);
    if (!m) return { fields: {}, fileText: '', fileName: '', fileBase64: '' };
    const boundaryBuf = Buffer.from(`--${m[1] || m[2]}`);
    const sepBuf = Buffer.from('\r\n\r\n');

    const fields = {};
    let fileText = '';
    let fileName = '';
    let fileBase64 = '';

    let pos = buffer.indexOf(boundaryBuf);
    while (pos !== -1) {
      const start = pos + boundaryBuf.length;
      if (buffer.subarray(start, start + 2).toString('utf8') === '--') break;
      const nextPos = buffer.indexOf(boundaryBuf, start);
      if (nextPos === -1) break;

      const partBuf = buffer.subarray(start, nextPos);
      const sepIdx = partBuf.indexOf(sepBuf);
      if (sepIdx !== -1) {
        const headerStr = partBuf.subarray(0, sepIdx).toString('utf8');
        let bodyBuf = partBuf.subarray(sepIdx + 4);
        if (bodyBuf.length >= 2 && bodyBuf[bodyBuf.length - 2] === 13 && bodyBuf[bodyBuf.length - 1] === 10) {
          bodyBuf = bodyBuf.subarray(0, bodyBuf.length - 2);
        }
        const nameMatch = headerStr.match(/name="([^"]+)"/i);
        if (nameMatch) {
          const fieldName = nameMatch[1];
          const fnMatch = headerStr.match(/filename="([^"]+)"/i);
          if (fnMatch) {
            fileName = fnMatch[1];
            if (fileName.toLowerCase().endsWith('.kmz')) {
              fileBase64 = bodyBuf.toString('base64');
            } else {
              fileText = bodyBuf.toString('utf8');
            }
          } else {
            fields[fieldName] = bodyBuf.toString('utf8').trim();
          }
        }
      }
      pos = nextPos;
    }

    return { fields, fileText, fileName, fileBase64 };
  }

  async function parseRequestPayload(req) {
    const ct = String(req.headers['content-type'] || '');
    const buf = await readRawBody(req);
    if (!buf.length) return {};

    if (ct.includes('multipart/form-data')) {
      return parseMultipart(buf, ct);
    }
    if (ct.includes('application/json')) {
      try {
        return JSON.parse(buf.toString('utf8'));
      } catch {
        return {};
      }
    }
    const text = buf.toString('utf8');
    try {
      return JSON.parse(text);
    } catch {
      return { rawText: text };
    }
  }

  /**
   * Express/Connect/Node HTTP handler. Returns `true` if handled, `false` to pass through.
   */
  async function handleHttp(req, res) {
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = urlObj.pathname.replace(/\/+$/, '') || '/';

    const isLgRoute =
      pathname === '/ping' ||
      pathname.startsWith('/api/lg-connection/') ||
      pathname.startsWith('/api/lgweb/');

    if (!isLgRoute) return false;

    setCors(res);
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return true;
    }

    const channel =
      req.headers['x-lgweb-channel'] ||
      urlObj.searchParams.get('channel') ||
      'lgearth-sync-v1';

    if (req.method === 'GET' && pathname === '/ping') {
      sendJson(res, 200, {
        message: 'pong@@',
        rig: 'LGWeb Virtual Liquid Galaxy Rig',
        connectedScreens: channels.get(channel)?.size || 0,
      });
      return true;
    }

    if (req.method === 'GET' && pathname === '/api/lg-connection/check-connection') {
      sendJson(res, 200, {
        message: 'Connection Successfull',
        statusCode: 200,
        data: {
          rig: 'LGWeb Virtual Rig',
          channel,
          screens: channels.get(channel)?.size || 0,
        },
      });
      return true;
    }

    if (req.method === 'GET' && pathname === '/api/lgweb/status') {
      const hostPort = String(req.headers.host || '').split(':')[1] || '';
      const ngrokUrl = await getNgrokHttpsUrl(hostPort);
      sendJson(res, 200, {
        statusCode: 200,
        rig: 'LG Earth',
        channel,
        connectedClients: channels.get(channel)?.size || 0,
        lanIps: getLanIps(),
        ngrokUrl,
        activeChannels: Array.from(channels.keys()),
        recentCommands: commandLog.slice(0, 15),
      });
      return true;
    }

    if (req.method === 'GET' && pathname === '/api/lgweb/logs') {
      sendJson(res, 200, { statusCode: 200, logs: commandLog });
      return true;
    }

    if (req.method === 'POST' && pathname.startsWith('/api/lg-connection/')) {
      const endpoint = pathname.slice('/api/lg-connection/'.length);
      let body = {};
      try {
        body = await parseRequestPayload(req);
      } catch (err) {
        sendJson(res, 400, { success: false, message: err.message });
        return true;
      }

      const ok = (message, data = {}) => {
        sendJson(res, 200, { message, statusCode: 200, data });
        return true;
      };

      switch (endpoint) {
        case 'check-connection':
          return ok('Connection Successfull', {
            rig: 'LGWeb Virtual Rig',
            screens: channels.get(channel)?.size || 0,
          });

        case 'connect-lg':
          return ok('Connected to LG', {
            rig: 'LGWeb Virtual Rig',
            screens: channels.get(channel)?.size || 0,
          });

        case 'flyto': {
          const latitude = Number(body.latitude ?? body.lat);
          const longitude = Number(body.longitude ?? body.lng ?? body.lon);
          if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
            sendJson(res, 400, {
              success: false,
              message: 'latitude and longitude are required numbers',
            });
            return true;
          }
          const payload = {
            latitude,
            longitude,
            elevation: Number(body.elevation ?? body.range ?? 150000),
            tilt: Number(body.tilt ?? body.pitch ?? 50),
            bearing: Number(body.bearing ?? body.heading ?? 0),
          };
          const { delivered } = dispatchLgCommand(pathname, 'FLY_TO', payload, channel);
          return ok('FlyTo executed on LGWeb rig', { ...payload, screens: delivered });
        }

        case 'send-kml': {
          const kmzBase64 = body.fileBase64 || body.kmzBase64 || '';
          const kml = body.fileText || body.kml || body.rawText || '';
          const rawFn =
            body.fields?.filename || body.filename || body.fileName || (kmzBase64 ? 'incoming.kmz' : 'incoming.kml');
          if (!kmzBase64 && !kml.trim()) {
            sendJson(res, 400, {
              success: false,
              message: 'Missing KML/KMZ payload (multipart `file` or JSON `{ kml, filename }` / `{ kmzBase64, filename }`)',
            });
            return true;
          }
          const isKmz = Boolean(kmzBase64) || rawFn.toLowerCase().endsWith('.kmz');
          const filename = /\.(kml|kmz|xml)$/i.test(rawFn) ? rawFn : `${rawFn}.${isKmz ? 'kmz' : 'kml'}`;
          const payload = {
            kml,
            kmzBase64: kmzBase64 || undefined,
            assets: body.assets && typeof body.assets === 'object' ? body.assets : undefined,
            autoPlayTour: body.autoPlayTour !== undefined ? Boolean(body.autoPlayTour) : undefined,
            replace: body.replace !== undefined ? Boolean(body.replace) : undefined,
            filename,
          };
          const { delivered } = dispatchLgCommand(pathname, 'SEND_KML', payload, channel);
          return ok(`KML "${filename}" rendered on LG Earth rig`, { filename, screens: delivered });
        }

        case 'timeline':
        case 'timeline/play':
        case 'timeline/pause':
        case 'timeline/toggle': {
          const sub = endpoint.includes('/') ? endpoint.split('/')[1] : '';
          const action = String(sub || body.action || 'toggle').toLowerCase();
          if (!['play', 'pause', 'toggle', 'seek', 'speed', 'loop'].includes(action)) {
            sendJson(res, 400, {
              success: false,
              message: 'timeline action must be play, pause, toggle, seek, speed, or loop',
            });
            return true;
          }
          const payload = {
            action,
            ...(body.currentMs !== undefined ? { currentMs: Number(body.currentMs) } : {}),
            ...(body.progress !== undefined ? { progress: Number(body.progress) } : {}),
            ...(body.speed !== undefined ? { speed: Number(body.speed) } : {}),
            ...(body.loop !== undefined ? { loop: Boolean(body.loop) } : {}),
          };
          const { delivered } = dispatchLgCommand(pathname, 'TIMELINE_CONTROL', payload, channel);
          return ok(`Timeline ${action} executed on LG Earth rig`, { ...payload, screens: delivered });
        }

        case 'tour':
        case 'tour/play':
        case 'tour/pause':
        case 'tour/stop': {
          const sub = endpoint.includes('/') ? endpoint.split('/')[1] : '';
          const action = String(sub || body.action || 'toggle').toLowerCase();
          if (!['play', 'pause', 'toggle', 'stop', 'next', 'prev'].includes(action)) {
            sendJson(res, 400, {
              success: false,
              message: 'tour action must be play, pause, toggle, stop, next, or prev',
            });
            return true;
          }
          const { delivered } = dispatchLgCommand(pathname, 'TOUR_CONTROL', { action }, channel);
          return ok(`Tour ${action} executed on LG Earth rig`, { action, screens: delivered });
        }

        case 'build-orbit': {
          const latitude = Number(body.latitude ?? body.lat);
          const longitude = Number(body.longitude ?? body.lng ?? body.lon);
          lastOrbitTarget = {
            latitude: Number.isFinite(latitude) ? latitude : undefined,
            longitude: Number.isFinite(longitude) ? longitude : undefined,
            elevation: Number(body.elevation ?? body.range ?? 12000),
            tilt: Number(body.tilt ?? 60),
            bearing: Number(body.bearing ?? 0),
          };
          const { delivered } = dispatchLgCommand(pathname, 'BUILD_ORBIT', lastOrbitTarget, channel);
          return ok('Orbit built on LGWeb rig', { ...lastOrbitTarget, screens: delivered });
        }

        case 'start-orbit': {
          const { delivered } = dispatchLgCommand(pathname, 'START_ORBIT', lastOrbitTarget || {}, channel);
          return ok('Orbit started on LGWeb rig', { screens: delivered });
        }

        case 'stop-orbit':
        case 'clean-orbit': {
          const { delivered } = dispatchLgCommand(pathname, 'STOP_ORBIT', {}, channel);
          return ok('Orbit stopped on LGWeb rig', { screens: delivered });
        }

        case 'clean-visualization': {
          const { delivered } = dispatchLgCommand(pathname, 'CLEAN_VISUALIZATION', {}, channel);
          return ok('KML visualization cleaned on LGWeb rig', { screens: delivered });
        }

        case 'show-balloon': {
          const payload = {
            kml: body.kml || '',
            title: body.title || '',
            html: body.html || '',
            screens: Number(body.screens) || 3,
          };
          const { delivered } = dispatchLgCommand(pathname, 'SHOW_BALLOON', payload, channel);
          return ok('Balloon shown on rightmost LGWeb screen', { screens: delivered });
        }

        case 'clean-balloon': {
          const { delivered } = dispatchLgCommand(pathname, 'CLEAN_BALLOON', {}, channel);
          return ok('Balloon cleaned on LGWeb rig', { screens: delivered });
        }

        case 'show-logo': {
          const payload = {
            kml: body.kml || '',
            imageUrl: body.imageUrl || '',
            title: body.title || '',
            screens: Number(body.screens) || 3,
          };
          const { delivered } = dispatchLgCommand(pathname, 'SHOW_LOGO', payload, channel);
          return ok('Logo shown on leftmost LGWeb screen', { screens: delivered });
        }

        case 'clean-logos': {
          const { delivered } = dispatchLgCommand(pathname, 'CLEAN_LOGOS', {}, channel);
          return ok('Logos cleaned on LG Earth rig', { screens: delivered });
        }

        case 'planet':
        case 'set-planet': {
          const planet = String(body.planet || 'earth').toLowerCase();
          if (!['earth', 'moon', 'mars'].includes(planet)) {
            sendJson(res, 400, { success: false, message: 'planet must be earth, moon, or mars' });
            return true;
          }
          const { delivered } = dispatchLgCommand(pathname, 'SET_PLANET', { planet }, channel);
          return ok(`Planet switched to ${planet} on LG Earth rig`, { planet, screens: delivered });
        }

        case 'relaunch-lg':
        case 'reboot-lg':
        case 'shutdown-lg': {
          const { delivered } = dispatchLgCommand(pathname, 'RELAUNCH', { mode: endpoint }, channel);
          return ok(`Executed ${endpoint} on LGWeb virtual rig`, { screens: delivered });
        }

        case 'exec': {
          const cmd = body.command || body.cmd || body.rawText || '';
          const parsed = parseLgShellCommand(cmd);
          if (!parsed) {
            sendJson(res, 400, { success: false, message: 'Missing `command` string' });
            return true;
          }
          const { delivered } = dispatchLgCommand(pathname, parsed.action, parsed.payload, channel);
          return ok(`Parsed LG command → ${parsed.action}`, { parsed, screens: delivered });
        }

        default:
          sendJson(res, 404, { success: false, message: `Unknown LGWeb endpoint: ${pathname}` });
          return true;
      }
    }

    return false;
  }

  /**
   * Attaches WebSocket screen sync & API command broadcasting to any Node `http.Server`.
   * Pass `pathFilter` (e.g. `'/lgws'`) when co-hosting with Vite HMR so HMR upgrades are untouched!
   */
  function attachWebSocket(httpServer, pathFilter = null) {
    const wss = new WebSocketServer({ noServer: true });

    httpServer.on('upgrade', (req, socket, head) => {
      const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      if (pathFilter && urlObj.pathname !== pathFilter) return;

      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    });

    wss.on('connection', (ws) => {
      joinChannel(ws, 'lgearth-sync-v1');
      ws.send(
        JSON.stringify({
          senderId: 'lgweb-server',
          type: 'LG_LOG_HISTORY',
          logs: commandLog.slice(0, 20),
        })
      );

      ws.on('message', (raw) => {
        let msg;
        try {
          msg = JSON.parse(raw.toString());
        } catch {
          return;
        }
        if (msg.type === 'JOIN_CHANNEL' && msg.channel) {
          joinChannel(ws, String(msg.channel));
          return;
        }
        broadcastToRig(msg.channel || ws._channel, raw.toString(), ws);
      });

      ws.on('close', () => {
        if (ws._channel && channels.has(ws._channel)) {
          channels.get(ws._channel).delete(ws);
        }
      });
    });

    return wss;
  }

  return { handleHttp, attachWebSocket, dispatchLgCommand, channels, commandLog };
}
