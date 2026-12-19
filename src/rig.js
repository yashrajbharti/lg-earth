import { SyncEngine } from './sync/SyncEngine.js';
import { KeyboardNavigator } from './camera/KeyboardNavigator.js';
import { FLY_PRESETS } from './ui/hud.js';
import { THEMES, getThemesForPlanet, getPlanetForTheme } from './map/mapStyle.js';
import { PLANETS, MOON_PRESETS, MARS_PRESETS } from './map/planetaryData.js';
import { parseUploadedGeoFile } from './kml/kmlParser.js';
import { createAutoMarquee } from './ui/marquee.js';

const params = new URLSearchParams(window.location.search);
// Isolate each Rig Simulator session on its own channel (unless ?channel= is passed)
// so other open LG Web tabs can't overwrite this rig's camera while still receiving API commands!
const channelName =
  params.get('channel') || `lgweb-rig-${Math.random().toString(36).slice(2, 7)}`;
const wsUrl = params.get('ws') || null;
let currentMode = params.get('mode') === 'curved' ? 'curved' : 'wall';
const initialThemeParam = params.get('theme');
const initialPlanetParam = params.get('planet');
let currentPlanet =
  initialThemeParam && THEMES[initialThemeParam]
    ? getPlanetForTheme(initialThemeParam)
    : initialPlanetParam && PLANETS[initialPlanetParam]
    ? initialPlanetParam
    : 'earth';
let currentTheme =
  initialThemeParam && THEMES[initialThemeParam]
    ? initialThemeParam
    : PLANETS[currentPlanet]?.defaultTheme || 'blue-marble';
let screenCount = Math.max(2, Math.min(27, Number(params.get('screens')) || 3));

const stage = document.getElementById('rig-stage');
const btnWall = document.getElementById('rig-mode-wall');
const btnCurved = document.getElementById('rig-mode-curved');
const planetSeg = document.getElementById('rig-planet-seg');
const presetsEl = document.getElementById('rig-presets');
const themeMenu = document.getElementById('rig-theme-menu');
const themeTrigger = document.getElementById('rig-theme-trigger');
const themeDot = document.getElementById('rig-theme-dot');
const themeLabel = document.getElementById('rig-theme-label');
const themePopover = document.getElementById('rig-theme-popover');
const themeList = document.getElementById('rig-theme-list');
const peerPill = document.getElementById('rig-peer-pill');
const kmlInput = document.getElementById('rig-kml-input');
const countSeg = document.getElementById('rig-count-seg');
const customCountInput = document.getElementById('rig-custom-count');
const popoutLabel = document.getElementById('rig-popout-label');

const lastThemeByPlanet = {
  earth: currentPlanet === 'earth' ? currentTheme : 'blue-marble',
  moon: currentPlanet === 'moon' ? currentTheme : 'moon-lro',
  mars: currentPlanet === 'mars' ? currentTheme : 'mars-viking',
};

document.getElementById('rig-channel-label').textContent = `CHANNEL: ${channelName}`;
const footerMarquee = createAutoMarquee(document.getElementById('rig-footer-msg'), {
  speedPxPerSec: 44,
  gapPx: 48,
});

function getRigPresets(planetId = currentPlanet) {
  if (planetId === 'moon') return MOON_PRESETS.slice(0, 4);
  if (planetId === 'mars') return MARS_PRESETS.slice(0, 4);
  return [
    FLY_PRESETS.find((p) => p.id === 'orbit'),
    FLY_PRESETS.find((p) => p.id === 'la-palma'),
    FLY_PRESETS.find((p) => p.id === 'tokyo'),
    FLY_PRESETS.find((p) => p.id === 'nyc'),
  ].filter(Boolean);
}

function renderRigPresets() {
  const list = getRigPresets(currentPlanet);
  presetsEl.innerHTML = list
    .map((p) => `<button type="button" class="rig-btn" data-preset="${p.id}">${p.label}</button>`)
    .join('');
}

