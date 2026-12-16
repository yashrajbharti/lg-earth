import { THEMES, getThemesForPlanet, getPlanetForTheme } from '../map/mapStyle.js';
import {
  PLANETS,
  MOON_PRESETS,
  MARS_PRESETS,
  PLANETARY_LANDMARKS,
  getPlanetaryLandmarkCounts,
} from '../map/planetaryData.js';
import { getSampleKmlsForPlanet } from '../kml/sampleKml.js';
import { mapLibreZoomToRange } from '../kml/kmlParser.js';
import { createAutoMarquee } from './marquee.js';
import { searchLocalPlaces } from '../data/searchIndex.js';

export const FLY_PRESETS = [
  {
    id: 'orbit',
    label: 'Whole Earth',
    sub: 'Full 3D View',
    icon: 'public',
    center: [8, 28],
    zoom: 2.35,
    pitch: 20,
    bearing: 0,
    projection: 'globe',
  },
  {
    id: 'iss',
    label: 'Track ISS Live',
    sub: 'Orbital Lock',
    icon: 'satellite_alt',
    dynamic: 'iss',
  },
  {
    id: 'tokyo',
    label: 'Tokyo 3D',
    sub: 'Imperial Palace',
    icon: 'location_city',
    center: [139.7528, 35.6852],
    zoom: 14.8,
    pitch: 64,
    bearing: 32,
    projection: 'globe',
  },
  {
    id: 'nyc',
    label: 'Manhattan 3D',
    sub: 'New York Skyline',
    icon: 'apartment',
    center: [-74.006, 40.7128],
    zoom: 15.0,
    pitch: 66,
    bearing: 28,
    projection: 'globe',
  },
  {
    id: 'paris',
    label: 'Paris',
    sub: 'Eiffel & Seine',
    icon: 'tour',
    center: [2.2945, 48.8584],
    zoom: 15.0,
    pitch: 62,
    bearing: 40,
    projection: 'globe',
  },
  {
    id: 'giza',
    label: 'Giza Pyramids',
    sub: 'Cairo · Egypt',
    icon: 'change_history',
    center: [31.1342, 29.9792],
    zoom: 15.2,
    pitch: 62,
    bearing: -35,
    projection: 'globe',
  },
  {
    id: 'everest',
    label: 'Mt. Everest',
    sub: 'Himalayas · 8,849m',
    icon: 'terrain',
    center: [86.925, 27.9881],
    zoom: 12.4,
    pitch: 65,
    bearing: -20,
    projection: 'globe',
  },
  {
    id: 'grand-canyon',
    label: 'Grand Canyon',
    sub: 'Arizona Gorge',
    icon: 'landscape',
    center: [-112.1129, 36.1069],
    zoom: 12.2,
    pitch: 64,
    bearing: 35,
    projection: 'globe',
  },
  {
    id: 'alps',
    label: 'Swiss Alps',
    sub: 'Matterhorn Peak',
    icon: 'landscape',
    center: [7.6586, 45.9766],
    zoom: 12.2,
    pitch: 66,
    bearing: -25,
    projection: 'globe',
  },
  {
    id: 'rio',
    label: 'Rio de Janeiro',
    sub: 'Sugarloaf & Bay',
    icon: 'beach_access',
    center: [-43.1729, -22.9519],
    zoom: 13.4,
    pitch: 64,
    bearing: 28,
    projection: 'globe',
  },
  {
    id: 'la-palma',
    label: 'La Palma',
    sub: 'Canary Volcano',
    icon: 'volcano',
    center: [-17.868, 28.613],
    zoom: 11.4,
    pitch: 58,
    bearing: 24,
    projection: 'globe',
  },
  {
    id: 'lleida',
    label: 'LG LAB Lleida',
    sub: 'Spain HQ',
    icon: 'hub',
    center: [0.62, 41.6176],
    zoom: 12.6,
    pitch: 58,
    bearing: 15,
    projection: 'globe',
  },
];

const LAYER_META = [
  { key: 'satellites', name: 'Satellites', sub: 'CelesTrak SGP4 3D', icon: 'satellite_alt', color: '#48f5a5', hasFeed: true },
  { key: 'flights', name: 'Global Flights', sub: 'ADS-B Live Track', icon: 'flight', color: '#ffc43d', hasFeed: true },
  { key: 'cables', name: 'Submarine Cables', sub: 'Undersea Fiber Backbone', icon: 'cable', color: '#38bdf8', hasFeed: true },
  { key: 'earthquakes', name: 'Earthquakes', sub: 'USGS 24h Seismic', icon: 'earthquake', color: '#ff5460', hasFeed: true },
  { key: 'terminator', name: 'Day / Night', sub: 'UTC Solar Terminator', icon: 'brightness_6', color: '#a8c7fa', hasFeed: false },
  { key: 'buildings', name: '3D Buildings', sub: 'Extruded City Mesh', icon: 'apartment', color: '#c4b5fd', hasFeed: false },
];

const PLANETARY_LAYERS_META = {
  moon: [
    {
      key: 'planetaryMissions',
      name: 'Mission Landing Sites',
      sub: 'Apollo & Chandrayaan-3',
      icon: 'flag',
      color: '#60a5fa',
      countKey: 'missions',
      sourceBadge: 'NASA',
    },
    {
      key: 'planetaryGeology',
      name: 'Craters, Maria & Basins',
      sub: 'Tycho, Copernicus, Orientale',
      icon: 'adjust',
      color: '#e2e8f0',
      countKey: 'geology',
      sourceBadge: 'IAU',
    },
    {
      key: 'planetaryGrid',
      name: 'Selenographic Grid',
      sub: '30° Lunar Lat / Lon Lines',
      icon: 'grid_on',
      color: '#a8c7fa',
      countKey: null,
      sourceBadge: null,
    },
    {
      key: '__elevation',
      name: 'LOLA Elevation Relief',
      sub: 'Laser Altimeter Hypsometry',
      icon: 'terrain',
      color: '#34d399',
      isElevationToggle: true,
    },
  ],
  mars: [
    {
      key: 'planetaryMissions',
      name: 'Rovers & Landers',
      sub: 'Perseverance, Curiosity, InSight',
      icon: 'rocket_launch',
      color: '#34d399',
      countKey: 'missions',
      sourceBadge: 'NASA',
    },
    {
      key: 'planetaryGeology',
      name: 'Volcanoes, Canyons & Basins',
      sub: 'Olympus Mons, Valles Marineris',
      icon: 'volcano',
      color: '#fb923c',
      countKey: 'geology',
      sourceBadge: 'IAU',
    },
    {
      key: 'planetaryGrid',
      name: 'Areographic Grid',
      sub: '30° Mars Lat / Lon Lines',
      icon: 'grid_on',
      color: '#fdba74',
      countKey: null,
      sourceBadge: null,
    },
    {
      key: '__elevation',
      name: 'MOLA Elevation Relief',
      sub: 'Orbiter Laser Altimeter Map',
      icon: 'terrain',
      color: '#fbbf24',
      isElevationToggle: true,
    },
  ],
};

