import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { MapLibreOverlay } from '@deck.gl/maplibre';

import { SyncEngine } from './sync/SyncEngine.js';
import { PanoramicCamera } from './camera/PanoramicCamera.js';
import { KeyboardNavigator } from './camera/KeyboardNavigator.js';
import {
  THEMES,
  getMapStyleForTheme,
  getPlanetForTheme,
  applyThemeToMap,
  buildFallbackStyle,
} from './map/mapStyle.js';
import { registerPlanetaryProtocol } from './map/planetaryProtocol.js';
import {
  PLANETS,
  planetaryLandmarksToGeoJSON,
  buildPlanetaryGraticuleGeoJSON,
} from './map/planetaryData.js';
import { buildSolarTerminatorGeoJSON } from './map/solarTerminator.js';
import { StarfieldSkybox } from './map/starfieldSkybox.js';
import { FeedManager } from './feeds/FeedManager.js';
import { cablesToGeoJSON } from './feeds/cables.js';
import { buildDeckLayers } from './layers/deckLayers.js';
import {
  parseUploadedGeoFile,
  parseKmlString,
} from './kml/kmlParser.js';
import { createKmlModelLayer } from './kml/kmlModelLayer.js';
import { createKmlPlayer, evaluateKmlFrame } from './kml/kmlPlayer.js';
import { SAMPLE_KMLS } from './kml/sampleKml.js';
import { LgRigReceiver } from './lg/lgReceiver.js';
import { initApiDialog } from './ui/apiDialog.js';
import { initHud } from './ui/hud.js';
import { StreetViewViewer } from './streetview/StreetViewViewer.js';
import {
  PANORAMAX_MVT_TILES,
  findStreetViewCandidates,
  fetchPanoramaxItemByHref,
} from './streetview/streetViewApi.js';

// Parse URL configuration (?screen=-1|0|1, ?mode=single|wall|curved, ?theme=..., ?hud=0|1, ?ws=ws://..., ?channel=...)
const params = new URLSearchParams(window.location.search);
const screenIndex =
  Number.isFinite(Number(params.get('screen'))) && params.has('screen')
    ? Number(params.get('screen'))
    : 0;
const isEmbedded = params.get('hud') === '0';
const startHidden = !isEmbedded && (params.get('hud') === 'hidden' || screenIndex !== 0);
const explicitMode = params.get('mode');
const explicitTheme = params.get('theme');
const explicitPlanet = params.get('planet');
const channelName = params.get('channel') || 'lgearth-sync-v1';

registerPlanetaryProtocol(maplibregl);

// Auto-connect to this rig's local LG Web API WebSocket (`/lgws` in dev or standalone `npm run server`)
const defaultWs =
  window.location.protocol.startsWith('http')
    ? `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/lgws`
    : null;
const wsParam = params.get('ws');
const wsUrl = wsParam === 'off' ? null : wsParam || defaultWs;

if (isEmbedded) {
  document.body.classList.add('embedded-pane');
}

// Toast snackbar helper
let toastTimer = null;
function showToast(msg, kind = 'info') {
  const el = document.getElementById('m3-toast');
  if (!el || isEmbedded) return;
  el.textContent = msg;
  el.className = `show ${kind}`;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3600);
}

// 1. Multi-Tab & Multi-PC Sync Engine (auto-scales to N connected screens)
const initialPlanet =
  explicitTheme && THEMES[explicitTheme]
    ? getPlanetForTheme(explicitTheme)
    : explicitPlanet && PLANETS[explicitPlanet]
    ? explicitPlanet
    : 'earth';
const initialTheme =
  explicitTheme && THEMES[explicitTheme]
    ? explicitTheme
    : PLANETS[initialPlanet]?.defaultTheme || 'blue-marble';

const sync = new SyncEngine({
  screenIndex,
  channelName,
  wsUrl,
  initialMode: explicitMode || (screenIndex !== 0 ? 'wall' : 'single'),
  initialPlanet,
  initialTheme,
});

let userLockedMode = Boolean(explicitMode);
let appliedThemeId = sync.state.theme;

// 2. MapLibre GL JS v5 (Google Earth Satellite Globe by default)
const stageEl = document.getElementById('map-stage');
const map = new maplibregl.Map({
  container: stageEl,
  style: getMapStyleForTheme(appliedThemeId),
  center: sync.state.camera.center,
  zoom: sync.state.camera.zoom,
  bearing: sync.state.camera.bearing,
  pitch: sync.state.camera.pitch,
  maxPitch: 82,
  keyboard: false,
  antialias: true,
  attributionControl: !isEmbedded && screenIndex === 0,
});

let fallbackApplied = false;
map.on('error', (e) => {
  if (!fallbackApplied && e?.error?.message?.toLowerCase().includes('fetch')) {
    fallbackApplied = true;
    map.setStyle(buildFallbackStyle(), { diff: false });
  }
});

// 3. Scalable N-Screen Panoramic Camera Engine + 3D Celestial Starfield Skybox
const panoCamera = new PanoramicCamera(map, stageEl, {
  screenIndex,
  mode: sync.state.rig.mode,
  rigAngleDeg: sync.state.rig.rigAngleDeg,
  bezelPx: sync.state.rig.bezelPx,
  autoFov: sync.state.rig.autoFov,
});

const skybox = new StarfieldSkybox(document.getElementById('starfield-canvas'));
function syncSkybox(cam = sync.state.camera) {
  const m = panoCamera._getWallMetrics();
  skybox.updateCamera(cam, {
    mode: m.useVirtualCanvas ? 'wall' : panoCamera.rig.mode,
    slotIdx: m.slotIdx,
    totalScreens: m.count,
    curvedYawDeg: panoCamera.getCurvedYawOffsetDeg(cam?.pitch),
  });
}
skybox.start();

// 4. LGWeb Incoming API Receiver (THIS browser rig receives HTTP / LG commands!)
let apiDialog = null;
let kmlPlayer = null;
const receiver = new LgRigReceiver({
  sync,
  camera: panoCamera,
  onToast: showToast,
  onCommandLog: (logs) => apiDialog?.refreshLogs(logs),
  onOrbitFeature: (opts) => startOrbitAround(opts),
  getKmlPlayer: () => kmlPlayer,
});

apiDialog = initApiDialog({
  sync,
  receiver,
  onToast: showToast,
});

// 5. Live Public Data Feeds + GPU deck.gl Overlay
const feeds = new FeedManager();
let pulsePhase = 0;
let styleReady = false;

const deckOverlay = new MapLibreOverlay({
  interleaved: true,
  layers: [],
});

let lastPickAt = 0;

function handlePick(feature) {
  lastPickAt = Date.now();
  sync.updateState({ selectedFeature: feature, rigBalloon: null });
}