// ---------- Custom Material 3 Expressive Map Theme Menu (Down-Arrow A11y) ----------
function renderThemeMenu() {
  const list = getThemesForPlanet(currentPlanet);
  themeList.innerHTML = list
    .map(
      (t) => `
      <button
        type="button"
        class="rig-theme-opt${t.id === currentTheme ? ' active' : ''}"
        role="option"
        tabindex="-1"
        aria-selected="${t.id === currentTheme ? 'true' : 'false'}"
        data-theme-id="${t.id}"
      >
        <span class="rig-theme-opt-swatch" style="background:${t.swatch}" aria-hidden="true"></span>
        <span class="rig-theme-opt-text">
          <strong>${t.label}</strong>
          <small>${t.desc}</small>
        </span>
        <span class="ms rig-theme-opt-check" aria-hidden="true">check</span>
      </button>`
    )
    .join('');
  updateThemeTriggerVisual(currentTheme);
}

function updatePlanetVisual() {
  const pMeta = PLANETS[currentPlanet] || PLANETS.earth;
  document.title = `LG Web Rig — ${pMeta.label} (${screenCount} Screens)`;
  themeTrigger?.setAttribute('title', `Switch ${pMeta.stylesTitle} across all screens`);
  themeList?.setAttribute('aria-label', pMeta.stylesTitle);
  planetSeg?.querySelectorAll('[data-planet]').forEach((b) => {
    b.classList.toggle('active', b.dataset.planet === currentPlanet);
  });
  renderThemeMenu();
  renderRigPresets();
}

function updateThemeTriggerVisual(themeId) {
  const t = THEMES[themeId] || THEMES['blue-marble'];
  themeLabel.textContent = `Map: ${t.label}`;
  themeDot.style.background = t.swatch;
  themeList.querySelectorAll('.rig-theme-opt').forEach((opt) => {
    const active = opt.dataset.themeId === t.id;
    opt.classList.toggle('active', active);
    opt.setAttribute('aria-selected', active ? 'true' : 'false');
  });
}

function getThemeOptions() {
  return Array.from(themeList.querySelectorAll('.rig-theme-opt'));
}

function closeThemeMenu(restoreTrigger = false) {
  const wasOpen = themeMenu.classList.contains('open');
  themeMenu.classList.remove('open');
  themeTrigger.setAttribute('aria-expanded', 'false');
  if (restoreTrigger && wasOpen) {
    themeTrigger.focus();
  }
}

function openThemeMenu(focusTarget = null) {
  // Align popover left or right so it never clips off the viewport when .rig-bar wraps
  const rect = themeTrigger.getBoundingClientRect();
  if (rect.left + 284 > window.innerWidth) {
    themePopover.style.left = 'auto';
    themePopover.style.right = '0';
  } else {
    themePopover.style.left = '0';
    themePopover.style.right = 'auto';
  }
  themeMenu.classList.add('open');
  themeTrigger.setAttribute('aria-expanded', 'true');
  if (focusTarget) {
    const opts = getThemeOptions();
    if (!opts.length) return;
    let targetEl = opts[0];
    if (focusTarget === 'last') {
      targetEl = opts[opts.length - 1];
    } else if (focusTarget === 'selected') {
      targetEl = opts.find((o) => o.dataset.themeId === currentTheme) || opts[0];
    }
    targetEl.focus();
    targetEl.scrollIntoView({ block: 'nearest' });
  }
}

function selectTheme(themeId, fromKeyboard = false) {
  if (!THEMES[themeId]) return;
  currentTheme = themeId;
  currentPlanet = getPlanetForTheme(themeId);
  lastThemeByPlanet[currentPlanet] = themeId;
  updateThemeTriggerVisual(themeId);
  closeThemeMenu(fromKeyboard);
  sync.updateState({ planet: currentPlanet, theme: currentTheme });
}

updatePlanetVisual();

