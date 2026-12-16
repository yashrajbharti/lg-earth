import { getSampleKmlsForPlanet } from '../kml/sampleKml.js';
import { PLANETS } from '../map/planetaryData.js';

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

  const statusBanner = document.getElementById('api-dialog-status');
  const logListEl = document.getElementById('api-log-list');
  const snippetEl = document.getElementById('api-snippet-box');
  const execInput = document.getElementById('api-exec-input');
  let activeSnippetTab = 'curl';
  let serverOnline = false;

  const apiBase = `${window.location.origin}/api/lg-connection`;
  const directBase = apiBase;

  const SNIPPETS = {
    curl: `# Fly all connected LG Web panoramic screens to Tokyo:
curl -X POST ${directBase}/flyto \\
  -H "Content-Type: application/json" \\
  -d '{"latitude":35.6852,"longitude":139.7528,"elevation":4500,"tilt":64,"bearing":30}'

# Push a KML file (multipart, drop-in lg-server compatible):
curl -X POST ${directBase}/send-kml \\
  -F "file=@tour.kml" -F "filename=tour"

# Display an HTML Balloon on the rightmost screen (+1):
curl -X POST ${directBase}/show-balloon \\
  -H "Content-Type: application/json" \\
  -d '{"title":"Tokyo Bay","html":"<b>Population:</b> 37M<br/>Sent via LG Web API"}'`,

    js: `// Send commands from any Web / AI / Node app to this LG Web rig:
await fetch('${directBase}/flyto', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    latitude: 28.613, longitude: -17.868,
    elevation: 18000, tilt: 58, bearing: 24
  })
});`,

    ssh: `# Legacy Liquid Galaxy SSH shell command syntax via /exec:
curl -X POST ${directBase}/exec \\
  -H "Content-Type: application/json" \\
  -d '{"command":"echo \\"flytoview=<LookAt><longitude>0.62</longitude><latitude>41.6176</latitude><range>15000</range><tilt>58</tilt><heading>15</heading></LookAt>\\" > /tmp/query.txt"}'`,
  };

  function renderSnippet() {
    if (snippetEl) snippetEl.textContent = SNIPPETS[activeSnippetTab] || SNIPPETS.curl;
    document.querySelectorAll('[data-snip]').forEach((b) => {
      b.classList.toggle('active', b.dataset.snip === activeSnippetTab);
    });
  }

  async function checkApiServer() {
    try {
      const res = await fetch('/ping');
      serverOnline = res.ok;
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

    if (statusBanner) {
      statusBanner.innerHTML = isLive
        ? `<span class="m3-status-dot ok"></span> <strong>RIG API LISTENING</strong> — <code>${directBase}/*</code> · ${screens} screen${screens === 1 ? '' : 's'} linked`
        : `<span class="m3-status-dot warn"></span> <strong>BROWSER-ONLY MODE</strong> — Start <code>npm run server</code> to accept external HTTP/API requests on <code>:3000</code>`;
    }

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
    renderSnippet();
    refreshLogs();
    checkApiServer();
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
      await navigator.clipboard.writeText(SNIPPETS[activeSnippetTab] || '');
      onToast?.('Copied LG Web API snippet', 'ok');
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
      kml: `<kml><Document><ScreenOverlay><name>LG Web Mission Control</name></ScreenOverlay></Document></kml>`,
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