function updateDeckOverlay() {
  if (!styleReady) return;
  if ((sync.state.planet || 'earth') !== 'earth') {
    deckOverlay.setProps({ layers: [] });
    return;
  }
  const layers = buildDeckLayers({
    feeds,
    layersState: sync.state.layers,
    themeId: sync.state.theme,
    glow: sync.state.fx.glow,
    pulsePhase,
    onPick: handlePick,
  });
  deckOverlay.setProps({ layers });
}

// ---------- MapLibre Native Globe Overlays (Terminator, Cables, KML, Planetary Landmarks) ----------

function syncTerminatorLayer() {
  if (!styleReady) return;
  const theme = THEMES[sync.state.theme] || THEMES['blue-marble'];
  const data = buildSolarTerminatorGeoJSON(new Date());
  const isEarth = (sync.state.planet || 'earth') === 'earth';
  const visible = isEarth && sync.state.layers.terminator ? 'visible' : 'none';

  const existing = map.getSource('lgearth-terminator');
  if (existing) {
    existing.setData(data);
    if (map.getLayer('lgearth-terminator-fill')) {
      map.setLayoutProperty('lgearth-terminator-fill', 'visibility', visible);
      map.setPaintProperty('lgearth-terminator-fill', 'fill-color', theme.terminatorColor);
      map.setPaintProperty('lgearth-terminator-fill', 'fill-opacity', theme.terminatorOpacity ?? 0.4);
    }
    if (map.getLayer('lgearth-terminator-line')) {
      map.setLayoutProperty('lgearth-terminator-line', 'visibility', visible);
      map.setPaintProperty('lgearth-terminator-line', 'line-color', theme.terminatorLineColor || '#a8c7fa');
    }
    return;
  }

  map.addSource('lgearth-terminator', { type: 'geojson', data });
  map.addLayer({
    id: 'lgearth-terminator-fill',
    type: 'fill',
    source: 'lgearth-terminator',
    layout: { visibility: visible },
    paint: {
      'fill-color': theme.terminatorColor,
      'fill-opacity': theme.terminatorOpacity ?? 0.4,
    },
  });
  map.addLayer({
    id: 'lgearth-terminator-line',
    type: 'line',
    source: 'lgearth-terminator',
    layout: { visibility: visible },
    paint: {
      'line-color': theme.terminatorLineColor || '#a8c7fa',
      'line-width': 1.2,
      'line-opacity': 0.32,
      'line-blur': 2,
    },
  });
}

function syncCablesLayer() {
  if (!styleReady) return;
  const theme = THEMES[sync.state.theme] || THEMES['blue-marble'];
  const data = cablesToGeoJSON(feeds.cables || []);
  const isEarth = (sync.state.planet || 'earth') === 'earth';
  const visible = isEarth && sync.state.layers.cables ? 'visible' : 'none';
  const color = theme.cableHex || '#38bdf8';
  const g = Math.max(0.4, Math.min(1.8, sync.state.fx.glow || 1));

  const existing = map.getSource('lgearth-cables');
  if (existing) {
    existing.setData(data);
    if (map.getLayer('lgearth-cables-glow')) {
      map.setLayoutProperty('lgearth-cables-glow', 'visibility', visible);
      map.setPaintProperty('lgearth-cables-glow', 'line-color', color);
      map.setPaintProperty('lgearth-cables-glow', 'line-opacity', Math.min(0.65, 0.36 * g));
    }
    if (map.getLayer('lgearth-cables-core')) {
      map.setLayoutProperty('lgearth-cables-core', 'visibility', visible);
      map.setPaintProperty('lgearth-cables-core', 'line-color', color);
      map.setPaintProperty('lgearth-cables-core', 'line-opacity', Math.min(1, 0.88 * g));
    }
    return;
  }

  map.addSource('lgearth-cables', { type: 'geojson', data });
  map.addLayer({
    id: 'lgearth-cables-glow',
    type: 'line',
    source: 'lgearth-cables',
    layout: { visibility: visible, 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': color,
      'line-width': ['interpolate', ['linear'], ['zoom'], 1, 5.2, 6, 7.5],
      'line-blur': 4,
      'line-opacity': Math.min(0.65, 0.36 * g),
    },
  });
  map.addLayer({
    id: 'lgearth-cables-core',
    type: 'line',
    source: 'lgearth-cables',
    layout: { visibility: visible, 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': color,
      'line-width': ['interpolate', ['linear'], ['zoom'], 1, 1.5, 6, 2.4],
      'line-opacity': Math.min(1, 0.88 * g),
    },
  });
}

let activeKmlModels = [];
const activeGroundOverlayIds = new Set();

const kmlModelLayer = createKmlModelLayer({
  getActiveModels: () => activeKmlModels,
});