themeTrigger.addEventListener('click', (e) => {
  e.stopPropagation();
  if (themeMenu.classList.contains('open')) {
    closeThemeMenu(false);
  } else {
    openThemeMenu(null);
  }
});

themeTrigger.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    openThemeMenu('selected');
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    openThemeMenu('last');
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    if (themeMenu.classList.contains('open')) closeThemeMenu(true);
    else openThemeMenu('selected');
  } else if (e.key === 'Escape') {
    e.preventDefault();
    closeThemeMenu(true);
  }
});

themePopover.addEventListener('click', (e) => {
  const opt = e.target.closest('.rig-theme-opt');
  if (!opt) return;
  selectTheme(opt.dataset.themeId, e.detail === 0);
});

themePopover.addEventListener('keydown', (e) => {
  const opts = getThemeOptions();
  if (!opts.length) return;
  const curIdx = opts.indexOf(document.activeElement);

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    const next = opts[(curIdx + 1) % opts.length];
    next.focus();
    next.scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    const prev = opts[(curIdx - 1 + opts.length) % opts.length];
    prev.focus();
    prev.scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Home') {
    e.preventDefault();
    opts[0].focus();
    opts[0].scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'End') {
    e.preventDefault();
    const last = opts[opts.length - 1];
    last.focus();
    last.scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Escape') {
    e.preventDefault();
    closeThemeMenu(true);
  } else if (e.key === 'Tab') {
    closeThemeMenu(false);
  } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
    const ch = e.key.toLowerCase();
    for (let step = 1; step <= opts.length; step++) {
      const cand = opts[(Math.max(0, curIdx) + step) % opts.length];
      const lbl = cand.querySelector('strong')?.textContent?.trim().toLowerCase() || '';
      if (lbl.startsWith(ch)) {
        e.preventDefault();
        cand.focus();
        cand.scrollIntoView({ block: 'nearest' });
        break;
      }
    }
  }
});

themeMenu.addEventListener('focusout', (e) => {
  if (!e.relatedTarget || !themeMenu.contains(e.relatedTarget)) {
    closeThemeMenu(false);
  }
});

document.addEventListener(
  'pointerdown',
  (e) => {
    if (!themeMenu.contains(e.target)) {
      closeThemeMenu(false);
    }
  },
  true
);

// Clicking inside any panoramic iframe blurs the parent window -> immediately dismiss custom menu!
window.addEventListener('blur', () => closeThemeMenu(false));

/**
 * Compute balanced screen indices centered on 0 (e.g. 3 -> [-1,0,1], 5 -> [-2,-1,0,1,2],
 * 7 -> [-3..3], 27 -> [-13..13], 4 -> [-1,0,1,2]).
 */
function buildScreenIndices(count) {
  const start = -Math.floor((count - 1) / 2);
  return Array.from({ length: count }, (_, i) => start + i);
}

function makePaneUrl(screenIdx) {
  const p = new URLSearchParams({
    screen: String(screenIdx),
    mode: currentMode,
    planet: currentPlanet,
    theme: currentTheme,
    hud: '0',
    channel: channelName,
  });
  // Only Center screen 0 needs the /lgws API socket inside the embedded simulator;
  // sibling panes sync locally via zero-latency BroadcastChannel (0 redundant WS connections!)
  if (wsUrl) {
    p.set('ws', wsUrl);
  } else if (screenIdx !== 0) {
    p.set('ws', 'off');
  }
  return `./index.html?${p.toString()}`;
}