export function initHud({
  sync,
  feeds,
  camera,
  apiDialog,
  isEmbedded,
  startHidden,
  onAddScreenTab,
  onImportFiles,
  onLoadSampleKml,
  onExportActiveKml,
  onSelectKmlPlacemark,
  onToggleStreetCoverage,
  onPegmanMove,
  onPegmanDrop,
  onToast,
}) {
  const root = document.getElementById('hud-root');
  if (isEmbedded) {
    root.classList.add('hud-embedded');
  } else if (startHidden) {
    root.classList.add('hud-hidden');
  }

  const cornerPill = document.getElementById('screen-corner-pill');
  const sideSheet = document.getElementById('m3-sheet');
  // Auto-collapse side drawer on small/mobile/split viewports so the 3D globe gets full room
  if (!isEmbedded && window.innerWidth <= 768) {
    sideSheet?.classList.add('collapsed');
  }
  const fileInput = document.getElementById('kml-file-input');
  const layerListEl = document.getElementById('layer-list');
  const presetGridEl = document.getElementById('preset-grid');
  const themeGridEl = document.getElementById('theme-grid');
  const themeCountBadge = document.getElementById('theme-count-badge');
  const themesSectionTitle = document.getElementById('themes-section-title');
  const destSectionTitle = document.getElementById('dest-section-title');
  const orbitToggleTitle = document.getElementById('orbit-toggle-title');
  const orbitToggleSub = document.getElementById('orbit-toggle-sub');
  const tabLayersLabel = document.getElementById('tab-btn-layers-label');
  const layersSectionTitle = document.getElementById('layers-section-title');
  const layersSectionBadge = document.getElementById('layers-section-badge');
  const layersDropdownEl = document.getElementById('ge-menu-layers');
  const menuResetViewLabel = document.getElementById('menu-reset-view-label');
  const menuResetViewIcon = document.getElementById('menu-reset-view-icon');
  const menuAutoOrbitLabel = document.getElementById('menu-auto-orbit-label');
  const fabResetOrbitBtn = document.getElementById('fab-reset-orbit');
  const fabResetIcon = document.getElementById('fab-reset-icon');
  const sampleKmlRowEl = document.getElementById('sample-kml-row');
  const planetSegEl = document.getElementById('planet-seg');
  const planetActiveLabel = document.getElementById('planet-active-label');
  const kmlListEl = document.getElementById('kml-doc-list');
  const tickerCoordsMarquee = createAutoMarquee(document.getElementById('ticker-coords'), { speedPxPerSec: 38, gapPx: 36 });
  const tickerFeedMarquee = createAutoMarquee(document.getElementById('ticker-feed'), { speedPxPerSec: 42, gapPx: 48 });

  const lastThemeByPlanet = {
    earth: 'blue-marble',
    moon: 'moon-lro',
    mars: 'mars-viking',
  };
  let renderedPlanetId = null;

  function getActivePresets(planetId = sync.state.planet || 'earth') {
    if (planetId === 'moon') return MOON_PRESETS;
    if (planetId === 'mars') return MARS_PRESETS;
    return FLY_PRESETS;
  }

  function switchPlanet(planetId) {
    const p = PLANETS[planetId] || PLANETS.earth;
    const nextTheme = lastThemeByPlanet[p.id] || p.defaultTheme;
    sync.updateState({ planet: p.id, theme: nextTheme, selectedFeature: null });
    sync.broadcastFlyTo({ ...p.defaultCamera, duration: 900 });
  }
  const modeSegEl = document.getElementById('mode-seg');
  const screenSlotReadout = document.getElementById('screen-slot-readout');
  const rigScaleBadge = document.getElementById('rig-scale-badge');
  const projSegEl = document.getElementById('proj-seg');
  const bezelSlider = document.getElementById('bezel-slider');
  const bezelVal = document.getElementById('bezel-val');
  const yawSlider = document.getElementById('yaw-slider');
  const yawVal = document.getElementById('yaw-val');
  const glowSlider = document.getElementById('glow-slider');
  const glowVal = document.getElementById('glow-val');
  const autoFovToggle = document.getElementById('auto-fov-toggle');
  const scanlinesToggle = document.getElementById('scanlines-toggle');
  const orbitToggle = document.getElementById('orbit-toggle');
  const wsInput = document.getElementById('ws-url-input');
  const wsConnectBtn = document.getElementById('btn-ws-connect');
  const wsStatusEl = document.getElementById('ws-status-pill');
  const apiPillBtn = document.getElementById('btn-open-api');
  const compassIcon = document.getElementById('fab-compass-icon');
  const btn3DTilt = document.getElementById('fab-3d-toggle');
  const pegmanBtn = document.getElementById('fab-pegman');
  const pegmanGhost = document.getElementById('pegman-drag-ghost');
  const pegmanBanner = document.getElementById('pegman-drag-banner');
  let streetCoverageActive = false;
  let isPegmanDragging = false;
  let lastKnownZoom = sync.state.camera?.zoom ?? 2.35;

  // ---------- 1. Google Earth Top Menu Bar (WAI-ARIA Down-Arrow Menubar A11y) ----------
  const menusNav = document.getElementById('ge-menus');
  const menuWraps = Array.from(document.querySelectorAll('.ge-menu-wrap'));
  const menuTriggers = menuWraps.map((w) => w.querySelector('.ge-menu-trigger')).filter(Boolean);
  const searchWrap = document.getElementById('ge-search-wrap');
  const searchInput = document.getElementById('ge-search-input');
  const searchClearBtn = document.getElementById('ge-search-clear');
  const searchResultsEl = document.getElementById('ge-search-results');
  let activeSearchIdx = -1;

  function setRovingTrigger(targetIdx) {
    menuTriggers.forEach((t, i) => {
      t.setAttribute('tabindex', i === targetIdx ? '0' : '-1');
    });
  }

  function getMenuItems(wrap) {
    return Array.from(wrap.querySelectorAll('.ge-dropdown [role="menuitem"]:not([disabled])'));
  }

  function closeMenus(restoreTrigger = false) {
    let activeTrigger = null;
    menuWraps.forEach((w) => {
      const trigger = w.querySelector('.ge-menu-trigger');
      if (w.classList.contains('open')) {
        activeTrigger = trigger;
        w.classList.remove('open');
      }
      trigger?.setAttribute('aria-expanded', 'false');
    });
    if (restoreTrigger && activeTrigger) {
      activeTrigger.focus();
    }
  }

  function openMenu(wrap, focusTarget = null) {
    const idx = menuWraps.indexOf(wrap);
    if (idx === -1) return;
    closeSearchMenu();
    menuWraps.forEach((w, i) => {
      const open = i === idx;
      w.classList.toggle('open', open);
      w.querySelector('.ge-menu-trigger')?.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    setRovingTrigger(idx);
    if (focusTarget) {
      const items = getMenuItems(wrap);
      if (items.length) {
        const el = focusTarget === 'last' ? items[items.length - 1] : items[0];
        el.focus();
        el.scrollIntoView({ block: 'nearest' });
      }
    }
  }

  menuWraps.forEach((wrap, wrapIdx) => {
    const trigger = wrap.querySelector('.ge-menu-trigger');
    const dropdown = wrap.querySelector('.ge-dropdown');

    trigger?.addEventListener('click', (e) => {
      e.stopPropagation();
      const wasOpen = wrap.classList.contains('open');
      if (wasOpen) {
        closeMenus(false);
      } else {
        openMenu(wrap, null);
      }
    });

    trigger?.addEventListener('mouseenter', () => {
      if (menuWraps.some((w) => w.classList.contains('open'))) {
        openMenu(wrap, null);
      }
    });

    trigger?.addEventListener('keydown', (e) => {
      const anyOpen = menuWraps.some((w) => w.classList.contains('open'));
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        openMenu(wrap, 'first');
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        openMenu(wrap, 'last');
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (wrap.classList.contains('open')) {
          closeMenus(true);
        } else {
          openMenu(wrap, 'first');
        }
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const nextIdx = (wrapIdx + 1) % menuWraps.length;
        setRovingTrigger(nextIdx);
        if (anyOpen) openMenu(menuWraps[nextIdx], 'first');
        else menuTriggers[nextIdx]?.focus();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const prevIdx = (wrapIdx - 1 + menuWraps.length) % menuWraps.length;
        setRovingTrigger(prevIdx);
        if (anyOpen) openMenu(menuWraps[prevIdx], 'first');
        else menuTriggers[prevIdx]?.focus();
      } else if (e.key === 'Home') {
        e.preventDefault();
        setRovingTrigger(0);
        menuTriggers[0]?.focus();
      } else if (e.key === 'End') {
        e.preventDefault();
        const last = menuTriggers.length - 1;
        setRovingTrigger(last);
        menuTriggers[last]?.focus();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeMenus(true);
      }
    });

    dropdown?.addEventListener('keydown', (e) => {
      const items = getMenuItems(wrap);
      if (!items.length) return;
      const curIdx = items.indexOf(document.activeElement);

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const next = items[(curIdx + 1) % items.length];
        next.focus();
        next.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const prev = items[(curIdx - 1 + items.length) % items.length];
        prev.focus();
        prev.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Home') {
        e.preventDefault();
        items[0].focus();
        items[0].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'End') {
        e.preventDefault();
        const last = items[items.length - 1];
        last.focus();
        last.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        const nextIdx = (wrapIdx + 1) % menuWraps.length;
        openMenu(menuWraps[nextIdx], 'first');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const prevIdx = (wrapIdx - 1 + menuWraps.length) % menuWraps.length;
        openMenu(menuWraps[prevIdx], 'first');
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeMenus(true);
      } else if (e.key === 'Tab') {
        closeMenus(false);
      } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        // First-letter typeahead inside open menu
        const ch = e.key.toLowerCase();
        for (let step = 1; step <= items.length; step++) {
          const cand = items[(Math.max(0, curIdx) + step) % items.length];
          const label = cand.textContent?.trim().toLowerCase() || '';
          if (label.startsWith(ch) || label.replace(/^theme:\s*/, '').startsWith(ch)) {
            e.preventDefault();
            cand.focus();
            cand.scrollIntoView({ block: 'nearest' });
            break;
          }
        }
      }
    });
  });

  menusNav?.addEventListener('focusout', (e) => {
    if (!e.relatedTarget || !menusNav.contains(e.relatedTarget)) {
      closeMenus(false);
    }
  });

  // Capture-phase outside pointer dismissal so clicks on MapLibre canvas or stopPropagation buttons always close menus
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (menusNav && !menusNav.contains(e.target)) {
        closeMenus(false);
      }
      if (searchWrap && !searchWrap.contains(e.target)) {
        closeSearchMenu();
      }
    },
    true
  );

  window.addEventListener('blur', () => {
    closeMenus(false);
    closeSearchMenu();
  });

  function switchSheetTab(tabName) {
    sideSheet.classList.remove('collapsed');
    document.querySelectorAll('.sheet-tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-pane').forEach((p) => {
      p.classList.toggle('active', p.id === `pane-${tabName}`);
    });
  }

  document.querySelectorAll('.sheet-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchSheetTab(btn.dataset.tab));
  });

  // Brand button toggles the Material 3 Expressive side sheet
  document.getElementById('btn-brand-sheet')?.addEventListener('click', () => {
    sideSheet.classList.toggle('collapsed');
  });

  // Make popovers programmatically focusable so scrollbar drags stay inside focusout bounds
  menuWraps.forEach((w) => w.querySelector('.ge-dropdown')?.setAttribute('tabindex', '-1'));
  searchResultsEl?.setAttribute('tabindex', '-1');

  // Wire menu actions via single delegated click listener so planet-dynamic menus stay live
  menusNav?.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    e.stopPropagation();
    const action = el.dataset.action;
    const fromKeyboard = e.detail === 0;
    const keepModalFocus = action === 'open-api' || action === 'import-kml';
    closeMenus(fromKeyboard && !keepModalFocus);
    handleMenuAction(action, el.dataset.value);
  });

  function handleMenuAction(action, value) {
    switch (action) {
      case 'import-kml':
        fileInput?.click();
        break;
      case 'load-sample':
        onLoadSampleKml?.(value);
        switchSheetTab('kml');
        break;
      case 'export-kml':
        onExportActiveKml?.();
        break;
      case 'clear-kml':
        sync.updateState({ kmlDocs: [], selectedFeature: null });
        onToast?.('Cleared all KML overlays across tabs', 'ok');
        break;
      case 'set-planet':
        switchPlanet(value);
        break;
      case 'set-theme': {
        const body = getPlanetForTheme(value);
        lastThemeByPlanet[body] = value;
        sync.updateState({ planet: body, theme: value });
        break;
      }
      case 'set-proj':
        sync.broadcastCamera({ projection: value }, true);
        camera.applyMasterCamera(sync.state.camera);
        refreshUi();
        break;
      case 'toggle-layer':
        sync.updateState({ layers: { [value]: !sync.state.layers[value] } });
        break;
      case 'toggle-elevation-theme': {
        const body = sync.state.planet || 'earth';
        const pMeta = PLANETS[body];
        if (pMeta?.elevationTheme) {
          const nextTheme = sync.state.theme === pMeta.elevationTheme ? pMeta.defaultTheme : pMeta.elevationTheme;
          lastThemeByPlanet[body] = nextTheme;
          sync.updateState({ planet: body, theme: nextTheme });
        }
        break;
      }
      case 'toggle-orbit':
        sync.updateState({ fx: { autoOrbit: !sync.state.fx.autoOrbit } });
        break;
      case 'toggle-sheet':
        sideSheet.classList.toggle('collapsed');
        break;
      case 'open-tab':
        switchSheetTab(value);
        break;
      case 'toggle-hud':
        if (!isEmbedded) root.classList.toggle('hud-hidden');
        break;
      case 'fullscreen':
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
          document.exitFullscreen?.().catch(() => {});
        }
        break;
      case 'set-mode':
        sync.updateState({ rig: { mode: value } });
        break;
      case 'add-screen-tab':
        onAddScreenTab?.();
        break;
      case 'open-rig-sim':
        window.location.href = './rig.html';
        break;
      case 'open-api':
        apiDialog.open();
        break;
      case 'api-sim-logo':
        sync.updateState({
          rigLogo: { title: 'LG Web Virtual Rig', imageUrl: '' },
        });
        onToast?.('Displayed Logo overlay on Leftmost Screen (-1)', 'ok');
        break;
      case 'api-sim-balloon':
        sync.updateState({
          rigBalloon: {
            title: 'LG Web Rig Telemetry',
            html: '<b>Mode:</b> Web Liquid Galaxy Replacement<br/><b>Screen:</b> Rightmost Slave (+1)<br/><b>API:</b> Listening on <code>/api/lg-connection/*</code>',
          },
        });
        onToast?.('Displayed HTML Balloon on Rightmost Screen (+1)', 'ok');
        break;
      case 'api-start-orbit':
        sync.updateState({ rigOrbit: { active: true, target: null } });
        onToast?.('Started 360° Rig Orbit across all screens', 'ok');
        break;
      case 'api-stop-orbit':
        sync.updateState({ rigOrbit: { active: false, target: null } });
        onToast?.('Stopped Rig Orbit', 'ok');
        break;
      case 'api-clean-all':
        sync.updateState({
          kmlDocs: [],
          rigLogo: null,
          rigBalloon: null,
          rigOrbit: { active: false, target: null },
          selectedFeature: null,
        });
        onToast?.('Cleaned all KML, Logo & Balloon overlays', 'ok');
        break;
      case 'reset-orbit':
        sync.broadcastFlyTo(getActivePresets()[0]);
        break;
    }
  }

  // ---------- 2. Google Earth Pill Search Bar (Focus-Bound + Down-Arrow Combobox A11y) ----------
  function closeSearchMenu() {
    activeSearchIdx = -1;
    searchResultsEl?.classList.remove('open');
    searchInput?.setAttribute('aria-expanded', 'false');
    searchInput?.removeAttribute('aria-activedescendant');
  }

  function setActiveSearchIndex(idx, shouldScroll = true) {
    if (!searchResultsEl) return;
    const rows = Array.from(searchResultsEl.querySelectorAll('.search-row'));
    if (!rows.length) {
      activeSearchIdx = -1;
      searchInput?.removeAttribute('aria-activedescendant');
      return;
    }
    if (idx < 0 || idx >= rows.length) {
      activeSearchIdx = -1;
      rows.forEach((r) => {
        r.classList.remove('is-active');
        r.setAttribute('aria-selected', 'false');
      });
      searchInput?.removeAttribute('aria-activedescendant');
      return;
    }
    activeSearchIdx = idx;
    rows.forEach((r, i) => {
      const selected = i === idx;
      r.classList.toggle('is-active', selected);
      r.setAttribute('aria-selected', selected ? 'true' : 'false');
    });
    const activeRow = rows[idx];
    searchInput?.setAttribute('aria-activedescendant', activeRow.id);
    if (shouldScroll) {
      activeRow.scrollIntoView({ block: 'nearest' });
    }
  }

  function syncSearchClearButton() {
    if (!searchClearBtn || !searchInput) return;
    searchClearBtn.classList.toggle('visible', searchInput.value.trim().length > 0);
  }

  function selectSearchItem(item) {
    if (!item) return;
    closeSearchMenu();
    if (searchInput) {
      searchInput.value = item.title;
      syncSearchClearButton();
      searchInput.blur();
    }
    if (item.dynamic === 'iss') {
      flyToIss();
      return;
    }
    if (item.switchPlanet && PLANETS[item.switchPlanet]) {
      const p = PLANETS[item.switchPlanet];
      const nextTheme = lastThemeByPlanet[p.id] || p.defaultTheme;
      sync.updateState({ planet: p.id, theme: nextTheme, selectedFeature: null });
      if (searchInput) {
        searchInput.value = item.title;
        syncSearchClearButton();
      }
      onToast?.(`Switched to ${p.label} → ${item.title}`, 'ok');
    }
    sync.broadcastFlyTo(item.target);
  }

  function renderSearchList(items, { forceOpen = false, emptyQuery = '' } = {}) {
    if (!searchResultsEl) return;
    searchResultsEl._items = items;
    activeSearchIdx = -1;
    searchInput?.removeAttribute('aria-activedescendant');

    const isFocused = Boolean(searchWrap && searchWrap.contains(document.activeElement));
    if (!isFocused && !forceOpen) {
      closeSearchMenu();
      return;
    }

    if (!items.length) {
      if (!emptyQuery) {
        closeSearchMenu();
        return;
      }
      searchResultsEl.innerHTML = `<div class="search-empty">No match for “${escapeHtml(emptyQuery)}”. Try a city, country, landmark, crater, or coordinates (e.g. <code>27.17, 78.04</code>).</div>`;
      searchResultsEl.classList.add('open');
      searchInput?.setAttribute('aria-expanded', 'true');
      return;
    }

    searchResultsEl.innerHTML = items
      .map(
        (it, i) => `
        <button
          type="button"
          class="search-row"
          id="ge-search-opt-${i}"
          role="option"
          tabindex="-1"
          aria-selected="false"
          data-sidx="${i}"
        >
          <span class="ms" aria-hidden="true">${it.icon || 'location_on'}</span>
          <div style="min-width:0;">
            <div class="search-row-title">${escapeHtml(it.title)}${
          it.switchPlanet
            ? `<span class="search-planet-tag">${escapeHtml(PLANETS[it.switchPlanet]?.label || it.switchPlanet)}</span>`
            : ''
        }</div>
            <div class="search-row-sub">${escapeHtml(it.sub || '')}</div>
          </div>
        </button>`
      )
      .join('');
    searchResultsEl.classList.add('open');
    searchInput?.setAttribute('aria-expanded', 'true');
  }

  // Prevent pointerdown inside search results from blurring the input before click fires
  searchResultsEl?.addEventListener('mousedown', (e) => {
    if (e.target.closest('.search-row')) {
      e.preventDefault();
    }
  });

  searchClearBtn?.addEventListener('mousedown', (e) => e.preventDefault());
  searchClearBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!searchInput) return;
    searchInput.value = '';
    syncSearchClearButton();
    searchInput.focus();
    showDefaultSearchSuggestions();
  });

  searchResultsEl?.addEventListener('pointermove', (e) => {
    const row = e.target.closest('.search-row');
    if (!row) return;
    const idx = Number(row.dataset.sidx);
    if (Number.isFinite(idx) && idx !== activeSearchIdx) {
      setActiveSearchIndex(idx, false);
    }
  });

  searchResultsEl?.addEventListener('click', (e) => {
    e.stopPropagation();
    const row = e.target.closest('.search-row');
    if (!row) return;
    const item = searchResultsEl._items?.[Number(row.dataset.sidx)];
    selectSearchItem(item);
  });

  function showDefaultSearchSuggestions() {
    const presets = getActivePresets();
    renderSearchList(
      presets.slice(0, 7).map((p) => ({
        icon: p.dynamic === 'iss' ? 'satellite_alt' : p.icon || 'travel_explore',
        title: p.label,
        sub: p.sub,
        dynamic: p.dynamic,
        target: p,
      }))
    );
  }

  function runOfflineSearch(query) {
    const q = String(query || '').trim();
    if (!q) {
      showDefaultSearchSuggestions();
      return;
    }
    const planet = sync.state.planet || 'earth';
    const matches = searchLocalPlaces({
      query: q,
      activePlanet: planet,
      presets: getActivePresets(planet),
      kmlDocs: sync.state.kmlDocs || [],
      limit: 8,
    });
    renderSearchList(matches, { emptyQuery: q });
  }

  function openSearchSuggestions() {
    closeMenus(false);
    if (!searchInput) return;
    if (!searchInput.value.trim()) {
      showDefaultSearchSuggestions();
    } else {
      runOfflineSearch(searchInput.value);
    }
  }

  searchInput?.addEventListener('focus', () => {
    openSearchSuggestions();
  });

  searchInput?.addEventListener('click', () => {
    if (!searchResultsEl?.classList.contains('open')) {
      openSearchSuggestions();
    }
  });

  // Dismiss search menu immediately whenever focus leaves the search bar
  searchWrap?.addEventListener('focusout', (e) => {
    if (!e.relatedTarget || !searchWrap.contains(e.relatedTarget)) {
      closeSearchMenu();
    }
  });

  // Instant 0ms offline JSON autocomplete on every keystroke!
  searchInput?.addEventListener('input', () => {
    syncSearchClearButton();
    runOfflineSearch(searchInput.value);
  });

  searchInput?.addEventListener('keydown', (e) => {
    const isOpen = Boolean(searchResultsEl?.classList.contains('open'));
    const items = searchResultsEl?._items || [];

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        openSearchSuggestions();
        if (searchResultsEl?._items?.length) {
          setActiveSearchIndex(0);
        }
        return;
      }
      if (items.length) {
        setActiveSearchIndex((activeSearchIdx + 1) % items.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        openSearchSuggestions();
        if (searchResultsEl?._items?.length) {
          setActiveSearchIndex(searchResultsEl._items.length - 1);
        }
        return;
      }
      if (items.length) {
        const nextIdx = activeSearchIdx <= 0 ? items.length - 1 : activeSearchIdx - 1;
        setActiveSearchIndex(nextIdx);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (isOpen) {
        closeSearchMenu();
      } else {
        searchInput.blur();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (isOpen && items.length) {
        const chosen = items[activeSearchIdx >= 0 ? activeSearchIdx : 0];
        selectSearchItem(chosen);
      } else {
        runOfflineSearch(searchInput.value);
        if (searchResultsEl?._items?.length) {
          selectSearchItem(searchResultsEl._items[0]);
        }
      }
    }
  });

  function flyToIss() {
    const iss =
      feeds.satellites.find((s) => s.name?.toUpperCase().includes('ISS')) || feeds.satellites[0];
    if (iss) {
      sync.broadcastFlyTo({
        center: [iss.lng, iss.lat],
        zoom: 3.8,
        pitch: 42,
        bearing: 0,
        projection: 'globe',
      });
    }
  }

  // ---------- 3. KML Upload & Drag-and-Drop ----------
  fileInput?.addEventListener('change', () => {
    if (fileInput.files?.length) {
      onImportFiles?.(Array.from(fileInput.files));
      fileInput.value = '';
    }
  });

  document.getElementById('kml-dropzone')?.addEventListener('click', () => fileInput?.click());
  document.getElementById('fab-import-kml')?.addEventListener('click', () => fileInput?.click());

  const dropOverlay = document.getElementById('drop-overlay');
  let dragDepth = 0;
  window.addEventListener('dragenter', (e) => {
    if (isEmbedded) return;
    e.preventDefault();
    dragDepth++;
    dropOverlay?.classList.add('active');
  });
  window.addEventListener('dragover', (e) => {
    if (isEmbedded) return;
    e.preventDefault();
  });
  window.addEventListener('dragleave', () => {
    if (isEmbedded) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) dropOverlay?.classList.remove('active');
  });
  window.addEventListener('drop', (e) => {
    if (isEmbedded) return;
    e.preventDefault();
    dragDepth = 0;
    dropOverlay?.classList.remove('active');
    const files = Array.from(e.dataTransfer?.files || []);
    if (files.length) {
      onImportFiles?.(files);
      switchSheetTab('kml');
    }
  });

  // Sample KML quick buttons inside drawer (delegated; contents update per planet)
  sampleKmlRowEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-sample]');
    if (btn) onLoadSampleKml?.(btn.dataset.sample);
  });

  // ---------- 4. Layers, Themes, Presets & Rig Controls ----------
  function renderLayersPanel(planetId = sync.state.planet || 'earth') {
    const pMeta = PLANETS[planetId] || PLANETS.earth;
    if (tabLayersLabel) tabLayersLabel.textContent = pMeta.tab2Label;
    if (layersSectionTitle) layersSectionTitle.textContent = pMeta.layersTitle;
    if (layersSectionBadge) layersSectionBadge.textContent = pMeta.layersBadge;

    if (planetId === 'earth') {
      layerListEl.innerHTML = LAYER_META.map(
        (l) => `
          <button type="button" class="layer-row ${sync.state.layers[l.key] ? 'active' : ''}" data-layer="${l.key}" aria-pressed="${sync.state.layers[l.key] ? 'true' : 'false'}">
            <span class="layer-meta">
              <span class="layer-icon-badge" style="--badge-color:${l.color}" aria-hidden="true">
                <span class="ms ms-sm layer-glyph">${l.icon}</span>
                <span class="layer-check"><span class="ms ms-sm">check</span></span>
              </span>
              <span style="min-width:0; display:flex; flex-direction:column;">
                <span class="layer-name">${l.name}</span>
                <span class="layer-sub">${l.sub}</span>
              </span>
            </span>
            <span class="layer-right">
              ${
                l.hasFeed
                  ? `<span class="layer-count" id="cnt-${l.key}">—</span><span class="feed-pill loading" id="st-${l.key}">...</span>`
                  : `<span class="feed-pill loading" id="st-${l.key}">OFF</span>`
              }
            </span>
          </button>`
      ).join('');
      return;
    }

    const counts = getPlanetaryLandmarkCounts(planetId);
    const items = PLANETARY_LAYERS_META[planetId] || [];
    const elevTheme = pMeta.elevationTheme;

    layerListEl.innerHTML =
      items
        .map((l) => {
          const isOn = l.isElevationToggle
            ? sync.state.theme === elevTheme
            : sync.state.layers[l.key] !== false && !!sync.state.layers[l.key];
          const countHtml =
            l.countKey && counts[l.countKey] != null
              ? `<span class="layer-count">${counts[l.countKey]}</span>`
              : '';
          const pillText = isOn ? 'ON' : 'OFF';
          const pillCls = isOn ? 'live' : 'loading';
          return `
            <button type="button" class="layer-row ${isOn ? 'active' : ''}" ${
            l.isElevationToggle ? 'data-elevation-toggle="true"' : `data-layer="${l.key}"`
          } aria-pressed="${isOn ? 'true' : 'false'}">
              <span class="layer-meta">
                <span class="layer-icon-badge" style="--badge-color:${l.color}" aria-hidden="true">
                  <span class="ms ms-sm layer-glyph">${l.icon}</span>
                  <span class="layer-check"><span class="ms ms-sm">check</span></span>
                </span>
                <span style="min-width:0; display:flex; flex-direction:column;">
                  <span class="layer-name">${l.name}</span>
                  <span class="layer-sub">${l.sub}</span>
                </span>
              </span>
              <span class="layer-right">
                ${countHtml}
                <span class="feed-pill ${pillCls}" id="st-${l.key}">${pillText}</span>
              </span>
            </button>`;
        })
        .join('') +
      `<div class="planet-feeds-note">
        <div><strong>Earth Live Telemetry</strong> (Satellites, Global Flights, Earthquakes &amp; Submarine Cables) is active when exploring Earth.</div>
        <button type="button" class="m3-pill-btn tonal" data-switch-planet="earth">
          <span class="ms ms-sm">public</span> Switch to Earth
        </button>
      </div>`;
  }

  function renderPlanetMenus(planetId = sync.state.planet || 'earth') {
    const pMeta = PLANETS[planetId] || PLANETS.earth;
    if (menusNav) menusNav.setAttribute('aria-label', `${pMeta.label} Menu Bar`);

    // Update File menu sample KMLs for active planet
    const samples = getSampleKmlsForPlanet(planetId);
    samples.slice(0, 2).forEach((s, idx) => {
      const btn = document.getElementById(`menu-sample-${idx}`);
      if (!btn) return;
      btn.dataset.value = s.id;
      btn.innerHTML = `<span class="ge-menu-item-left"><span class="ms">${s.icon || 'public'}</span>${escapeHtml(s.menuLabel)}</span>`;
    });

    // Update View menu planet checkmarks + Reset / Auto-Rotate labels
    document.querySelectorAll('#ge-menu-view [data-action="set-planet"]').forEach((btn) => {
      btn.classList.toggle('active-item', btn.dataset.value === planetId);
    });
    if (menuResetViewLabel) menuResetViewLabel.textContent = pMeta.resetLabel;
    if (menuResetViewIcon) menuResetViewIcon.textContent = pMeta.icon;
    if (menuAutoOrbitLabel) menuAutoOrbitLabel.textContent = `Toggle Auto-Rotate ${pMeta.label}`;

    // Rebuild Layers dropdown dynamically for Earth vs Moon vs Mars
    if (layersDropdownEl) {
      if (planetId === 'earth') {
        layersDropdownEl.innerHTML = `
          <button type="button" class="ge-menu-item" role="menuitem" tabindex="-1" data-action="open-tab" data-value="kml">
            <span class="ge-menu-item-left"><span class="ms">folder_special</span>Projects &amp; KML Sheet</span>
            <span class="ge-menu-kbd">K</span>
          </button>
          <div class="ge-menu-divider" role="separator"></div>
          <button type="button" class="ge-menu-item" role="menuitem" tabindex="-1" data-action="toggle-layer" data-value="satellites">
            <span class="ge-menu-item-left"><span class="ms">satellite_alt</span>Live Satellites (SGP4)</span>
          </button>
          <button type="button" class="ge-menu-item" role="menuitem" tabindex="-1" data-action="toggle-layer" data-value="flights">
            <span class="ge-menu-item-left"><span class="ms">flight</span>Global Flights (ADS-B)</span>
          </button>
          <button type="button" class="ge-menu-item" role="menuitem" tabindex="-1" data-action="toggle-layer" data-value="cables">
            <span class="ge-menu-item-left"><span class="ms">cable</span>Submarine Fiber Cables</span>
          </button>
          <button type="button" class="ge-menu-item" role="menuitem" tabindex="-1" data-action="toggle-layer" data-value="earthquakes">
            <span class="ge-menu-item-left"><span class="ms">earthquake</span>USGS Earthquakes</span>
          </button>
          <button type="button" class="ge-menu-item" role="menuitem" tabindex="-1" data-action="toggle-layer" data-value="terminator">
            <span class="ge-menu-item-left"><span class="ms">brightness_6</span>Day / Night Terminator</span>
          </button>
          <button type="button" class="ge-menu-item" role="menuitem" tabindex="-1" data-action="toggle-layer" data-value="buildings">
            <span class="ge-menu-item-left"><span class="ms">apartment</span>3D City Buildings</span>
          </button>`;
      } else {
        const pLayers = PLANETARY_LAYERS_META[planetId] || [];
        layersDropdownEl.innerHTML = `
          <button type="button" class="ge-menu-item" role="menuitem" tabindex="-1" data-action="open-tab" data-value="kml">
            <span class="ge-menu-item-left"><span class="ms">folder_special</span>Projects &amp; KML Sheet</span>
            <span class="ge-menu-kbd">K</span>
          </button>
          <div class="ge-menu-divider" role="separator"></div>
          ${pLayers
            .map(
              (l) => `
            <button type="button" class="ge-menu-item" role="menuitem" tabindex="-1" data-action="${
              l.isElevationToggle ? 'toggle-elevation-theme' : 'toggle-layer'
            }" data-value="${l.key}">
              <span class="ge-menu-item-left"><span class="ms">${l.icon}</span>${escapeHtml(l.name)}</span>
            </button>`
            )
            .join('')}`;
      }
    }
  }

  layerListEl.addEventListener('click', (e) => {
    const switchBtn = e.target.closest('[data-switch-planet]');
    if (switchBtn) {
      switchPlanet(switchBtn.dataset.switchPlanet);
      return;
    }
    const elevRow = e.target.closest('[data-elevation-toggle]');
    if (elevRow) {
      handleMenuAction('toggle-elevation-theme');
      return;
    }
    const row = e.target.closest('.layer-row');
    if (!row || !row.dataset.layer) return;
    const key = row.dataset.layer;
    sync.updateState({ layers: { [key]: !sync.state.layers[key] } });
  });

  function renderPlanetPanels(planetId = sync.state.planet || 'earth') {
    const isPlanetSwitch = renderedPlanetId !== null && renderedPlanetId !== planetId;
    renderedPlanetId = planetId;
    const pMeta = PLANETS[planetId] || PLANETS.earth;
    const planetThemes = getThemesForPlanet(planetId);
    const planetPresets = getActivePresets(planetId);

    document.title = `LG Web — Liquid Galaxy 3D ${pMeta.label}`;
    if (planetActiveLabel) planetActiveLabel.textContent = pMeta.label;
    if (themesSectionTitle) themesSectionTitle.textContent = pMeta.stylesTitle;
    if (destSectionTitle) destSectionTitle.textContent = pMeta.destTitle;
    if (orbitToggleTitle) orbitToggleTitle.textContent = `Auto-Rotate ${pMeta.label}`;
    if (orbitToggleSub) orbitToggleSub.textContent = `Slowly rotate ${pMeta.articleName} across all screens`;
    if (fabResetOrbitBtn) fabResetOrbitBtn.title = `${pMeta.resetLabel} (R)`;
    if (fabResetIcon) fabResetIcon.textContent = pMeta.icon;
    if (themeCountBadge) {
      themeCountBadge.textContent = `${planetThemes.length} ${planetThemes.length === 1 ? 'Style' : 'Styles'}`;
    }
    if (searchInput) {
      searchInput.placeholder = pMeta.searchPlaceholder;
      searchInput.setAttribute('aria-label', `${pMeta.searchPlaceholder}, landmarks, or coordinates`);
      if (isPlanetSwitch) {
        searchInput.value = '';
        syncSearchClearButton();
        closeSearchMenu();
      }
    }

    // Update KML drawer quick sample buttons for the active planet
    if (sampleKmlRowEl) {
      sampleKmlRowEl.innerHTML = getSampleKmlsForPlanet(planetId)
        .map(
          (s) => `
            <button class="m3-chip-btn" data-sample="${s.id}">
              <span class="ms ms-sm">${s.icon || 'public'}</span>
              <span>${escapeHtml(s.shortLabel)}</span>
            </button>`
        )
        .join('');
    }

    renderPlanetMenus(planetId);
    renderLayersPanel(planetId);

    themeGridEl.innerHTML = planetThemes
      .map(
        (t) => `
      <button type="button" class="theme-card ${sync.state.theme === t.id ? 'active' : ''}" data-theme="${t.id}">
        <span class="theme-swatch" style="background:${t.swatch}" aria-hidden="true">
          <span class="theme-check"><span class="ms ms-sm">check</span></span>
        </span>
        <span class="theme-card-body">
          <span class="theme-card-title">${t.label}</span>
          <span class="theme-card-sub">${t.desc}</span>
        </span>
      </button>`
      )
      .join('');

    presetGridEl.innerHTML = planetPresets
      .map(
        (p) => `
      <button type="button" class="preset-btn" data-preset="${p.id}">
        <span class="preset-icon"><span class="ms ms-sm">${p.icon || 'travel_explore'}</span></span>
        <span class="preset-text">
          <strong>${p.label}</strong>
          <small>${p.sub}</small>
        </span>
      </button>`
      )
      .join('');
  }

  renderPlanetPanels(sync.state.planet || 'earth');

  planetSegEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-planet]');
    if (!btn) return;
    switchPlanet(btn.dataset.planet);
  });

  themeGridEl.addEventListener('click', (e) => {
    const card = e.target.closest('.theme-card');
    if (!card) return;
    const themeId = card.dataset.theme;
    const body = getPlanetForTheme(themeId);
    lastThemeByPlanet[body] = themeId;
    sync.updateState({ planet: body, theme: themeId });
  });

  presetGridEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.preset-btn');
    if (!btn) return;
    const preset = getActivePresets().find((p) => p.id === btn.dataset.preset);
    if (!preset) return;
    if (preset.dynamic === 'iss') flyToIss();
    else sync.broadcastFlyTo(preset);
  });

  modeSegEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (btn) sync.updateState({ rig: { mode: btn.dataset.mode } });
  });

  function applyLocalScreenIndex(idx) {
    const clamped = Math.max(-99, Math.min(99, idx));
    sync.setScreenIndex(clamped);
    camera.setScreenIndex(clamped);
    const url = new URL(window.location.href);
    url.searchParams.set('screen', String(clamped));
    window.history.replaceState({}, '', url);
    refreshUi();
  }

  document.getElementById('btn-screen-dec')?.addEventListener('click', () => {
    applyLocalScreenIndex(sync.screenIndex - 1);
  });
  document.getElementById('btn-screen-inc')?.addEventListener('click', () => {
    applyLocalScreenIndex(sync.screenIndex + 1);
  });
  document.getElementById('btn-screen-zero')?.addEventListener('click', () => {
    applyLocalScreenIndex(0);
  });

  projSegEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    sync.broadcastCamera({ projection: btn.dataset.proj }, true);
    camera.applyMasterCamera(sync.state.camera);
    refreshUi();
  });

  function updateM3SliderVisual(inputEl) {
    if (!inputEl) return;
    const wrapper = inputEl.closest('.m3-slider');
    if (!wrapper) return;
    const min = Number(inputEl.min ?? 0);
    const max = Number(inputEl.max ?? 100);
    const val = Number(inputEl.value ?? min);
    const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    wrapper.style.setProperty('--val', `${Math.max(0, Math.min(100, pct)).toFixed(2)}%`);
    wrapper.classList.toggle('at-min', pct <= 0.5);
    wrapper.classList.toggle('at-max', pct >= 99.5);
  }

  bezelSlider.addEventListener('input', () => {
    const v = Number(bezelSlider.value);
    bezelVal.textContent = `${v}px`;
    updateM3SliderVisual(bezelSlider);
    sync.updateState({ rig: { bezelPx: v } });
  });

  yawSlider.addEventListener('input', () => {
    const v = Number(yawSlider.value);
    yawVal.textContent = `${v}°`;
    updateM3SliderVisual(yawSlider);
    sync.updateState({ rig: { rigAngleDeg: v, autoFov: false } });
  });

  autoFovToggle.addEventListener('change', () => {
    sync.updateState({ rig: { autoFov: autoFovToggle.checked } });
  });

  glowSlider.addEventListener('input', () => {
    const v = Number(glowSlider.value);
    glowVal.textContent = `${Math.round(v * 100)}%`;
    updateM3SliderVisual(glowSlider);
    sync.updateState({ fx: { glow: v } });
  });

  scanlinesToggle.addEventListener('change', () => {
    sync.updateState({ fx: { scanlines: scanlinesToggle.checked } });
  });

  orbitToggle.addEventListener('change', () => {
    sync.updateState({ fx: { autoOrbit: orbitToggle.checked } });
  });

  if (sync.wsUrl) wsInput.value = sync.wsUrl;
  wsConnectBtn.addEventListener('click', () => {
    if (sync.wsUrl && sync.transportStatus.websocket === 'connected') {
      sync.disconnectWebSocket();
      return;
    }
    const val = wsInput.value.trim();
    if (val) sync.connectWebSocket(val);
  });

  document.getElementById('btn-add-screen')?.addEventListener('click', () => onAddScreenTab?.());
  document.getElementById('btn-sheet-add-screen')?.addEventListener('click', () => onAddScreenTab?.());
  apiPillBtn?.addEventListener('click', () => apiDialog.open());

  // ---------- 5. Bottom-Right Google Earth FAB Navigation ----------
  document.getElementById('fab-zoom-in')?.addEventListener('click', () => {
    const cur = camera.localToMaster();
    sync.broadcastFlyTo({ ...cur, zoom: Math.min(18, cur.zoom + 1.2), duration: 420 });
  });

  document.getElementById('fab-zoom-out')?.addEventListener('click', () => {
    const cur = camera.localToMaster();
    sync.broadcastFlyTo({ ...cur, zoom: Math.max(1.2, cur.zoom - 1.2), duration: 420 });
  });

  btn3DTilt?.addEventListener('click', () => {
    const cur = camera.localToMaster();
    const nextPitch = cur.pitch > 15 ? 0 : 58;
    sync.broadcastFlyTo({ ...cur, pitch: nextPitch, duration: 650 });
  });

  document.getElementById('fab-compass')?.addEventListener('click', () => {
    const cur = camera.localToMaster();
    sync.broadcastFlyTo({ ...cur, bearing: 0, pitch: 20, duration: 650 });
  });

  document.getElementById('fab-reset-orbit')?.addEventListener('click', () => {
    sync.broadcastFlyTo(getActivePresets()[0]);
  });

  // ---------- 5b. Google Earth–Style Zoom-Aware Draggable Pegman (Tokenless 360° Street View) ----------
  function refreshPegmanVisibility(zoom = lastKnownZoom) {
    lastKnownZoom = zoom;
    if (!pegmanBtn) return;
    const isEarth = (sync.state.planet || 'earth') === 'earth';
    if (!isEarth && streetCoverageActive) {
      streetCoverageActive = false;
      onToggleStreetCoverage?.(false);
    }
    const shouldShow = isEarth && (zoom >= 10.5 || streetCoverageActive || isPegmanDragging);
    pegmanBtn.classList.toggle('pegman-visible', shouldShow);
    pegmanBtn.classList.toggle('coverage-on', streetCoverageActive);
  }

  function setStreetCoverageVisual(on) {
    streetCoverageActive = Boolean(on);
    refreshPegmanVisibility(lastKnownZoom);
  }

  if (pegmanBtn && !isEmbedded) {
    let startX = 0;
    let startY = 0;
    let moved = false;
    let ptrId = null;

    pegmanBtn.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      ptrId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      moved = false;
      try {
        pegmanBtn.setPointerCapture(ptrId);
      } catch {
        // Ignore capture issues
      }
    });

    pegmanBtn.addEventListener('pointermove', (e) => {
      if (ptrId === null || e.pointerId !== ptrId) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      if (!moved && Math.hypot(dx, dy) > 6) {
        moved = true;
        isPegmanDragging = true;
        pegmanBtn.classList.add('dragging');
        pegmanGhost?.classList.add('active');
        pegmanBanner?.classList.add('active');
        if (!streetCoverageActive) {
          streetCoverageActive = true;
          onToggleStreetCoverage?.(true);
        }
        refreshPegmanVisibility(lastKnownZoom);
      }

      if (moved && pegmanGhost) {
        // Center the drop ring directly on (e.clientX, e.clientY) for 1:1 drop accuracy
        pegmanGhost.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -88%)`;
        const onRoad = Boolean(onPegmanMove?.(e.clientX, e.clientY));
        pegmanGhost.classList.toggle('snapped', onRoad);
        if (pegmanBanner) {
          pegmanBanner.classList.toggle('snapped', onRoad);
          const span = pegmanBanner.querySelector('span:last-child');
          if (span) {
            span.textContent = onRoad
              ? 'Street View ready — release Pegman to drop here'
              : 'Move Pegman onto a glowing blue road';
          }
        }
      }
    });

    const finishPegmanPointer = (e, cancelled = false) => {
      if (ptrId === null || e.pointerId !== ptrId) return;
      try {
        pegmanBtn.releasePointerCapture(ptrId);
      } catch {
        // Ignore
      }
      ptrId = null;
      pegmanBtn.classList.remove('dragging');
      pegmanGhost?.classList.remove('active', 'snapped');
      pegmanBanner?.classList.remove('active', 'snapped');

      const wasDragged = moved;
      isPegmanDragging = false;
      moved = false;

      if (cancelled) {
        refreshPegmanVisibility(lastKnownZoom);
        return;
      }

      if (wasDragged) {
        onPegmanDrop?.(e.clientX, e.clientY);
      } else {
        streetCoverageActive = !streetCoverageActive;
        onToggleStreetCoverage?.(streetCoverageActive);
        if (streetCoverageActive) {
          onToast?.('Blue roads show free Panoramax Street View — drag Pegman or click any blue road', 'info');
        }
      }
      refreshPegmanVisibility(lastKnownZoom);
    };

    pegmanBtn.addEventListener('pointerup', (e) => finishPegmanPointer(e, false));
    pegmanBtn.addEventListener('pointercancel', (e) => finishPegmanPointer(e, true));
  }

  cornerPill.addEventListener('click', () => {
    if (!isEmbedded) root.classList.toggle('hud-hidden');
  });

  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (menusNav?.contains(e.target)) return;
    if (e.key === 'h' || e.key === 'H') {
      if (!isEmbedded) root.classList.toggle('hud-hidden');
    } else if (e.key === 'r' || e.key === 'R') {
      sync.broadcastFlyTo(getActivePresets()[0]);
    } else if (e.key === 'k' || e.key === 'K') {
      switchSheetTab('kml');
    }
  });

  // ---------- 6. Render Synced KML Documents List ----------
  function refreshKmlList() {
    if (!kmlListEl) return;
    const docs = sync.state.kmlDocs || [];
    if (!docs.length) {
      kmlListEl.innerHTML = `<div style="font-size:12px; color:var(--m3-on-surface-variant); text-align:center; padding:8px 4px;">No KML overlays loaded yet. Drop a file or try a sample tour above.</div>`;
      return;
    }

    kmlListEl.innerHTML = docs
      .map(
        (doc) => `
        <div class="kml-doc-card" data-doc-id="${doc.id}">
          <div class="kml-doc-head">
            <div style="min-width:0;">
              <div class="kml-doc-name">${escapeHtml(doc.name)}</div>
              <div class="kml-doc-meta">${doc.geojson?.features?.length || 0} features · synced across tabs</div>
            </div>
            <div class="kml-doc-actions">
              <button class="icon-btn" data-kml-act="toggle" title="${doc.visible ? 'Hide' : 'Show'}">
                <span class="ms ms-sm">${doc.visible ? 'visibility' : 'visibility_off'}</span>
              </button>
              <button class="icon-btn" data-kml-act="fly" title="Fly to KML bounds">
                <span class="ms ms-sm">flight_takeoff</span>
              </button>
              <button class="icon-btn" data-kml-act="delete" title="Remove">
                <span class="ms ms-sm">delete</span>
              </button>
            </div>
          </div>
          ${
            doc.placemarks?.length
              ? `<div class="kml-pm-list">
                  ${doc.placemarks
                    .slice(0, 30)
                    .map(
                      (pm, i) => `
                    <button class="kml-pm-row" data-pm-idx="${i}">
                      <span class="kml-pm-dot" style="background:${pm.color || '#fbbc04'}"></span>
                      <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(pm.name)}</span>
                    </button>`
                    )
                    .join('')}
                </div>`
              : ''
          }
        </div>`
      )
      .join('');
  }

  kmlListEl?.addEventListener('click', (e) => {
    const card = e.target.closest('.kml-doc-card');
    if (!card) return;
    const docId = card.dataset.docId;
    const docs = sync.state.kmlDocs || [];
    const doc = docs.find((d) => d.id === docId);
    if (!doc) return;

    const actBtn = e.target.closest('[data-kml-act]');
    if (actBtn) {
      const act = actBtn.dataset.kmlAct;
      if (act === 'toggle') {
        const next = docs.map((d) => (d.id === docId ? { ...d, visible: !d.visible } : d));
        sync.updateState({ kmlDocs: next });
      } else if (act === 'fly' && doc.lookAt) {
        sync.broadcastFlyTo(doc.lookAt);
      } else if (act === 'delete') {
        sync.updateState({ kmlDocs: docs.filter((d) => d.id !== docId) });
      }
      return;
    }

    const pmRow = e.target.closest('[data-pm-idx]');
    if (pmRow) {
      const pm = doc.placemarks?.[Number(pmRow.dataset.pmIdx)];
      if (pm) onSelectKmlPlacemark?.(pm);
    }
  });

  function screenLabel(idx) {
    if (idx === 0) return 'CENTER · 0';
    return idx < 0 ? `LEFT · ${idx}` : `RIGHT · +${idx}`;
  }

  function refreshUi() {
    const st = sync.state;
    const badgeText = screenLabel(sync.screenIndex);
    const badgeEl = document.getElementById('header-screen-badge');
    if (badgeEl) badgeEl.textContent = badgeText;
    cornerPill.innerHTML = `<span class="m3-status-dot ok"></span><span class="corner-pill-label">${badgeText}</span><span class="corner-pill-mode">${st.rig.mode.toUpperCase()}</span>`;

    const activePlanet = st.planet || getPlanetForTheme(st.theme) || 'earth';
    lastThemeByPlanet[activePlanet] = st.theme;
    if (renderedPlanetId !== activePlanet) {
      renderPlanetPanels(activePlanet);
    }
    planetSegEl?.querySelectorAll('[data-planet]').forEach((b) => {
      b.classList.toggle('active', b.dataset.planet === activePlanet);
    });

    const pMeta = PLANETS[activePlanet] || PLANETS.earth;
    layerListEl.querySelectorAll('.layer-row').forEach((row) => {
      if (row.dataset.elevationToggle) {
        const on = st.theme === pMeta.elevationTheme;
        row.classList.toggle('active', on);
        row.setAttribute('aria-pressed', on ? 'true' : 'false');
        const stBadge = row.querySelector('#st-__elevation');
        if (stBadge) {
          stBadge.textContent = on ? 'ON' : 'OFF';
          stBadge.className = `feed-pill ${on ? 'live' : 'loading'}`;
        }
        return;
      }
      const k = row.dataset.layer;
      if (!k) return;
      const on = !!st.layers[k];
      row.classList.toggle('active', on);
      row.setAttribute('aria-pressed', on ? 'true' : 'false');
      const stBadge = row.querySelector(`#st-${k}`);
      const isEarthFeed = activePlanet === 'earth' && LAYER_META.find((m) => m.key === k)?.hasFeed;
      if (!isEarthFeed && stBadge) {
        stBadge.textContent = on ? 'ON' : 'OFF';
        stBadge.className = `feed-pill ${on ? 'live' : 'loading'}`;
      }
    });

    themeGridEl.querySelectorAll('.theme-card').forEach((c) => {
      c.classList.toggle('active', c.dataset.theme === st.theme);
    });
    modeSegEl.querySelectorAll('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === st.rig.mode);
    });
    if (screenSlotReadout) {
      const idx = sync.screenIndex;
      screenSlotReadout.textContent =
        idx === 0 ? 'Screen 0 (Center)' : idx < 0 ? `Screen ${idx} (Left)` : `Screen +${idx} (Right)`;
    }
    projSegEl.querySelectorAll('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.proj === (st.camera.projection || 'globe'));
    });

    bezelSlider.value = String(st.rig.bezelPx);
    bezelVal.textContent = `${st.rig.bezelPx}px`;
    updateM3SliderVisual(bezelSlider);
    yawSlider.value = String(st.rig.rigAngleDeg);
    yawVal.textContent = `${st.rig.rigAngleDeg}°`;
    updateM3SliderVisual(yawSlider);
    autoFovToggle.checked = !!st.rig.autoFov;
    glowSlider.value = String(st.fx.glow);
    glowVal.textContent = `${Math.round(st.fx.glow * 100)}%`;
    updateM3SliderVisual(glowSlider);
    scanlinesToggle.checked = !!st.fx.scanlines;
    orbitToggle.checked = !!st.fx.autoOrbit;

    document.getElementById('fx-scanlines')?.classList.toggle('active', !!st.fx.scanlines);
    const vig = document.getElementById('fx-vignette');
    if (vig) vig.style.opacity = st.fx.vignette ? '1' : '0';

    refreshKmlList();
    refreshFeeds();
    refreshCoords(st.camera);
  }

  function refreshFeeds() {
    const st = sync.state;
    const planet = st.planet || 'earth';
    const pMeta = PLANETS[planet] || PLANETS.earth;

    if (planet === 'earth') {
      const mapCounts = {
        earthquakes: feeds.earthquakes.length,
        satellites: feeds.satellites.length,
        flights: feeds.flights.length,
        cables: feeds.cables.length,
      };
      for (const [k, count] of Object.entries(mapCounts)) {
        const cntEl = document.getElementById(`cnt-${k}`);
        const stEl = document.getElementById(`st-${k}`);
        if (cntEl) cntEl.textContent = count.toLocaleString();
        if (stEl) {
          const s = feeds.status[k] || 'loading';
          stEl.textContent = s.toUpperCase();
          stEl.className = `feed-pill ${s}`;
        }
      }
    }

    const tickerEl = document.getElementById('ticker-feed');
    if (tickerEl) {
      const topQuake = feeds.earthquakes[0];
      const iss = feeds.satellites.find((s) => s.name?.toUpperCase().includes('ISS'));
      const parts = [];
      if (planet === 'earth') {
        if (st.layers.satellites && iss) parts.push(`ISS ${iss.lat.toFixed(1)}°, ${iss.lng.toFixed(1)}° (${iss.altKm} km)`);
        if (st.layers.earthquakes && topQuake) parts.push(`USGS M${topQuake.mag} ${topQuake.place}`);
      } else {
        const counts = getPlanetaryLandmarkCounts(planet);
        const visibleCount =
          (st.layers.planetaryMissions !== false ? counts.missions : 0) +
          (st.layers.planetaryGeology !== false ? counts.geology : 0);
        const activeTheme = THEMES[st.theme]?.label || pMeta.label;
        parts.push(`${pMeta.label} · ${activeTheme}`);
        if (visibleCount > 0) parts.push(`${visibleCount} Landmarks`);
        if (st.layers.planetaryGrid) parts.push('30° Grid');
        parts.push(pMeta.telemetrySource);
      }
      const kmlCount = st.kmlDocs?.length || 0;
      if (kmlCount) parts.push(`${kmlCount} KML layer${kmlCount > 1 ? 's' : ''} active`);
      if (!parts.length) {
        const activeTheme = THEMES[st.theme]?.label || 'Blue Marble';
        parts.push(activeTheme);
        if (st.fx.autoOrbit) parts.push('Auto-Rotate Active');
        parts.push(pMeta.telemetrySource);
      }
      tickerFeedMarquee.setText(parts.join('  ·  '));
    }
  }

  function refreshPeers(peers) {
    const chipsEl = document.getElementById('peer-chips');
    const countEl = document.getElementById('peer-count');
    const n = peers.length;
    if (countEl) countEl.textContent = `${n} ${n === 1 ? 'SCREEN' : 'SCREENS'}`;
    if (rigScaleBadge) {
      const modeHint = n > 5 ? 'Tiled Wall' : n > 1 ? 'Auto-Scaled' : 'Solo';
      rigScaleBadge.textContent = `${n} Active · ${modeHint}`;
    }
    if (!chipsEl) return;
    // Cap inline chips cleanly for large 7–27 screen clusters with an overflow badge
    const visible = peers.slice(0, 5);
    const extra = peers.length - visible.length;
    chipsEl.innerHTML =
      visible
        .map((p) => {
          const lbl = p.screenIndex > 0 ? `+${p.screenIndex}` : String(p.screenIndex);
          const cls = p.tabId === sync.tabId ? 'peer-chip self' : 'peer-chip';
          return `<span class="${cls}" title="${p.role}">${lbl}</span>`;
        })
        .join('') +
      (extra > 0 ? `<span class="peer-chip">+${extra}</span>` : '');
  }

  function refreshTransportStatus(st) {
    if (!wsStatusEl) return;
    const ws = st.websocket;
    wsStatusEl.textContent = ws === 'connected' ? 'WS LIVE' : ws === 'connecting' ? 'WS ...' : 'BC ONLY';
    wsStatusEl.className = `feed-pill ${ws === 'connected' ? 'live' : 'sim'}`;
    if (wsConnectBtn) wsConnectBtn.textContent = ws === 'connected' ? 'Disconnect' : 'Bridge WS';
  }

  function refreshCoords(cam) {
    const el = document.getElementById('ticker-coords');
    if (!el || !cam?.center) return;
    const [lng, lat] = cam.center;
    const planetId = sync.state.planet || 'earth';
    const pMeta = PLANETS[planetId] || PLANETS.earth;
    const radiusScale = (pMeta.radiusKm || PLANETS.earth.radiusKm) / PLANETS.earth.radiusKm;
    const scaledKm = (mapLibreZoomToRange(cam.zoom, lat) / 1000) * radiusScale;
    const altKm = scaledKm.toFixed(cam.zoom > 10 || scaledKm < 20 ? 1 : 0);
    const bodyPrefix = planetId === 'earth' ? '' : `<strong>${pMeta.label}</strong> · `;
    tickerCoordsMarquee.setHtml(
      `${bodyPrefix}<strong>${lat.toFixed(3)}°</strong>, <strong>${lng.toFixed(3)}°</strong> · Camera <strong>${Number(altKm).toLocaleString()} km</strong>`
    );

    if (compassIcon) {
      compassIcon.style.transform = `rotate(${-(cam.bearing || 0)}deg)`;
    }
    if (btn3DTilt) {
      btn3DTilt.textContent = (cam.pitch || 0) > 15 ? '2D' : '3D';
      btn3DTilt.classList.toggle('active', (cam.pitch || 0) > 15);
    }
    refreshPegmanVisibility(cam.zoom);
  }

  refreshUi();
  refreshPeers(sync.getPeers());
  refreshTransportStatus(sync.transportStatus);

  return {
    refreshUi,
    refreshFeeds,
    refreshPeers,
    refreshTransportStatus,
    refreshCoords,
    switchSheetTab,
    setStreetCoverageVisual,
  };
}

function escapeHtml(str) {
  return String(str || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
