import { getSampleKmlsForPlanet } from '../kml/sampleKml.js';
import { PLANETS } from '../map/planetaryData.js';
import { renderQrSvg } from './qrCode.js';
import { createAutoMarquee } from './marquee.js';

/**
 * Material 3 Expressive **LGWeb Rig API Receiver & Starter Template Console**.
 *
 * Replaces any notion of SSHing out to a physical rig — LGWeb *IS* the web-based
 * Liquid Galaxy rig! External apps (Flutter controllers, GSoC tools, curl scripts,
 * AI agents) send standard `lg-server` HTTP REST or raw LG shell commands to THIS rig.
 */
export function initApiDialog({ sync, receiver, onToast }) {
  const backdrop = document.getElementById('api-modal-backdrop');
  if (!backdrop) return { open: () => {}, close: () => {}, refreshLogs: () => {}, refreshStatus: () => {} };

  const statusDot = document.getElementById('api-dialog-status-dot');
  const statusTextEl = document.getElementById('api-dialog-status-text');
  const statusMarquee = createAutoMarquee(statusTextEl, { speedPxPerSec: 40, gapPx: 48 });
  const logListEl = document.getElementById('api-log-list');
  const snippetEl = document.getElementById('api-snippet-box');
  const execInput = document.getElementById('api-exec-input');
  const qrBoxEl = document.getElementById('api-qr-box');
  const qrUrlInput = document.getElementById('api-qr-url-input');
  const qrChannelEl = document.getElementById('api-qr-channel');
  const qrHintsEl = document.getElementById('api-qr-hints');
  let activeSnippetTab = 'curl';
  let serverOnline = false;
  let detectedNgrokUrl = '';

  const QR_URL_STORAGE_KEY = 'lgweb.controllerRigUrl';
  const apiBase = `${window.location.origin}/api/lg-connection`;

  function isLocalhostUrl(urlStr) {
    try {
      const h = new URL(urlStr).hostname.toLowerCase();
      return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '0.0.0.0';
    } catch {
      return false;
    }
  }

  function normalizeOriginInput(raw) {
    const trimmed = String(raw || '').trim().replace(/\/+$/, '');
    if (!trimmed) return window.location.origin;
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
  }

  function getActivePublicOrigin() {
    if (qrUrlInput && qrUrlInput.value.trim()) {
      return normalizeOriginInput(qrUrlInput.value);
    }
    const saved = (() => {
      try {
        return localStorage.getItem(QR_URL_STORAGE_KEY) || '';
      } catch {
        return '';
      }
    })();
    if (saved) return normalizeOriginInput(saved);
    return window.location.origin;
  }

  const DEFAULT_CHANNEL = 'lgearth-sync-v1';

  /**
   * Compresses ngrok/Cloudflare tunnel URLs and appends `|<channel>` so the QR
   * stays compact while always populating the exact sync channel on controllers.
   * Decoded natively by controller QR scanners (and falls back cleanly to standard URL/JSON).
   */
  function buildCompactQrPayload() {
    const url = getActivePublicOrigin();
    const channel = sync.channelName || DEFAULT_CHANNEL;
    let short = url;
    try {
      const u = new URL(url);
      const host = u.host.toLowerCase();
      if (u.protocol === 'https:') {
        if (host.endsWith('.ngrok-free.app')) short = `ng:${host.slice(0, -'.ngrok-free.app'.length)}`;
        else if (host.endsWith('.ngrok-free.dev')) short = `nd:${host.slice(0, -'.ngrok-free.dev'.length)}`;
        else if (host.endsWith('.ngrok.app')) short = `na:${host.slice(0, -'.ngrok.app'.length)}`;
        else if (host.endsWith('.ngrok.io')) short = `ni:${host.slice(0, -'.ngrok.io'.length)}`;
        else if (host.endsWith('.trycloudflare.com')) short = `cf:${host.slice(0, -'.trycloudflare.com'.length)}`;
        else short = `h:${host}`;
      }
    } catch {
      // Keep raw URL fallback
    }
    return channel ? `${short}|${channel}` : short;
  }

  function buildQrPayloadString() {
    const url = getActivePublicOrigin();
    const channel = sync.channelName || DEFAULT_CHANNEL;
    return JSON.stringify({ url, channel });
  }

  function buildSnippets() {
    const origin = getActivePublicOrigin();
    const directBase = `${origin}/api/lg-connection`;
    const isNgrok = origin.toLowerCase().includes('ngrok');
    const ngrokCurlHdr = isNgrok ? ` \\\n  -H "ngrok-skip-browser-warning: true"` : '';
    const ngrokJsHdr = isNgrok ? `, 'ngrok-skip-browser-warning': 'true'` : '';

    return {
      curl: `# Fly all connected LG Earth panoramic screens to Tokyo:
curl -X POST ${directBase}/flyto \\
  -H "Content-Type: application/json"${ngrokCurlHdr} \\
  -d '{"latitude":35.6852,"longitude":139.7528,"elevation":4500,"tilt":64,"bearing":30}'

# Push a KML/KMZ file (supports Timelines, <gx:Tour>, & 3D COLLADA):
curl -X POST ${directBase}/send-kml${ngrokCurlHdr} \\
  -F "file=@tour.kml" -F "filename=tour"

# Play or Pause an active KML Timeline from any LG Controller:
curl -X POST ${directBase}/timeline \\
  -H "Content-Type: application/json"${ngrokCurlHdr} \\
  -d '{"action":"toggle"}'

# Display an HTML Balloon on the rightmost screen (+1):
curl -X POST ${directBase}/show-balloon \\
  -H "Content-Type: application/json"${ngrokCurlHdr} \\
  -d '{"title":"Tokyo Bay","html":"<b>Population:</b> 37M<br/>Sent via LG Earth API"}'`,

      js: `// Send commands from any Web / AI / Phone app to this LG Earth rig:
await fetch('${directBase}/flyto', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json'${ngrokJsHdr} },
  body: JSON.stringify({
    latitude: 18.4637, longitude: 73.8683,
    elevation: 3500, tilt: 60, bearing: 22
  })
});`,

      ssh: `# Legacy Liquid Galaxy SSH shell command syntax via /exec:
curl -X POST ${directBase}/exec \\
  -H "Content-Type: application/json"${ngrokCurlHdr} \\
  -d '{"command":"echo \\"flytoview=<LookAt><longitude>0.62</longitude><latitude>41.6176</latitude><range>15000</range><tilt>58</tilt><heading>15</heading></LookAt>\\" > /tmp/query.txt"}'`,
    };
  }

  function renderQrCard() {
    const channel = sync.channelName || 'lgearth-sync-v1';
    if (qrChannelEl) qrChannelEl.textContent = channel;

    const url = getActivePublicOrigin();
    const qrPayload = buildCompactQrPayload();

    if (qrBoxEl) {
      qrBoxEl.title = 'Click to enlarge QR code for scanning';
      try {
        qrBoxEl.innerHTML = renderQrSvg(qrPayload);
      } catch {
        qrBoxEl.innerHTML = `<span class="ms" style="color:#0e1012;font-size:28px;">qr_code_2</span>`;
      }
    }

    if (qrHintsEl) {
      const local = isLocalhostUrl(url);
      const isHttps = url.startsWith('https://');
      const port = window.location.port || '3000';
      const ngrokCmd = `ngrok http ${port}`;
      const chips = [];

      if (detectedNgrokUrl && url !== detectedNgrokUrl) {
        chips.push(
          `<button type="button" class="m3-chip-btn lg-qr-quick" data-qr-preset="${escapeHtml(detectedNgrokUrl)}">Use detected ngrok HTTPS</button>`
        );
      }
      if (!isHttps) {
        chips.push(
          `<button type="button" class="m3-chip-btn lg-qr-quick" data-copy-cmd="${escapeHtml(ngrokCmd)}">Copy: ${escapeHtml(ngrokCmd)}</button>`
        );
      }

      if (isHttps) {
        qrHintsEl.innerHTML = `
          <span class="lg-qr-ok">Ready to scan · HTTPS + wss://</span>
          ${chips.join('')}
        `;
      } else if (local) {
        qrHintsEl.innerHTML = `
          <span class="lg-qr-warn">Run <code>${escapeHtml(ngrokCmd)}</code> and paste the <code>https://</code> URL.</span>
          ${chips.join('')}
        `;
      } else {
        qrHintsEl.innerHTML = `
          <span class="lg-qr-warn">Use an <code>https://</code> URL (e.g. <code>ngrok</code>) for full live sync.</span>
          ${chips.join('')}
        `;
      }
    }
  }

  // Initialize QR URL input from saved override or non-localhost origin
  if (qrUrlInput) {
    const saved = (() => {
      try {
        return localStorage.getItem(QR_URL_STORAGE_KEY) || '';
      } catch {
        return '';
      }
    })();
    qrUrlInput.value = !isLocalhostUrl(window.location.origin)
      ? window.location.origin
      : saved || window.location.origin;

    qrUrlInput.addEventListener('input', () => {
      try {
        const val = qrUrlInput.value.trim();
        if (val) localStorage.setItem(QR_URL_STORAGE_KEY, val);
        else localStorage.removeItem(QR_URL_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
      renderQrCard();
      renderSnippet();
      refreshStatus();
    });
  }

  qrHintsEl?.addEventListener('click', async (e) => {
    const copyBtn = e.target.closest('[data-copy-cmd]');
    if (copyBtn) {
      const cmd = copyBtn.dataset.copyCmd || '';
      try {
        await navigator.clipboard.writeText(cmd);
        onToast?.(`Copied "${cmd}"`, 'ok');
      } catch {
        onToast?.(`Run: ${cmd}`, 'info');
      }
      return;
    }

    const btn = e.target.closest('[data-qr-preset]');
    if (!btn || !qrUrlInput) return;
    const preset = btn.dataset.qrPreset;
    qrUrlInput.value = preset;
    try {
      localStorage.setItem(QR_URL_STORAGE_KEY, preset);
    } catch {
      // Ignore storage errors
    }
    renderQrCard();
    renderSnippet();
    refreshStatus();
  });

  document.getElementById('btn-qr-copy')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(buildQrPayloadString());
      onToast?.('Copied LG Controller QR JSON', 'ok');
    } catch {
      onToast?.('Clipboard unavailable', 'warn');
    }
  });

  // Click QR box to show a crisp enlarged 280px scan view
  qrBoxEl?.addEventListener('click', () => {
    let zoomEl = document.getElementById('lg-qr-zoom-backdrop');
    if (!zoomEl) {
      zoomEl = document.createElement('div');
      zoomEl.id = 'lg-qr-zoom-backdrop';
      zoomEl.className = 'lg-qr-zoom-backdrop';
      zoomEl.innerHTML = `
        <div class="lg-qr-zoom-card">
          <div class="lg-qr-zoom-svg" id="lg-qr-zoom-svg"></div>
          <div class="lg-qr-zoom-meta" id="lg-qr-zoom-meta"></div>
        </div>
      `;
      zoomEl.addEventListener('click', () => zoomEl.classList.remove('open'));
      document.body.appendChild(zoomEl);
    }
    const svgWrap = zoomEl.querySelector('#lg-qr-zoom-svg');
    const metaEl = zoomEl.querySelector('#lg-qr-zoom-meta');
    if (svgWrap) svgWrap.innerHTML = renderQrSvg(buildCompactQrPayload());
    if (metaEl) metaEl.textContent = getActivePublicOrigin();
    zoomEl.classList.add('open');
  });

  function renderSnippet() {
    const snippets = buildSnippets();
    if (snippetEl) snippetEl.textContent = snippets[activeSnippetTab] || snippets.curl;
    document.querySelectorAll('[data-snip]').forEach((b) => {
      b.classList.toggle('active', b.dataset.snip === activeSnippetTab);
    });
  }

  async function checkApiServer() {
    try {
      const res = await fetch('/api/lgweb/status');
      if (res.ok) {
        serverOnline = true;
        const data = await res.json().catch(() => null);
        if (typeof data?.ngrokUrl === 'string' && data.ngrokUrl.startsWith('https://')) {
          detectedNgrokUrl = data.ngrokUrl;
          // Auto-fill live ngrok HTTPS URL whenever the input is still localhost or plain http://
          if (qrUrlInput && !getActivePublicOrigin().startsWith('https://')) {
            qrUrlInput.value = detectedNgrokUrl;
            try {
              localStorage.setItem(QR_URL_STORAGE_KEY, detectedNgrokUrl);
            } catch {
              // Ignore storage errors
            }
          }
          renderQrCard();
          renderSnippet();
        }
      } else {
        const pingRes = await fetch('/ping');
        serverOnline = pingRes.ok;
      }
    } catch {
      serverOnline = false;
    }
    refreshStatus();
    return serverOnline;
  }

  function refreshStatus() {
    const wsState = sync.transportStatus.websocket;
    const screens = sync.getPeers().filter((p) => p.role !== 'controller').length;
    const isLive = serverOnline || wsState === 'connected';
    const directBase = `${getActivePublicOrigin()}/api/lg-connection`;

    if (statusDot) {
      statusDot.className = `m3-status-dot ${isLive ? 'ok' : 'warn'}`;
    }

    statusMarquee.setHtml(
      isLive
        ? `<strong>RIG API LISTENING</strong> — <code>${escapeHtml(directBase)}/*</code> · ${screens} screen${screens === 1 ? '' : 's'} linked`
        : `<strong>BROWSER-ONLY MODE</strong> — Start <code>npm run server</code> to accept external HTTP/API requests on <code>:3000</code>`
    );

    const headerBtn = document.getElementById('btn-open-api');
    if (headerBtn) {
      headerBtn.classList.toggle('connected', isLive);
      const dot = headerBtn.querySelector('.m3-status-dot');
      if (dot) dot.className = `m3-status-dot ${isLive ? 'ok' : 'warn'}`;
    }
  }

  function refreshLogs(logs = receiver.logs) {
    if (!logListEl) return;
    if (!logs.length) {
      logListEl.innerHTML = `<div class="api-log-empty">Waiting for incoming HTTP / LG API requests… Try a test button below or send a <code>curl</code> request.</div>`;
      return;
    }
    logListEl.innerHTML = logs
      .slice(0, 12)
      .map(
        (l) => `
        <div class="api-log-row">
          <span class="api-log-time">${l.time}</span>
          <span class="api-log-act">${escapeHtml(l.action)}</span>
          <span class="api-log-sum">${escapeHtml(l.summary)}</span>
        </div>`
      )
      .join('');
  }

  /**
   * Fires a REAL HTTP POST against this rig's `/api/lg-connection/*` receiver if running,
   * or injects the exact same command locally over BroadcastChannel if running standalone.
   */
  async function fireIncomingTest(endpoint, body, fallbackAction, fallbackPayload) {
    try {
      const res = await fetch(`${apiBase}/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        serverOnline = true;
        refreshStatus();
        return;
      }
    } catch {
      // Server not running — inject locally over BroadcastChannel so test still works!
    }

    sync.emitLocalLgCommand({
      id: Date.now() + Math.random(),
      time: new Date().toISOString().slice(11, 19) + 'Z',
      route: `/api/lg-connection/${endpoint}`,
      action: fallbackAction,
      payload: fallbackPayload,
      summary: `Simulated ${endpoint}`,
    });
  }

  const simFlyBtnLabel = document.getElementById('btn-sim-flyto-label');

  function getActivePlanet() {
    return PLANETS[sync.state.planet || 'earth'] || PLANETS.earth;
  }

  function refreshPlanetLabels() {
    const p = getActivePlanet();
    if (simFlyBtnLabel) simFlyBtnLabel.textContent = p.apiTestTarget.label;
  }

  function open() {
    backdrop.classList.add('open');
    refreshPlanetLabels();
    renderQrCard();
    renderSnippet();
    refreshStatus();
    refreshLogs();
    checkApiServer();
    requestAnimationFrame(() => statusMarquee.measure());
  }

  function close() {
    backdrop.classList.remove('open');
  }

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  document.getElementById('btn-api-close')?.addEventListener('click', close);

  document.querySelectorAll('[data-snip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeSnippetTab = btn.dataset.snip;
      renderSnippet();
    });
  });

  document.getElementById('btn-api-copy')?.addEventListener('click', async () => {
    try {
      const snippets = buildSnippets();
      await navigator.clipboard.writeText(snippets[activeSnippetTab] || '');
      onToast?.('Copied LG Earth API snippet', 'ok');
    } catch {
      onToast?.('Clipboard unavailable', 'warn');
    }
  });

  // Incoming API test simulator buttons
  document.getElementById('btn-sim-flyto')?.addEventListener('click', () => {
    const t = getActivePlanet().apiTestTarget;
    const payload = {
      latitude: t.latitude,
      longitude: t.longitude,
      elevation: t.elevation,
      tilt: t.tilt,
      bearing: t.bearing,
    };
    fireIncomingTest('flyto', payload, 'FLY_TO', payload);
  });

  document.getElementById('btn-sim-kml')?.addEventListener('click', () => {
    const sample = getSampleKmlsForPlanet(sync.state.planet || 'earth')[0];
    const payload = { kml: sample.kml, filename: sample.fileName };
    fireIncomingTest('send-kml', payload, 'SEND_KML', payload);
  });

  document.getElementById('btn-sim-logo')?.addEventListener('click', () => {
    const payload = {
      title: 'Liquid Galaxy Web Rig',
      kml: `<kml><Document><ScreenOverlay><name>LG Earth Mission Control</name></ScreenOverlay></Document></kml>`,
    };
    fireIncomingTest('show-logo', payload, 'SHOW_LOGO', payload);
  });

  document.getElementById('btn-sim-balloon')?.addEventListener('click', () => {
    const payload = {
      title: 'Incoming LG Balloon',
      html: '<b>Status:</b> Live Web Rig Receiver<br/><b>Target:</b> Rightmost Screen (+1)<br/><b>Protocol:</b> Drop-in <code>lg-server</code> REST + WS',
    };
    fireIncomingTest('show-balloon', payload, 'SHOW_BALLOON', payload);
  });

  document.getElementById('btn-sim-orbit')?.addEventListener('click', () => {
    fireIncomingTest('start-orbit', {}, 'START_ORBIT', {});
  });

  document.getElementById('btn-sim-stop-orbit')?.addEventListener('click', () => {
    fireIncomingTest('stop-orbit', {}, 'STOP_ORBIT', {});
  });

  document.getElementById('btn-sim-clean')?.addEventListener('click', async () => {
    await fireIncomingTest('clean-visualization', {}, 'CLEAN_VISUALIZATION', {});
    await fireIncomingTest('clean-balloon', {}, 'CLEAN_BALLOON', {});
    await fireIncomingTest('clean-logos', {}, 'CLEAN_LOGOS', {});
  });

  document.getElementById('btn-sim-exec')?.addEventListener('click', () => {
    const cmd =
      execInput?.value.trim() ||
      'echo "flytoview=<LookAt><longitude>0.62</longitude><latitude>41.6176</latitude><range>18000</range><tilt>58</tilt><heading>15</heading></LookAt>" > /tmp/query.txt';
    fireIncomingTest('exec', { command: cmd }, 'FLY_TO', {
      longitude: 0.62,
      latitude: 41.6176,
      elevation: 18000,
      tilt: 58,
      bearing: 15,
    });
  });

  sync.on('transportStatus', refreshStatus);
  sync.on('peers', refreshStatus);
  sync.on('state', refreshPlanetLabels);
  refreshPlanetLabels();
  renderSnippet();
  checkApiServer();

  return { open, close, refreshLogs, refreshStatus, fireIncomingTest };
}

function escapeHtml(s) {
  return String(s || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}