function mountScreens(count) {
  screenCount = Math.max(2, Math.min(27, Math.round(count)));
  customCountInput.value = String(screenCount);
  popoutLabel.textContent = `Pop Out ${screenCount} Tabs`;
  const pMeta = PLANETS[currentPlanet] || PLANETS.earth;
  document.title = `LG Web Rig — ${pMeta.label} (${screenCount} Screens)`;

  countSeg.querySelectorAll('[data-count]').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.count) === screenCount);
  });

  // Update URL query cleanly without reload
  const url = new URL(window.location.href);
  url.searchParams.set('screens', String(screenCount));
  window.history.replaceState({}, '', url);

  const indices = buildScreenIndices(screenCount);
  const centerPos = (screenCount - 1) / 2;
  stage.classList.toggle('dense-rig', screenCount > 5);
  stage.classList.toggle('mega-rig', screenCount > 9);
  stage.innerHTML = '';

  indices.forEach((screenIdx, i) => {
    const pane = document.createElement('div');
    const norm = centerPos > 0 ? (i - centerPos) / centerPos : 0; // -1 (leftmost) .. 0 .. +1 (rightmost)
    const curveDeg = -norm * 16; // Smooth curved cockpit wrap for any N screens!

    pane.className = `rig-pane${screenIdx === 0 ? ' center' : ''}`;
    pane.style.setProperty('--curve-deg', `${curveDeg.toFixed(1)}deg`);
    pane.style.setProperty('--curve-origin', norm < 0 ? 'right center' : norm > 0 ? 'left center' : 'center center');

    const iframe = document.createElement('iframe');
    iframe.title = `Screen ${screenIdx}`;
    iframe.src = makePaneUrl(screenIdx);
    pane.appendChild(iframe);
    stage.appendChild(pane);
  });
}

const sync = new SyncEngine({
  screenIndex: 999,
  role: 'controller',
  channelName,
  wsUrl,
  initialMode: currentMode,
  initialPlanet: currentPlanet,
  initialTheme: currentTheme,
});
sync.start();

planetSeg?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-planet]');
  if (!btn) return;
  const nextPlanet = btn.dataset.planet;
  const p = PLANETS[nextPlanet];
  if (!p) return;
  currentPlanet = p.id;
  currentTheme = lastThemeByPlanet[p.id] || p.defaultTheme;
  updatePlanetVisual();
  sync.updateState({ planet: currentPlanet, theme: currentTheme, selectedFeature: null });
  sync.broadcastFlyTo({ ...p.defaultCamera, duration: 850 });
});

function applyModeVisual(mode) {
  currentMode = mode;
  const isCurved = mode === 'curved';
  stage.classList.toggle('mode-curved', isCurved);
  stage.classList.toggle('mode-wall', !isCurved);
  btnWall.classList.toggle('active', !isCurved);
  btnCurved.classList.toggle('active', isCurved);
}

applyModeVisual(currentMode);
mountScreens(screenCount);

countSeg.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-count]');
  if (!btn) return;
  mountScreens(Number(btn.dataset.count));
});

customCountInput.addEventListener('change', () => {
  const val = Number(customCountInput.value);
  if (Number.isFinite(val)) mountScreens(val);
});

btnWall.addEventListener('click', () => {
  applyModeVisual('wall');
  sync.updateState({ rig: { mode: 'wall' } });
});

btnCurved.addEventListener('click', () => {
  applyModeVisual('curved');
  sync.updateState({ rig: { mode: 'curved' } });
});

presetsEl.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-preset]');
  if (!btn) return;
  const preset = getRigPresets(currentPlanet).find((p) => p.id === btn.dataset.preset);
  if (!preset) return;
  sync.broadcastFlyTo({
    center: preset.center,
    zoom: preset.zoom,
    pitch: preset.pitch,
    bearing: preset.bearing,
    projection: preset.projection,
  });
});

document.getElementById('rig-add-kml').addEventListener('click', () => kmlInput.click());
kmlInput.addEventListener('change', async () => {
  const files = Array.from(kmlInput.files || []);
  kmlInput.value = '';
  if (!files.length) return;
  const parsed = [];
  for (const f of files) {
    try {
      parsed.push(await parseUploadedGeoFile(f));
    } catch (err) {
      window.alert(`Failed to parse ${f.name}: ${err.message}`);
    }
  }
  if (!parsed.length) return;
  const nextDocs = [...(sync.state.kmlDocs || []), ...parsed];
  sync.updateState({ kmlDocs: nextDocs });
  const last = parsed[parsed.length - 1];
  if (last.lookAt) sync.broadcastFlyTo(last.lookAt);
});

