/**
 * Standalone Production LGWeb Rig Server (`npm run server`, default port 3000).
 *
 * Serves:
 *  1. Drop-in `LiquidGalaxyLAB/lg-server` HTTP REST endpoints (`/ping`, `/api/lg-connection/*`)
 *  2. WebSocket multi-PC panoramic screen sync (`ws://host:3000` and `ws://host:3000/lgws`)
 *  3. Built static LGWeb frontend from `dist/` (after `npm run build`), so one server powers the whole rig!
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createLgWebRigController } from './lgwebHandler.mjs';

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.kml': 'application/vnd.google-earth.kml+xml',
};

const rig = createLgWebRigController();

const server = http.createServer(async (req, res) => {
  const handled = await rig.handleHttp(req, res);
  if (handled) return;

  // Serve built static frontend from `dist/` if available
  const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  let relPath = decodeURIComponent(urlObj.pathname);
  if (relPath === '/') relPath = '/index.html';

  const safePath = path.normalize(path.join(DIST_DIR, relPath));
  if (safePath.startsWith(DIST_DIR) && fs.existsSync(safePath) && fs.statSync(safePath).isFile()) {
    const ext = path.extname(safePath).toLowerCase();
    const base = path.basename(safePath).toLowerCase();
    const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream' };
    if (base === 'sw.js' || ext === '.webmanifest' || ext === '.html') {
      headers['Cache-Control'] = 'no-cache';
    }
    res.writeHead(200, headers);
    fs.createReadStream(safePath).pipe(res);
    return;
  }

  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(
    JSON.stringify({
      name: 'LG Earth Virtual Liquid Galaxy Rig Server',
      status: 'listening',
      httpApiBase: `http://localhost:${PORT}/api/lg-connection`,
      wsEndpoint: `ws://localhost:${PORT}/lgws`,
      note: 'Run `npm run build` to also serve the LG Earth 3D web screens directly from this port.',
    })
  );
});

rig.attachWebSocket(server);

server.listen(PORT, HOST, () => {
  console.log(`[LGWeb Rig Server] Listening on http://${HOST}:${PORT}`);
  console.log(`[LGWeb Rig Server] Drop-in lg-server REST API: http://localhost:${PORT}/api/lg-connection/*`);
  console.log(`[LGWeb Rig Server] WebSocket rig sync:       ws://localhost:${PORT}/lgws`);
});