function resolveGroundOverlayUrl(ov) {
  if (!ov?.href) return null;
  const href = ov.href.trim();
  if (href.startsWith('data:') || /^https?:\/\//i.test(href)) return href;
  const assets = ov.assets || {};
  const norm = href.replace(/^\.\//, '').replace(/\\/g, '/');
  if (assets[norm]) return assets[norm];
  const lower = norm.toLowerCase();
  const base = lower.split('/').pop();
  for (const [k, v] of Object.entries(assets)) {
    const kl = k.replace(/^\.\//, '').toLowerCase();
    if (kl === lower || kl.endsWith(`/${base}`) || kl === base) return v;
  }
  return href;
}

function syncKmlGroundOverlays(overlays = []) {
  if (!styleReady) return;
  const wanted = new Map();
  for (const ov of overlays) {
    const url = resolveGroundOverlayUrl(ov);
    if (!url || !ov.coordinates?.length) continue;
    const key = `lgearth-kml-ov-${ov.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    wanted.set(key, { ...ov, url });
  }

  for (const oldKey of Array.from(activeGroundOverlayIds)) {
    if (!wanted.has(oldKey)) {
      if (map.getLayer(oldKey)) map.removeLayer(oldKey);
      if (map.getSource(oldKey)) map.removeSource(oldKey);
      activeGroundOverlayIds.delete(oldKey);
    }
  }

  const beforeId = map.getLayer('panoearth-kml-fill') ? 'panoearth-kml-fill' : undefined;
  for (const [key, ov] of wanted.entries()) {
    if (map.getSource(key)) {
      if (map.getLayer(key)) {
        map.setPaintProperty(key, 'raster-opacity', ov.opacity ?? 0.85);
      }
      continue;
    }
    try {
      map.addSource(key, {
        type: 'image',
        url: ov.url,
        coordinates: ov.coordinates,
      });
      map.addLayer(
        {
          id: key,
          type: 'raster',
          source: key,
          paint: {
            'raster-opacity': ov.opacity ?? 0.85,
            'raster-fade-duration': 0,
          },
        },
        beforeId
      );
      activeGroundOverlayIds.add(key);
    } catch {
      // Ignore malformed ground overlay coordinates/URLs
    }
  }
}

function syncKmlLayers() {
  if (!styleReady) return;
  const frame = evaluateKmlFrame(
    sync.state.kmlDocs || [],
    sync.state.kmlTimeline,
    sync.state.kmlOverrides
  );
  const prevModelCount = activeKmlModels.length;
  activeKmlModels = frame.models;
  const fc = frame.geojson;

  const existing = map.getSource('panoearth-kml');
  if (existing) {
    existing.setData(fc);
  } else {
    map.addSource('panoearth-kml', { type: 'geojson', data: fc });

    map.addLayer({
      id: 'panoearth-kml-fill',
      type: 'fill',
      source: 'panoearth-kml',
      filter: ['all', ['==', ['geometry-type'], 'Polygon'], ['!=', ['get', 'extrude'], true]],
      paint: {
        'fill-color': ['coalesce', ['get', 'fill'], '#38bdf8'],
        'fill-opacity': ['coalesce', ['get', 'fillOpacity'], 0.32],
      },
    });

    map.addLayer({
      id: 'panoearth-kml-extrude',
      type: 'fill-extrusion',
      source: 'panoearth-kml',
      filter: ['all', ['==', ['geometry-type'], 'Polygon'], ['==', ['get', 'extrude'], true]],
      paint: {
        'fill-extrusion-color': ['coalesce', ['get', 'fill'], '#38bdf8'],
        'fill-extrusion-height': ['coalesce', ['get', 'extrudeHeight'], 40],
        'fill-extrusion-base': 0,
        'fill-extrusion-opacity': ['max', ['coalesce', ['get', 'fillOpacity'], 0.72], 0.55],
      },
    });

    map.addLayer({
      id: 'panoearth-kml-line-glow',
      type: 'line',
      source: 'panoearth-kml',
      filter: ['in', ['geometry-type'], ['literal', ['LineString', 'Polygon']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['coalesce', ['get', 'stroke'], '#38bdf8'],
        'line-width': ['+', ['coalesce', ['get', 'strokeWidth'], 3], 5],
        'line-blur': 4,
        'line-opacity': 0.36,
      },
    });

    map.addLayer({
      id: 'panoearth-kml-line',
      type: 'line',
      source: 'panoearth-kml',
      filter: ['in', ['geometry-type'], ['literal', ['LineString', 'Polygon']]],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['coalesce', ['get', 'stroke'], '#38bdf8'],
        'line-width': ['coalesce', ['get', 'strokeWidth'], 3],
        'line-opacity': ['coalesce', ['get', 'strokeOpacity'], 0.95],
      },
    });

    map.addLayer({
      id: 'panoearth-kml-points',
      type: 'circle',
      source: 'panoearth-kml',
      filter: ['==', ['geometry-type'], 'Point'],
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 2, 6, 12, 9],
        'circle-color': ['coalesce', ['get', 'pointColor'], '#fbbc04'],
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 2.2,
      },
    });
  }

  syncKmlGroundOverlays(frame.groundOverlays);

  if (!map.getLayer(kmlModelLayer.id)) {
    map.addLayer(kmlModelLayer);
  }
  if (activeKmlModels.length > 0 || prevModelCount > 0) {
    map.triggerRepaint();
  }
}

function syncPlanetaryGridLayer() {
  if (!styleReady) return;
  const planet = sync.state.planet || 'earth';
  const visible = planet !== 'earth' && sync.state.layers.planetaryGrid ? 'visible' : 'none';
  const g = Math.max(0.4, Math.min(1.8, sync.state.fx.glow || 1));
  const data = buildPlanetaryGraticuleGeoJSON(30);
  const lineColor = planet === 'mars' ? '#fdba74' : '#a8c7fa';
  const majorColor = planet === 'mars' ? '#fb923c' : '#d3e3fd';

  const existing = map.getSource('lgweb-planetary-grid');
  if (existing) {
    if (map.getLayer('lgweb-planetary-grid-lines')) {
      map.setLayoutProperty('lgweb-planetary-grid-lines', 'visibility', visible);
      map.setPaintProperty('lgweb-planetary-grid-lines', 'line-color', [
        'case',
        ['==', ['get', 'major'], 1],
        majorColor,
        lineColor,
      ]);
      map.setPaintProperty('lgweb-planetary-grid-lines', 'line-opacity', [
        'case',
        ['==', ['get', 'major'], 1],
        Math.min(0.85, 0.56 * g),
        Math.min(0.55, 0.28 * g),
      ]);
    }
    return;
  }

  map.addSource('lgweb-planetary-grid', { type: 'geojson', data });
  map.addLayer({
    id: 'lgweb-planetary-grid-lines',
    type: 'line',
    source: 'lgweb-planetary-grid',
    layout: { visibility: visible },
    paint: {
      'line-color': ['case', ['==', ['get', 'major'], 1], majorColor, lineColor],
      'line-width': ['case', ['==', ['get', 'major'], 1], 1.5, 0.85],
      'line-opacity': [
        'case',
        ['==', ['get', 'major'], 1],
        Math.min(0.85, 0.56 * g),
        Math.min(0.55, 0.28 * g),
      ],
    },
  });
}

function syncPlanetaryLandmarksLayer() {
  if (!styleReady) return;
  const planet = sync.state.planet || 'earth';
  const g = Math.max(0.4, Math.min(1.8, sync.state.fx.glow || 1));
  const fc =
    planet === 'earth'
      ? { type: 'FeatureCollection', features: [] }
      : planetaryLandmarksToGeoJSON(planet, {
          missions: sync.state.layers.planetaryMissions !== false,
          geology: sync.state.layers.planetaryGeology !== false,
        });

  const existing = map.getSource('lgweb-planetary-landmarks');
  if (existing) {
    existing.setData(fc);
    if (map.getLayer('lgweb-planetary-halo')) {
      map.setPaintProperty('lgweb-planetary-halo', 'circle-opacity', Math.min(0.55, 0.24 * g));
    }
    return;
  }

  map.addSource('lgweb-planetary-landmarks', { type: 'geojson', data: fc });
  map.addLayer({
    id: 'lgweb-planetary-halo',
    type: 'circle',
    source: 'lgweb-planetary-landmarks',
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 1.5, 9, 7, 14],
      'circle-color': ['coalesce', ['get', 'color'], '#a8c7fa'],
      'circle-opacity': Math.min(0.55, 0.24 * g),
      'circle-blur': 0.6,
    },
  });
  map.addLayer({
    id: 'lgweb-planetary-points',
    type: 'circle',
    source: 'lgweb-planetary-landmarks',
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 1.5, 4.5, 7, 6.5],
      'circle-color': ['coalesce', ['get', 'color'], '#a8c7fa'],
      'circle-stroke-color': '#ffffff',
      'circle-stroke-width': 1.8,
    },
  });
  if (map.getStyle()?.glyphs) {
    map.addLayer({
      id: 'lgweb-planetary-labels',
      type: 'symbol',
      source: 'lgweb-planetary-landmarks',
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 1.5, 11, 6, 13],
        'text-offset': [0, 1.25],
        'text-anchor': 'top',
        'text-optional': true,
      },
      paint: {
        'text-color': '#f8fafc',
        'text-halo-color': 'rgba(8, 10, 14, 0.88)',
        'text-halo-width': 1.8,
      },
    });
  }
}

// ---------- Tokenless Panoramax Street View Coverage Overlay & 360° Viewer ----------
let streetCoverageOn = false;
let streetViewRequestSeq = 0;
let streetViewAbort = null;

function cancelStreetViewLoad() {
  streetViewRequestSeq++;
  if (streetViewAbort) {
    streetViewAbort.abort();
    streetViewAbort = null;
  }
}

function syncStreetCoverageLayer() {
  if (!styleReady) return;
  const isEarth = (sync.state.planet || 'earth') === 'earth';
  const show = isEarth && streetCoverageOn;
  const vis = show ? 'visible' : 'none';

  const existing = map.getSource('lgweb-panoramax-mvt');
  if (existing) {
    for (const id of ['lgweb-sv-seq-glow', 'lgweb-sv-seq-line', 'lgweb-sv-pics']) {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis);
    }
    return;
  }

  // Only add external vector tile source once coverage mode / Pegman drag is triggered
  if (!show) return;

  map.addSource('lgweb-panoramax-mvt', {
    type: 'vector',
    tiles: [PANORAMAX_MVT_TILES],
    minzoom: 0,
    maxzoom: 15,
  });

  map.addLayer({
    id: 'lgweb-sv-seq-glow',
    type: 'line',
    source: 'lgweb-panoramax-mvt',
    'source-layer': 'sequences',
    layout: { visibility: 'visible', 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': '#38bdf8',
      'line-width': ['interpolate', ['linear'], ['zoom'], 8, 4, 14, 9, 17, 13],
      'line-blur': 4,
      'line-opacity': 0.38,
    },
  });

  map.addLayer({
    id: 'lgweb-sv-seq-line',
    type: 'line',
    source: 'lgweb-panoramax-mvt',
    'source-layer': 'sequences',
    layout: { visibility: 'visible', 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': '#38bdf8',
      'line-width': ['interpolate', ['linear'], ['zoom'], 8, 1.8, 14, 3.4, 17, 4.8],
      'line-opacity': 0.92,
    },
  });

  map.addLayer({
    id: 'lgweb-sv-pics',
    type: 'circle',
    source: 'lgweb-panoramax-mvt',
    'source-layer': 'pictures',
    minzoom: 14,
    layout: { visibility: 'visible' },
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 14, 3.2, 17, 6],
      'circle-color': '#7dd3fc',
      'circle-stroke-color': '#0e1012',
      'circle-stroke-width': 1.4,
      'circle-opacity': 0.95,
    },
  });
}

const streetViewer = new StreetViewViewer(document.getElementById('streetview-root'), {
  isEmbedded,
  getScreenOffset: () => {
    const m = panoCamera._getWallMetrics();
    return { offsetFromCenter: m.offsetFromCenter, count: m.count };
  },
  onViewChange: (view) => {
    sync.broadcastStreetView(view);
  },
  onStep: async (_dir, href) => {
    cancelStreetViewLoad();
    const seq = streetViewRequestSeq;
    const ctrl = new AbortController();
    streetViewAbort = ctrl;
    streetViewer.showLoading('Stepping along street…');
    try {
      const nextItem = await fetchPanoramaxItemByHref(href, { timeoutMs: 4500, signal: ctrl.signal });
      if (seq !== streetViewRequestSeq || ctrl.signal.aborted) return;
      if (!nextItem) {
        streetViewer.hideLoading();
        showToast('Reached the end of this street sequence', 'warn');
        return;
      }
      const curView = streetViewer.view;
      const merged = { ...nextItem, yaw: curView.yaw, pitch: curView.pitch, fov: curView.fov };
      sync.updateState({ streetView: merged });
      sync.broadcastCamera(
        {
          center: [merged.lng, merged.lat],
          zoom: Math.max(sync.state.camera.zoom, 16.2),
          bearing: ((merged.heading || 0) + (curView.yaw || 0)) % 360,
          pitch: 62,
          projection: 'globe',
        },
        true
      );
    } catch {
      if (seq !== streetViewRequestSeq) return;
      streetViewer.hideLoading();
      showToast('Unable to load next street photo', 'warn');
    }
  },
  onExit: () => {
    cancelStreetViewLoad();
    streetViewer.close();
    sync.updateState({ streetView: null });
  },
  onLoadError: (msg) => {
    cancelStreetViewLoad();
    streetViewer.close();
    sync.updateState({ streetView: null });
    showToast(msg, 'warn');
  },
});

let lastPreloadedSv = null;

async function enterStreetViewAt(lng, lat, { pictureId = null, collectionId = null } = {}) {
  if ((sync.state.planet || 'earth') !== 'earth') return;
  cancelStreetViewLoad();
  const seq = streetViewRequestSeq;
  const ctrl = new AbortController();
  streetViewAbort = ctrl;

  streetViewer.showLoading('Finding nearest 360° Street View…');

  const candidates = await findStreetViewCandidates(lng, lat, {
    pictureId,
    collectionId,
    signal: ctrl.signal,
  });
  if (seq !== streetViewRequestSeq || ctrl.signal.aborted) return;

  if (!candidates.length) {
    streetViewer.close();
    showToast('No free street imagery within 350m — drop Pegman directly on a blue road', 'warn');
    return;
  }

  streetViewer.showLoading('Loading street panorama…');
  const verified = await streetViewer.pickVerifiedCandidate(candidates, { signal: ctrl.signal });
  if (seq !== streetViewRequestSeq || ctrl.signal.aborted) return;

  if (!verified) {
    streetViewer.close();
    showToast('Nearby street photos timed out — try another glowing blue road', 'warn');
    return;
  }

  const item = verified.item;
  lastPreloadedSv = { id: item.id, url: item.imageUrl, preloaded: verified };
  sync.updateState({ streetView: item, rigOrbit: { active: false, target: null } });
  sync.broadcastCamera(
    {
      center: [item.lng, item.lat],
      zoom: Math.max(sync.state.camera.zoom, 16),
      bearing: item.heading || 0,
      pitch: 60,
      projection: 'globe',
    },
    true
  );
  const distNote = Number.isFinite(item.distanceM) && item.distanceM > 0 ? ` · ${item.distanceM}m away` : '';
  const typeNote = verified.corsOk && item.is360 ? '360°' : 'Flat Photo';
  showToast(
    `${item.provider} ${typeNote}${distNote}${item.captureDate ? ` · ${item.captureDate}` : ''}`,
    'ok'
  );
}

function hitTestStreetCoverageAtClient(clientX, clientY, pad = 18) {
  if (!styleReady) return null;
  const elAt = document.elementFromPoint(clientX, clientY);
  if (elAt?.closest('.ge-menubar, .m3-sheet, .ge-fab-cluster, .ge-statusbar')) {
    return { blockedUi: true };
  }
  const rect = stageEl.getBoundingClientRect();
  const pt = [clientX - rect.left, clientY - rect.top];
  if (pt[0] < 0 || pt[1] < 0 || pt[0] > rect.width || pt[1] > rect.height) {
    return { blockedUi: true };
  }
  const lngLat = map.unproject(pt);
  if (!lngLat || !Number.isFinite(lngLat.lng) || !Number.isFinite(lngLat.lat)) {
    return { blockedUi: true };
  }

  let pictureId = null;
  let collectionId = null;
  const layers = ['lgweb-sv-pics', 'lgweb-sv-seq-line'].filter((id) => Boolean(map.getLayer(id)));
  if (layers.length) {
    const hits = map.queryRenderedFeatures(
      [
        [pt[0] - pad, pt[1] - pad],
        [pt[0] + pad, pt[1] + pad],
      ],
      { layers }
    );
    const picHit = hits.find((h) => h.layer.id === 'lgweb-sv-pics' && h.properties?.id);
    const seqHit = hits.find((h) => h.layer.id === 'lgweb-sv-seq-line' && h.properties?.id);
    if (picHit) pictureId = picHit.properties.id;
    if (seqHit) collectionId = seqHit.properties.id;
  }

  return {
    blockedUi: false,
    lng: lngLat.lng,
    lat: lngLat.lat,
    pictureId,
    collectionId,
    onBlueRoad: Boolean(pictureId || collectionId),
  };
}

function handlePegmanMove(clientX, clientY) {
  const hit = hitTestStreetCoverageAtClient(clientX, clientY, 16);
  return Boolean(hit && !hit.blockedUi && hit.onBlueRoad);
}

function handlePegmanDrop(clientX, clientY) {
  const hit = hitTestStreetCoverageAtClient(clientX, clientY, 18);
  if (!hit || hit.blockedUi) return;
  enterStreetViewAt(hit.lng, hit.lat, {
    pictureId: hit.pictureId,
    collectionId: hit.collectionId,
  });
}

// Show pointer cursor over blue Street View coverage lines/dots when coverage mode is active
map.on('mousemove', (e) => {
  if (!styleReady || !streetCoverageOn) return;
  const svLayers = ['lgweb-sv-pics', 'lgweb-sv-seq-line'].filter((id) => Boolean(map.getLayer(id)));
  if (!svLayers.length) return;
  const hits = map.queryRenderedFeatures(e.point, { layers: svLayers });
  map.getCanvas().style.cursor = hits.length ? 'pointer' : '';
});

// Click listeners for Street View blue coverage, planetary landmarks, cable & KML layers
map.on('click', (e) => {
  if (!styleReady) return;

  // If Street View coverage mode is active, clicking a blue road or dot enters 360° Street View!
  if (streetCoverageOn && (sync.state.planet || 'earth') === 'earth') {
    const svLayers = ['lgweb-sv-pics', 'lgweb-sv-seq-line'].filter((id) => Boolean(map.getLayer(id)));
    if (svLayers.length) {
      const pad = 10;
      const svHits = map.queryRenderedFeatures(
        [
          [e.point.x - pad, e.point.y - pad],
          [e.point.x + pad, e.point.y + pad],
        ],
        { layers: svLayers }
      );
      if (svHits.length) {
        const picHit = svHits.find((h) => h.layer.id === 'lgweb-sv-pics' && h.properties?.id);
        const seqHit = svHits.find((h) => h.layer.id === 'lgweb-sv-seq-line' && h.properties?.id);
        enterStreetViewAt(e.lngLat.lng, e.lngLat.lat, {
          pictureId: picHit?.properties?.id || null,
          collectionId: seqHit?.properties?.id || null,
        });
        return;
      }
    }
  }

  const queryLayers = [
    'lgweb-planetary-points',
    'panoearth-kml-points',
    'panoearth-kml-line',
    'panoearth-kml-extrude',
    'panoearth-kml-fill',
    'lgearth-cables-core',
  ].filter((id) => Boolean(map.getLayer(id)));
  const hits = queryLayers.length ? map.queryRenderedFeatures(e.point, { layers: queryLayers }) : [];
  if (!hits.length) {
    // Dismiss open Knowledge Card when clicking empty globe space (wait 1 tick so deck.gl picks win)
    if (sync.state.selectedFeature) {
      setTimeout(() => {
        if (sync.state.selectedFeature && Date.now() - lastPickAt > 120) {
          sync.updateState({ selectedFeature: null });
        }
      }, 20);
    }
    return;
  }
  const hit = hits[0];

  if (hit.layer.id === 'lgweb-planetary-points') {
    const p = hit.properties || {};
    let stats = {};
    try {
      stats = JSON.parse(p.statsJson || '{}');
    } catch {
      stats = {};
    }
    const coords = hit.geometry?.coordinates || [e.lngLat.lng, e.lngLat.lat];
    handlePick({
      type: 'planetary',
      planet: sync.state.planet || 'moon',
      name: p.name || 'Planetary Landmark',
      category: p.category || 'LANDMARK',
      description: p.desc || '',
      stats,
      lat: coords[1],
      lng: coords[0],
    });
  } else if (hit.layer.id.startsWith('panoearth-kml')) {
    const p = hit.properties || {};
    const ownerDoc = (sync.state.kmlDocs || []).find((d) =>
      (d.placemarks || []).some((pm) => pm.id === p.id)
    );
    const docPm = ownerDoc?.placemarks?.find((pm) => pm.id === p.id);
    handlePick({
      type: 'kml',
      docId: ownerDoc?.id || null,
      id: p.id,
      name: p.name || 'KML Feature',
      description: p.description || '',
      geomType: p.geomType || hit.geometry?.type,
      lookAt: docPm?.lookAt || {
        center: [e.lngLat.lng, e.lngLat.lat],
        zoom: 12,
        pitch: 52,
        bearing: 0,
      },
    });
  } else if (hit.layer.id === 'lgearth-cables-core') {
    const matched = feeds.cables.find((c) => c.id === hit.properties?.id);
    if (matched) handlePick(matched);
  }
});

// ---------- KML Import / Sample / Export Helpers ----------

function formatKmlSummary(doc) {
  const bits = [];
  const fCount = doc.geojson?.features?.length || 0;
  const mCount = doc.models?.length || 0;
  const trCount = doc.tracks?.length || 0;
  const tCount = doc.tours?.length || 0;
  if (fCount) bits.push(`${fCount} feature${fCount > 1 ? 's' : ''}`);
  if (mCount) bits.push(`${mCount} 3D model${mCount > 1 ? 's' : ''}`);
  if (trCount) bits.push(`${trCount} track${trCount > 1 ? 's' : ''}`);
  if (tCount) bits.push(`${tCount} tour${tCount > 1 ? 's' : ''}`);
  return bits.join(' · ') || 'ready';
}

async function importGeoFiles(files) {
  const newDocs = [];
  for (const file of files) {
    try {
      const doc = await parseUploadedGeoFile(file);
      newDocs.push(doc);
    } catch (err) {
      showToast(`Failed to parse ${file.name}: ${err.message}`, 'err');
    }
  }
  if (!newDocs.length) return;
  const combined = [...(sync.state.kmlDocs || []), ...newDocs];
  sync.updateState({ kmlDocs: combined });
  const latest = newDocs[newDocs.length - 1];
  showToast(`Loaded "${latest.name}" (${formatKmlSummary(latest)}) · synced to all tabs`, 'ok');
  if (latest.lookAt) sync.broadcastFlyTo(latest.lookAt);
}

function loadSampleKml(sampleId) {
  const sample = SAMPLE_KMLS.find((s) => s.id === sampleId) || SAMPLE_KMLS[0];
  try {
    const doc = parseKmlString(sample.kml, sample.fileName, {
      assets: sample.assets || {},
    });
    const existing = (sync.state.kmlDocs || []).filter((d) => d.fileName !== sample.fileName);
    kmlPlayer.stopTour(true);
    sync.updateState({ kmlDocs: [...existing, doc], kmlOverrides: null });
    if (sample.autoPlayTour && doc.tours?.length) {
      kmlPlayer.startTour(doc.id, doc.tours[0].id);
    } else {
      showToast(`Loaded "${doc.name}" (${formatKmlSummary(doc)}) across all screens`, 'ok');
      if (doc.lookAt) sync.broadcastFlyTo(doc.lookAt);
    }
  } catch (err) {
    showToast(`Sample KML error: ${err.message}`, 'err');
  }
}

function exportActiveKml() {
  const docs = sync.state.kmlDocs || [];
  const doc = docs.find((d) => d.visible) || docs[0];
  if (!doc?.rawKml) {
    showToast('Load or import a KML file first to export', 'warn');
    return;
  }
  const blob = new Blob([doc.rawKml], { type: 'application/vnd.google-earth.kml+xml' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = doc.fileName?.endsWith('.kml') ? doc.fileName : `${doc.name || 'lgweb'}.kml`;
  a.click();
  URL.revokeObjectURL(url);
  showToast(`Exported ${a.download}`, 'ok');
}

function startOrbitAround({ label, sourceId = null, lookAt = null, speedDegPerSec = null } = {}) {
  const curOrbit = sync.state.rigOrbit;
  // Clicking Orbit on the already-orbiting KML/placemark (or its inspector card) toggles it cleanly OFF
  if (
    curOrbit?.active &&
    ((sourceId && curOrbit.sourceId === sourceId) || (label && curOrbit.label === label))
  ) {
    sync.updateState({ rigOrbit: { active: false, target: null, label: null, sourceId: null } });
    showToast(`Stopped 360° orbit (${label || 'KML'})`, 'info');
    return;
  }

  const baseCam = lookAt || panoCamera.localToMaster();
  const center = baseCam?.center || sync.state.camera.center;
  const zoom = Number.isFinite(baseCam?.zoom) ? Math.max(4.5, baseCam.zoom) : Math.max(10.5, sync.state.camera.zoom);
  const pitch = Math.max(54, Math.min(72, Number(baseCam?.pitch) || 60));
  const bearing = Number(baseCam?.bearing) || 0;
  const target = { center, zoom, pitch, bearing, projection: 'globe' };
  const speed = Number(speedDegPerSec) || Number(curOrbit?.speedDegPerSec) || 14;

  sync.updateState({
    rigOrbit: {
      active: true,
      label: label || '360° KML Orbit',
      sourceId: sourceId || label || 'kml-orbit',
      speedDegPerSec: speed,
      target,
    },
  });
  sync.broadcastFlyTo({ ...target, duration: 1500 });
  showToast(`360° Orbit started around ${label || 'target'} across all screens`, 'ok');
}

// Opens one additional synced panoramic screen tab with the next free LG slot (+1, -1, +2, -2, ...)
function addNextScreenTab() {
  const nextIdx = sync.getNextAvailableScreenIndex();
  if (sync.state.rig.mode === 'single') {
    sync.updateState({ rig: { mode: 'wall' } });
  }
  const u = new URL(window.location.href);
  u.searchParams.delete('hud');
  u.searchParams.set('screen', String(nextIdx));
  u.searchParams.set('mode', sync.state.rig.mode === 'single' ? 'wall' : sync.state.rig.mode);
  u.searchParams.set('planet', sync.state.planet || 'earth');
  u.searchParams.set('theme', sync.state.theme);
  u.searchParams.set('channel', sync.channelName);
  if (params.get('ws')) u.searchParams.set('ws', params.get('ws'));

  const win = window.open(u.toString(), `lgweb-screen-${nextIdx}`);
  if (!win) {
    showToast(`Popup blocked — open ${u.toString()} in a new tab`, 'warn');
  } else {
    showToast(`Opened Screen ${nextIdx > 0 ? '+' + nextIdx : nextIdx} — auto-scaling rig`, 'ok');
  }
}

// 5b. Synced KML Timeline (`<TimeStamp>`, `<TimeSpan>`, `<gx:Track>`) & `<gx:Tour>` Playlist Engine
kmlPlayer = createKmlPlayer({
  sync,
  isAuthoritative: () => receiver.isAuthoritativeScreen(),
  onSelectPlacemark: (pm) => {
    handlePick({ type: 'kml', ...pm });
    if (!pm.skipFly && pm.lookAt) sync.broadcastFlyTo(pm.lookAt);
  },
  onToast: showToast,
});

// 6. Initialize Material 3 Expressive + Google Earth HUD
const hud = initHud({
  sync,
  feeds,
  camera: panoCamera,
  apiDialog,
  kmlPlayer,
  isEmbedded,
  startHidden,
  onAddScreenTab: addNextScreenTab,
  onImportFiles: importGeoFiles,
  onLoadSampleKml: loadSampleKml,
  onExportActiveKml: exportActiveKml,
  onOrbitKml: startOrbitAround,
  onSelectKmlPlacemark: (pm) => {
    handlePick({ type: 'kml', ...pm });
    if (!pm.skipFly && pm.lookAt) sync.broadcastFlyTo(pm.lookAt);
  },
  onToggleStreetCoverage: (on) => {
    streetCoverageOn = Boolean(on);
    if (!streetCoverageOn) map.getCanvas().style.cursor = '';
    syncStreetCoverageLayer();
  },
  onPegmanMove: handlePegmanMove,
  onPegmanDrop: handlePegmanDrop,
  onToast: showToast,
});

// 7. Wire MapLibre Style Lifecycle & Bidirectional Camera Sync
map.on('style.load', () => {
  styleReady = true;
  if (typeof map.setProjection === 'function') {
    map.setProjection({ type: sync.state.camera.projection || 'globe' });
  }
  applyThemeToMap(map, sync.state.theme, { buildings: sync.state.layers.buildings });
  syncTerminatorLayer();
  syncCablesLayer();
  syncKmlLayers();
  syncPlanetaryGridLayer();
  syncPlanetaryLandmarksLayer();
  syncStreetCoverageLayer();
  if (!map._controls?.includes(deckOverlay)) {
    map.addControl(deckOverlay);
  }
  panoCamera.applyStageLayout();
  if (!panoCamera._activeFly) {
    panoCamera.applyMasterCamera(sync.state.camera, { preserveFly: true });
  }
  updateDeckOverlay();
});

let isUserDragging = false;
let lastUserInteractAt = 0;
let orbitResumeAt = 0;

for (const ev of ['mousedown', 'touchstart', 'wheel']) {
  map.getCanvas().addEventListener(
    ev,
    () => {
      lastUserInteractAt = Date.now();
      panoCamera.cancelFly();
      if (sync.state.rigOrbit?.active) {
        sync.updateState({ rigOrbit: { active: false, target: null } });
      }
      if (sync.state.kmlTour?.playing) {
        sync.updateState({ kmlTour: { ...sync.state.kmlTour, playing: false } });
      }
    },
    { passive: true }
  );
}

map.on('move', (e) => {
  if (
    panoCamera.isApplyingRemote ||
    panoCamera._activeFly ||
    performance.now() < panoCamera._suppressMoveUntil
  ) {
    return;
  }
  // Ignore programmatic/ResizeObserver move bounces unless triggered by actual user interaction
  const userDriven = Boolean(e?.originalEvent) || isUserDragging || Date.now() - lastUserInteractAt < 1400;
  if (!userDriven) return;

  const masterCam = panoCamera.localToMaster();
  panoCamera._lastMasterCamera = masterCam;
  sync.broadcastCamera(masterCam);
  hud.refreshCoords(masterCam);
  syncSkybox(masterCam);
});

window.addEventListener('resize', () => panoCamera.applyStageLayout());

// 8. Wire SyncEngine -> Map Theme, KML Sync, Rig Overlays & Inspector
function applyThemeChange(nextThemeId) {
  const prev = THEMES[appliedThemeId] || THEMES['google-earth'];
  const next = THEMES[nextThemeId] || THEMES['google-earth'];
  appliedThemeId = next.id;

  // Map theme updates the 3D globe & data overlays only — website UI chrome stays consistent.
  const sameVectorDark = prev.styleType === 'vector-dark' && next.styleType === 'vector-dark';
  if (!sameVectorDark) {
    styleReady = false;
    map.setStyle(getMapStyleForTheme(next.id), { diff: false });
    return;
  }

  applyThemeToMap(map, next.id, { buildings: sync.state.layers.buildings });
  syncTerminatorLayer();
  syncCablesLayer();
  syncKmlLayers();
  syncPlanetaryGridLayer();
  syncPlanetaryLandmarksLayer();
  syncStreetCoverageLayer();
  updateDeckOverlay();
}

sync.on('camera', (masterCam) => {
  orbitResumeAt = Date.now() + 2600;
  panoCamera.cancelFly();
  panoCamera.applyMasterCamera(masterCam);
  hud.refreshCoords(masterCam);
  syncSkybox(masterCam);
});

sync.on('streetViewCamera', (view) => {
  streetViewer.applyRemoteView(view);
});

sync.on('flyTo', (fly) => {
  orbitResumeAt = Date.now() + (fly?.duration ?? 2200) + 1200;
  // Single authoritative screen drives the 60 FPS flyTo curve and streams every frame
  // via BroadcastChannel/WS so all 3/5/7/27+ screens stay 100% frame-locked with zero drift!
  if (!receiver.isAuthoritativeScreen()) {
    panoCamera.cancelFly();
    return;
  }
  panoCamera.flyToMaster(fly, (curMaster, done) => {
    sync.broadcastCamera(curMaster, done);
    hud.refreshCoords(curMaster);
    syncSkybox(curMaster);
  });
});

sync.on('state', ({ state, patch }) => {
  // Fast path for 12Hz synced timeline / AnimatedUpdate playback frames so we never rebuild DOM lists!
  const patchKeys = Object.keys(patch || {});
  if (
    patchKeys.length > 0 &&
    patchKeys.every((k) => k === 'kmlTimeline' || k === 'kmlOverrides')
  ) {
    syncKmlLayers();
    hud.refreshKmlPlayback();
    return;
  }

  if (patch.rig?.mode) {
    userLockedMode = true;
  }
  if (patch.rig) {
    panoCamera.updateRig(state.rig);
    syncSkybox(state.camera);
  }
  if (patch.theme !== undefined && state.theme !== appliedThemeId) {
    applyThemeChange(state.theme);
  } else if (patch.planet !== undefined) {
    syncTerminatorLayer();
    syncCablesLayer();
    syncPlanetaryGridLayer();
    syncPlanetaryLandmarksLayer();
  } else if (patch.layers?.buildings !== undefined) {
    applyThemeToMap(map, state.theme, { buildings: state.layers.buildings });
  }
  if (patch.layers?.terminator !== undefined) {
    syncTerminatorLayer();
  }
  if (patch.layers?.cables !== undefined || patch.fx?.glow !== undefined) {
    syncCablesLayer();
  }
  if (
    patch.layers?.planetaryGrid !== undefined ||
    patch.fx?.glow !== undefined
  ) {
    syncPlanetaryGridLayer();
  }
  if (
    patch.layers?.planetaryMissions !== undefined ||
    patch.layers?.planetaryGeology !== undefined ||
    patch.fx?.glow !== undefined
  ) {
    syncPlanetaryLandmarksLayer();
  }
  if (patch.kmlDocs !== undefined) {
    if (receiver.isAuthoritativeScreen()) {
      kmlPlayer.syncTimelineBoundsFromDocs();
      const activeTour = state.kmlTour;
      if (activeTour?.active) {
        const stillThere = (state.kmlDocs || []).some((d) => d.id === activeTour.docId && d.visible);
        if (!stillThere) kmlPlayer.stopTour(true);
      }
    }
    syncKmlLayers();
    hud.refreshFeeds();
  } else if (
    patch.kmlTimeline !== undefined ||
    patch.kmlTour !== undefined ||
    patch.kmlOverrides !== undefined
  ) {
    syncKmlLayers();
  }
  if (patch.planet !== undefined && state.planet !== 'earth') {
    streetCoverageOn = false;
    hud.setStreetCoverageVisual(false);
    syncStreetCoverageLayer();
    if (state.streetView) {
      streetViewer.close();
    }
  }
  if (patch.streetView !== undefined) {
    if (state.streetView?.active) {
      const pre =
        lastPreloadedSv &&
        lastPreloadedSv.id === state.streetView.id &&
        lastPreloadedSv.url === state.streetView.imageUrl
          ? lastPreloadedSv.preloaded
          : null;
      lastPreloadedSv = null;
      streetViewer.open(state.streetView, pre);
    } else {
      streetViewer.close();
    }
  }
  hud.refreshUi();
  updateDeckOverlay();
});

sync.on('peers', (peers) => {
  const screenPeers = peers.filter((p) => p.role !== 'controller');
  panoCamera.setActiveSlots(screenPeers.map((p) => p.screenIndex));
  hud.refreshPeers(screenPeers);
  syncSkybox(sync.state.camera);

  const anyCurved = screenPeers.some((p) => p.mode === 'curved');
  if (
    !userLockedMode &&
    !anyCurved &&
    screenPeers.length > 1 &&
    sync.screenIndex === 0 &&
    sync.state.rig.mode === 'single'
  ) {
    sync.updateState({ rig: { mode: 'wall' } });
  }
});

sync.on('transportStatus', (st) => hud.refreshTransportStatus(st));

// 9. Feed Updates + Smooth Pulse, Auto-Orbit & Incoming API 360° Orbit
feeds.onUpdate((fm, reason) => {
  if (reason !== 'tick') hud.refreshFeeds();
  if (reason === 'cables') syncCablesLayer();
  updateDeckOverlay();
});

// Pause gentle auto-orbit seamlessly while user drags or zooms the globe
stageEl.addEventListener('pointerdown', () => {
  isUserDragging = true;
  lastUserInteractAt = Date.now();
  orbitResumeAt = Date.now() + 2600;
});
window.addEventListener('pointerup', () => {
  if (isUserDragging) {
    isUserDragging = false;
    lastUserInteractAt = Date.now();
    orbitResumeAt = Date.now() + 2200;
  }
});
window.addEventListener('pointercancel', () => {
  isUserDragging = false;
});
stageEl.addEventListener(
  'wheel',
  () => {
    lastUserInteractAt = Date.now();
    orbitResumeAt = Date.now() + 2200;
  },
  { passive: true }
);

setInterval(() => {
  pulsePhase = (pulsePhase + 0.035) % 1;
  if (sync.state.layers.earthquakes && feeds.earthquakes.length > 0) {
    updateDeckOverlay();
  }
}, 50);

// Smooth 60 FPS Google Earth–style keyboard flight controller (Arrows/WASD/Q/E/Shift/+/-/N/T)
const kbNav = new KeyboardNavigator({
  isBlocked: () => Boolean(sync.state.streetView?.active),
  onEngage: () => {
    lastUserInteractAt = Date.now();
    orbitResumeAt = Date.now() + 2600;
    panoCamera.cancelFly();
    if (sync.state.rigOrbit?.active) {
      sync.updateState({ rigOrbit: { active: false, target: null, label: null, sourceId: null } });
    }
    if (sync.state.kmlTour?.playing) {
      sync.updateState({ kmlTour: { ...sync.state.kmlTour, playing: false } });
    }
  },
  onSnapNorth: () => {
    const cur = panoCamera.localToMaster();
    sync.broadcastFlyTo({ ...cur, bearing: 0, duration: 550 });
  },
  onToggleTilt: () => {
    const cur = panoCamera.localToMaster();
    const is3d = (cur.pitch || 0) > 10;
    sync.broadcastFlyTo({ ...cur, pitch: is3d ? 0 : 55, duration: 600 });
  },
});

// Silky 60 FPS delta-time loop for Keyboard Flight, KML/API 360° Orbit, and gentle Auto-Rotate
let lastOrbitFrame = performance.now();
let lastHudCoordTick = 0;

function tickAutoOrbit(now) {
  requestAnimationFrame(tickAutoOrbit);
  const dt = Math.min((now - lastOrbitFrame) / 1000, 0.1);
  lastOrbitFrame = now;

  // 0. Synced KML Timeline (`<TimeStamp>`, `<TimeSpan>`, `<gx:Track>`) & `<gx:Tour>` Playlist Engine
  if (kmlPlayer.tick(dt)) {
    syncKmlLayers();
    hud.refreshKmlTimelineTick();
  }

  // 1. Continuous 60 FPS Keyboard Flight (Arrows / WASD / Q/E / Shift+Arrows / +/-)
  if (kbNav.hasActiveMotion() && !sync.state.streetView?.active) {
    const cur = panoCamera.localToMaster();
    const nextCam = kbNav.step(cur, dt);
    if (nextCam) {
      orbitResumeAt = Date.now() + 2600;
      panoCamera.applyMasterCamera(nextCam);
      sync.broadcastCamera(nextCam);
      syncSkybox(nextCam);
      if (now - lastHudCoordTick >= 60) {
        lastHudCoordTick = now;
        hud.refreshCoords(nextCam);
      }
      return;
    }
  }

  // 2. Active KML / API 360° Rig Orbit (runs smoothly at 60 FPS around any landmark or city!)
  if (sync.state.rigOrbit?.active && !sync.state.streetView?.active) {
    const orbitCam = receiver.tickOrbit(dt);
    if (orbitCam) {
      syncSkybox(orbitCam);
      if (now - lastHudCoordTick >= 80) {
        lastHudCoordTick = now;
        hud.refreshCoords(orbitCam);
      }
    }
    return;
  }

  // 3. Gentle planetary Auto-Rotate at global zoom
  if (
    !sync.state.fx.autoOrbit ||
    !receiver.isAuthoritativeScreen() ||
    sync.state.streetView?.active ||
    sync.state.kmlTour?.playing ||
    streetCoverageOn ||
    panoCamera._activeFly ||
    isUserDragging ||
    Date.now() <= orbitResumeAt
  ) {
    return;
  }

  const cur = panoCamera.localToMaster();
  if (cur.zoom > 6.5) return;

  const degPerSec = 4.2 / Math.pow(2, Math.max(0, cur.zoom - 2.35));
  const nextLng = (((cur.center[0] + degPerSec * dt + 180) % 360) + 360) % 360 - 180;
  const nextCam = { ...cur, center: [nextLng, cur.center[1]], autoRotate: true };
  panoCamera.applyMasterCamera(nextCam);
  sync.broadcastCamera(nextCam);
  syncSkybox(nextCam);

  if (now - lastHudCoordTick >= 80) {
    lastHudCoordTick = now;
    hud.refreshCoords(nextCam);
  }
}
requestAnimationFrame(tickAutoOrbit);

setInterval(() => syncTerminatorLayer(), 60_000);

sync.start();
feeds.start();
hud.refreshCoords(sync.state.camera);
syncSkybox(sync.state.camera);

// Register PWA Service Worker (top-level window only; never intercepts APIs, WS, or Vite dev HMR)
if (
  'serviceWorker' in navigator &&
  window.self === window.top &&
  window.location.protocol.startsWith('http')
) {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
}
receiver.renderSlaveOverlays();