document.getElementById('rig-popout').addEventListener('click', () => {
  const indices = buildScreenIndices(screenCount);
  const availW = window.screen.availWidth || 1440;
  const availH = window.screen.availHeight || 900;
  const cols = Math.min(screenCount, 5);
  const w = Math.max(360, Math.floor(availW / cols));
  const h = Math.max(480, Math.floor(availH * 0.85));

  let blocked = 0;
  indices.forEach((idx, i) => {
    const u = new URL('./index.html', window.location.href);
    u.searchParams.set('screen', String(idx));
    u.searchParams.set('mode', currentMode);
    u.searchParams.set('planet', currentPlanet);
    u.searchParams.set('theme', currentTheme);
    u.searchParams.set('channel', channelName);
    if (wsUrl) u.searchParams.set('ws', wsUrl);
    const win = window.open(
      u.toString(),
      `lgweb-pop-${idx}`,
      `popup,width=${w},height=${h},left=${(i % cols) * w},top=${40 + Math.floor(i / cols) * 60}`
    );
    if (!win) blocked++;
  });
  if (blocked > 0) {
    footerMarquee.setText(
      `Browser blocked ${blocked} of ${screenCount} popup windows — allow pop-ups for this site in the address bar, then click Pop Out again to open all ${screenCount} screens together.`
    );
  }
});

sync.on('state', ({ state, patch }) => {
  if (patch?.rig?.mode) {
    applyModeVisual(state.rig.mode);
  }
  const nextPlanet = state.planet || (state.theme ? getPlanetForTheme(state.theme) : currentPlanet);
  const planetChanged = nextPlanet !== currentPlanet;
  if (PLANETS[nextPlanet]) currentPlanet = nextPlanet;
  if (state.theme && THEMES[state.theme]) {
    currentTheme = state.theme;
    lastThemeByPlanet[currentPlanet] = currentTheme;
  }
  if (planetChanged) {
    updatePlanetVisual();
  } else {
    updateThemeTriggerVisual(currentTheme);
  }
});

sync.on('peers', (peers) => {
  const screens = peers.filter((p) => p.role !== 'controller');
  peerPill.textContent = `${screens.length} ${screens.length === 1 ? 'SCREEN' : 'SCREENS'} LINKED`;
});

window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (themeWrap?.classList.contains('open')) return;
  if (sync.state.selectedFeature || sync.state.rigBalloon) {
    sync.updateState({ selectedFeature: null, rigBalloon: null });
  }
});

// Smooth 60 FPS Keyboard Flight directly from the Rig Simulator window across all N panes
const rigKbNav = new KeyboardNavigator({
  onEngage: () => {
    if (sync.state.rigOrbit?.active) {
      sync.updateState({ rigOrbit: { active: false, target: null, label: null, sourceId: null } });
    }
  },
  onSnapNorth: () => {
    sync.broadcastFlyTo({ ...sync.state.camera, bearing: 0, duration: 550 });
  },
  onToggleTilt: () => {
    const cur = sync.state.camera;
    const is3d = (cur?.pitch || 0) > 10;
    sync.broadcastFlyTo({ ...cur, pitch: is3d ? 0 : 55, duration: 600 });
  },
});

let lastRigKbFrame = performance.now();
function tickRigKeyboard(now) {
  requestAnimationFrame(tickRigKeyboard);
  const dt = Math.min((now - lastRigKbFrame) / 1000, 0.1);
  lastRigKbFrame = now;
  if (!rigKbNav.hasActiveMotion()) return;
  const nextCam = rigKbNav.step(sync.state.camera, dt);
  if (nextCam) {
    sync.broadcastCamera(nextCam, true);
  }
}
requestAnimationFrame(tickRigKeyboard);

if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
}
