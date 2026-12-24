import { parseKmlString, extractKmzArchive, rangeToMapLibreZoom } from '../kml/kmlParser.js';
import { PLANETS } from '../map/planetaryData.js';
import { renderInspector } from '../ui/inspector.js';

/**
 * Browser-side Liquid Galaxy Virtual Rig Receiver.
 *
 * Translates incoming `LG_COMMAND` envelopes (from `server/lgweb-server.mjs` HTTP/WS
 * endpoints or local API simulator) directly into 3D globe actions across all synced
 * Chrome screens:
 *  - FLY_TO             -> synchronized smooth FlyTo across all screens
 *  - SEND_KML           -> parses KML XML & syncs features across all screens
 *  - BUILD_ORBIT / START_ORBIT / STOP_ORBIT -> smooth 360° orbital camera spin
 *  - SHOW_LOGO          -> renders KML <ScreenOverlay> logo on Leftmost Screen (-1)
 *  - SHOW_BALLOON       -> renders HTML KML Balloon on Rightmost Screen (+1)
 *  - CLEAN_VISUALIZATION / CLEAN_BALLOON / CLEAN_LOGOS / RELAUNCH
 */

function sanitizeBalloonHtml(html = '') {
  return String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/on\w+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/javascript:/gi, '');
}

export function extractLogoFromKml(payload = {}) {
  if (payload.imageUrl) {
    return {
      title: payload.title || 'LG Earth Rig',
      imageUrl: payload.imageUrl,
    };
  }
  const kml = payload.kml || '';
  const hrefMatch = kml.match(/<href[^>]*>\s*([^<\s]+)\s*<\/href>/i);
  const nameMatch = kml.match(/<name[^>]*>([^<]+)<\/name>/i);
  return {
    title: payload.title || (nameMatch ? nameMatch[1].trim() : 'Liquid Galaxy Web'),
    imageUrl: hrefMatch ? hrefMatch[1].trim() : '',
  };
}

export function extractBalloonFromKml(payload = {}) {
  if (payload.html || payload.title) {
    return {
      title: payload.title || 'LG Earth Balloon',
      html: sanitizeBalloonHtml(payload.html || ''),
    };
  }
  const kml = payload.kml || '';
  const nameMatch = kml.match(/<Placemark[\s\S]*?<name[^>]*>([^<]+)<\/name>/i) || kml.match(/<name[^>]*>([^<]+)<\/name>/i);
  const cdataMatch = kml.match(/<description[^>]*>\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*<\/description>/i);
  const plainDesc = kml.match(/<description[^>]*>([\s\S]*?)<\/description>/i);
  const rawHtml = cdataMatch ? cdataMatch[1] : plainDesc ? plainDesc[1] : '';

  return {
    title: nameMatch ? nameMatch[1].trim() : 'LG Earth Telemetry Balloon',
    html: sanitizeBalloonHtml(rawHtml || 'Received KML balloon payload on rightmost screen.'),
  };
}

export class LgRigReceiver {
  constructor({ sync, camera, onToast, onCommandLog, onOrbitFeature, getKmlPlayer }) {
    this.sync = sync;
    this.camera = camera;
    this.onToast = onToast;
    this.onCommandLog = onCommandLog;
    this.onOrbitFeature = onOrbitFeature;
    this.getKmlPlayer = getKmlPlayer;
    this.logs = [];
    this._processedIds = new Set();
    this._orbitTarget = null;

    this.logoEl = document.getElementById('lg-logo-overlay');
    this.balloonEl = document.getElementById('lg-balloon-overlay');

    sync.on('lgLogs', (logs) => {
      this.logs = logs.slice(0, 30);
      this.onCommandLog?.(this.logs);
    });

    sync.on('lgCommand', (cmd) => this.handleCommand(cmd));
    sync.on('state', () => this.renderSlaveOverlays());
    sync.on('peers', () => this.renderSlaveOverlays());
  }

  /**
   * Determine if this browser tab is the authoritative commander for state mutations
   * (Master Screen 0 if present, otherwise lowest-index screen).
   */
  isAuthoritativeScreen() {
    const peers = this.sync.getPeers().filter((p) => p.role !== 'controller');
    if (!peers.length) return true;
    const masters = peers
      .filter((p) => p.screenIndex === 0)
      .sort((a, b) => a.tabId.localeCompare(b.tabId));
    if (masters.length) return masters[0].tabId === this.sync.tabId;
    const sorted = [...peers].sort((a, b) => a.tabId.localeCompare(b.tabId));
    return sorted[0].tabId === this.sync.tabId;
  }

  handleCommand(cmd) {
    if (!cmd) return;
    if (cmd.id && this._processedIds.has(cmd.id)) return;
    if (cmd.id) this._processedIds.add(cmd.id);

    this.logs.unshift({
      id: cmd.id || Date.now(),
      time: cmd.time || new Date().toISOString().slice(11, 19) + 'Z',
      route: cmd.route || '/api/lg-connection',
      action: cmd.action,
      summary: cmd.summary || cmd.action,
    });
    if (this.logs.length > 35) this.logs.length = 35;
    this.onCommandLog?.(this.logs);

    // Only one authoritative tab translates an incoming server command into synced state/flyTo
    // so 3 connected screens don't apply duplicate KML docs or fight over camera sync.
    if (!this.isAuthoritativeScreen()) return;

    const p = cmd.payload || {};

    switch (cmd.action) {
      case 'FLY_TO': {
        const lat = Number(p.latitude);
        const lng = Number(p.longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
        const zoom = rangeToMapLibreZoom(Number(p.elevation) || 150000, lat);
        const pitch = Math.max(0, Math.min(80, Number(p.tilt) || 50));
        const bearing = Number(p.bearing) || 0;
        this.sync.updateState({ rigOrbit: { active: false, target: null } });
        this.sync.broadcastFlyTo({
          center: [lng, lat],
          zoom,
          pitch,
          bearing,
          projection: 'globe',
          duration: 2000,
        });
        this.onToast?.(`API FlyTo → ${lat.toFixed(2)}°, ${lng.toFixed(2)}°`, 'ok');
        break;
      }

      case 'SEND_KML': {
        if (!p.kml && !p.kmzBase64) return;
        const ingestKml = async () => {
          try {
            let doc;
            if (p.kmzBase64) {
              const bin = atob(p.kmzBase64);
              const bytes = new Uint8Array(bin.length);
              for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
              const { kmlText, assets } = await extractKmzArchive(bytes.buffer);
              doc = parseKmlString(kmlText, p.filename || 'api-upload.kmz', {
                assets: { ...assets, ...(p.assets || {}) },
              });
            } else {
              doc = parseKmlString(p.kml, p.filename || 'api-upload.kml', {
                assets: p.assets || {},
              });
            }

            const kmlPlayer = this.getKmlPlayer?.();
            kmlPlayer?.stopTour(true);
            const nextDocs = p.replace
              ? [doc]
              : [...(this.sync.state.kmlDocs || []).filter((d) => d.fileName !== doc.fileName), doc];
            this.sync.updateState({
              kmlDocs: nextDocs,
              kmlOverrides: null,
              selectedFeature: null,
            });

            // Auto-trigger <gx:Tour> playlists cleanly when pushed from any LG Controller!
            const shouldAutoTour = Boolean(doc.tours?.length) && p.autoPlayTour !== false;
            if (shouldAutoTour && kmlPlayer) {
              kmlPlayer.startTour(doc.id, doc.tours[0].id);
            } else if (doc.lookAt) {
              this.sync.broadcastFlyTo(doc.lookAt);
            }

            const bits = [];
            if (doc.geojson?.features?.length) bits.push(`${doc.geojson.features.length} features`);
            if (doc.models?.length) bits.push(`${doc.models.length} 3D model${doc.models.length > 1 ? 's' : ''}`);
            if (doc.tracks?.length) bits.push(`${doc.tracks.length} track${doc.tracks.length > 1 ? 's' : ''}`);
            if (doc.tours?.length) bits.push(`${doc.tours.length} tour${doc.tours.length > 1 ? 's' : ''}`);
            if (!shouldAutoTour) {
              this.onToast?.(`API KML rendered: "${doc.name}" (${bits.join(' · ') || 'ready'})`, 'ok');
            }
          } catch (err) {
            this.onToast?.(`Incoming KML parse error: ${err.message}`, 'err');
          }
        };
        ingestKml();
        break;
      }

      case 'TIMELINE_CONTROL': {
        const kmlPlayer = this.getKmlPlayer?.();
        const tl = this.sync.state.kmlTimeline;
        if (!tl?.active) {
          this.onToast?.('No active KML timeline loaded on rig', 'warn');
          return;
        }
        const act = String(p.action || 'toggle').toLowerCase();
        if (act === 'play') {
          if (!tl.playing) kmlPlayer?.toggleTimelinePlay();
          this.onToast?.('API Timeline → Playing', 'ok');
        } else if (act === 'pause') {
          if (tl.playing) kmlPlayer?.toggleTimelinePlay();
          this.onToast?.('API Timeline → Paused', 'info');
        } else if (act === 'toggle') {
          const nextPlaying = !tl.playing;
          kmlPlayer?.toggleTimelinePlay();
          this.onToast?.(`API Timeline → ${nextPlaying ? 'Playing' : 'Paused'}`, nextPlaying ? 'ok' : 'info');
        } else if (act === 'seek') {
          let targetMs = Number(p.currentMs);
          if (!Number.isFinite(targetMs) && Number.isFinite(Number(p.progress))) {
            const frac = Math.max(0, Math.min(1, Number(p.progress)));
            targetMs = tl.minMs + frac * (tl.maxMs - tl.minMs);
          }
          if (Number.isFinite(targetMs)) kmlPlayer?.seekTimeline(targetMs);
        } else if (act === 'speed' && Number.isFinite(Number(p.speed))) {
          kmlPlayer?.setTimelineSpeed(Number(p.speed));
          this.onToast?.(`API Timeline speed → ${Number(p.speed)}×`, 'ok');
        } else if (act === 'loop') {
          if (p.loop === undefined || Boolean(p.loop) !== Boolean(tl.loop)) {
            kmlPlayer?.toggleTimelineLoop();
          }
        }
        break;
      }

      case 'TOUR_CONTROL': {
        const kmlPlayer = this.getKmlPlayer?.();
        const tour = this.sync.state.kmlTour;
        const act = String(p.action || 'toggle').toLowerCase();
        if (act === 'stop') {
          kmlPlayer?.stopTour(false);
          return;
        }
        if (!tour?.active) {
          // If a loaded KML has a tour, start it on 'play'/'toggle'
          if (act === 'play' || act === 'toggle') {
            const docWithTour = (this.sync.state.kmlDocs || []).find((d) => d.visible && d.tours?.length);
            if (docWithTour && kmlPlayer) {
              kmlPlayer.startTour(docWithTour.id, docWithTour.tours[0].id);
            } else {
              this.onToast?.('No KML tour loaded on rig', 'warn');
            }
          }
          return;
        }
        if (act === 'play' && !tour.playing) kmlPlayer?.toggleTourPlay();
        else if (act === 'pause' && tour.playing) kmlPlayer?.toggleTourPlay();
        else if (act === 'toggle') kmlPlayer?.toggleTourPlay();
        else if (act === 'next') kmlPlayer?.stepTour(1);
        else if (act === 'prev') kmlPlayer?.stepTour(-1);
        break;
      }

      case 'BUILD_ORBIT': {
        const lat = Number(p.latitude);
        const lng = Number(p.longitude);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          this._orbitTarget = {
            center: [lng, lat],
            zoom: rangeToMapLibreZoom(Number(p.elevation) || 12000, lat),
            pitch: Math.max(25, Math.min(72, Number(p.tilt) || 60)),
            bearing: Number(p.bearing) || 0,
            projection: 'globe',
          };
          this.sync.broadcastFlyTo({ ...this._orbitTarget, duration: 1800 });
        }
        this.onToast?.('API Orbit target built', 'ok');
        break;
      }

      case 'START_ORBIT': {
        const target =
          this._orbitTarget ||
          (Number.isFinite(Number(p.latitude)) && Number.isFinite(Number(p.longitude))
            ? {
                center: [Number(p.longitude), Number(p.latitude)],
                zoom: rangeToMapLibreZoom(Number(p.elevation) || 12000, Number(p.latitude)),
                pitch: Math.max(25, Math.min(72, Number(p.tilt) || 60)),
              }
            : null);
        this.sync.updateState({ rigOrbit: { active: true, target } });
        this.onToast?.('API 360° Orbit active across all screens', 'ok');
        break;
      }

      case 'STOP_ORBIT': {
        this.sync.updateState({ rigOrbit: { active: false, target: null } });
        this.onToast?.('API Orbit stopped', 'ok');
        break;
      }

      case 'SHOW_LOGO': {
        const logo = extractLogoFromKml(p);
        this.sync.updateState({ rigLogo: logo });
        this.onToast?.('API Logo displayed on Left screen (-1)', 'ok');
        break;
      }

      case 'CLEAN_LOGOS': {
        this.sync.updateState({ rigLogo: null });
        this.onToast?.('API Left-screen Logo cleared', 'ok');
        break;
      }

      case 'SET_PLANET': {
        const pid = String(p.planet || 'earth').toLowerCase();
        const target = PLANETS[pid] || PLANETS.earth;
        this.sync.updateState({
          planet: target.id,
          theme: target.defaultTheme,
          selectedFeature: null,
          rigOrbit: { active: false, target: null, label: null, sourceId: null },
        });
        this.sync.broadcastFlyTo({ ...target.defaultCamera, duration: 950 });
        this.onToast?.(`API Planet → ${target.label}`, 'ok');
        break;
      }

      case 'SHOW_BALLOON': {
        const balloon = extractBalloonFromKml(p);
        this.sync.updateState({ rigBalloon: balloon, selectedFeature: null });
        this.onToast?.('API Balloon displayed on Right screen (+1)', 'ok');
        break;
      }

      case 'CLEAN_BALLOON': {
        this.sync.updateState({ rigBalloon: null });
        this.onToast?.('API Right-screen Balloon cleared', 'ok');
        break;
      }

      case 'CLEAN_VISUALIZATION': {
        this.sync.updateState({
          kmlDocs: [],
          selectedFeature: null,
          kmlTimeline: null,
          kmlTour: null,
          kmlOverrides: null,
        });
        this.onToast?.('API KML overlays cleared', 'ok');
        break;
      }

      case 'RELAUNCH': {
        const activePlanet = PLANETS[this.sync.state.planet || 'earth'] || PLANETS.earth;
        this.sync.updateState({
          kmlDocs: [],
          kmlTimeline: null,
          kmlTour: null,
          kmlOverrides: null,
          rigLogo: null,
          rigBalloon: null,
          rigOrbit: { active: false, target: null },
          selectedFeature: null,
        });
        this.sync.broadcastFlyTo({
          ...activePlanet.defaultCamera,
          duration: 1600,
        });
        this.onToast?.(`API Rig Relaunch — reset to ${activePlanet.resetLabel}`, 'ok');
        break;
      }
    }
  }

  /**
   * Renders authentic Liquid Galaxy slave overlays:
   * - Logo appears on leftmost connected screen (e.g. `-1`), or on `0` when running solo.
   * - Balloon appears on rightmost connected screen (e.g. `+1`), or on `0` when running solo.
   */
  renderSlaveOverlays() {
    const screens = this.sync.getPeers().filter((p) => p.role !== 'controller');
    const indices = screens.map((p) => p.screenIndex);
    const minIdx = indices.length ? Math.min(...indices) : this.sync.screenIndex;
    const maxIdx = indices.length ? Math.max(...indices) : this.sync.screenIndex;

    const isLeftMost = this.sync.screenIndex === minIdx;
    const isRightMost = this.sync.screenIndex === maxIdx;

    // 1. Leftmost Screen Logo Overlay
    if (this.logoEl) {
      const logo = this.sync.state.rigLogo;
      if (logo && isLeftMost) {
        this.logoEl.classList.add('visible');
        this.logoEl.innerHTML = `
          ${logo.imageUrl ? `<img src="${escapeAttr(logo.imageUrl)}" alt="${escapeAttr(logo.title)}" onerror="this.style.display='none'" />` : `<span class="ms" style="font-size:28px;color:var(--m3-primary)">public</span>`}
          <div>
            <div class="lg-logo-title">${escapeHtml(logo.title)}</div>
            <div class="lg-logo-sub">LG Earth · Left Screen (${this.sync.screenIndex})</div>
          </div>
        `;
      } else {
        this.logoEl.classList.remove('visible');
        this.logoEl.innerHTML = '';
      }
    }

    // 2. Rightmost Screen Auto Feature Card / HTML KML Balloon Overlay
    // Automatically appears on the rightmost connected screen (+1/+2/+3, or 0 when solo)
    // whenever any KML placemark, landmark, or telemetry feature is selected — or when an
    // external LG API SHOW_BALLOON payload arrives!
    if (this.balloonEl) {
      const feature = this.sync.state.selectedFeature;
      const balloon = this.sync.state.rigBalloon;
      const multiScreen = screens.length > 1;
      const screenTag = multiScreen
        ? `SCREEN ${this.sync.screenIndex > 0 ? '+' + this.sync.screenIndex : this.sync.screenIndex}`
        : '';

      if (feature && isRightMost) {
        renderInspector(this.balloonEl, feature, {
          activeOrbit: this.sync.state.rigOrbit,
          screenBadge: screenTag,
          onClose: () => this.sync.updateState({ selectedFeature: null }),
          onFlyTo: (target) => this.sync.broadcastFlyTo(target),
          onOrbit: (opts) => this.onOrbitFeature?.(opts),
        });
      } else if (balloon && isRightMost) {
        this.balloonEl.classList.remove('lg-balloon-feature');
        this.balloonEl.classList.add('visible');
        this.balloonEl.innerHTML = `
          <div class="lg-balloon-head">
            <span class="lg-balloon-badge">BALLOON · SCREEN ${this.sync.screenIndex > 0 ? '+' + this.sync.screenIndex : this.sync.screenIndex}</span>
            <button class="icon-btn" id="btn-dismiss-balloon" title="Clear Balloon">
              <span class="ms ms-sm">close</span>
            </button>
          </div>
          <div class="lg-balloon-title">${escapeHtml(balloon.title)}</div>
          <div class="lg-balloon-body">${balloon.html}</div>
        `;
        this.balloonEl
          .querySelector('#btn-dismiss-balloon')
          ?.addEventListener('click', () => this.sync.updateState({ rigBalloon: null }));
      } else {
        this.balloonEl.classList.remove('visible', 'lg-balloon-feature');
        this.balloonEl.innerHTML = '';
      }
    }
  }

  /**
   * Called in the 60 FPS animation frame on the authoritative screen to smoothly spin
   * 360° around the active target when `rigOrbit.active` is enabled (KML Orbit or API Orbit).
   */
  tickOrbit(dtSec = 0.016) {
    const orbit = this.sync.state.rigOrbit;
    if (!orbit?.active) return null;
    if (!this.isAuthoritativeScreen() || this.camera._activeFly) return null;

    const speedDegPerSec = Number(orbit.speedDegPerSec) || 14;
    const cur = this.camera.localToMaster();
    const nextBearing = ((cur.bearing + speedDegPerSec * dtSec + 180) % 360 + 360) % 360 - 180;
    const nextCam = { ...cur, bearing: nextBearing };
    this.camera.applyMasterCamera(nextCam);
    this.sync.broadcastCamera(nextCam);
    return nextCam;
  }
}

function escapeHtml(s) {
  return String(s || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function escapeAttr(s) {
  return escapeHtml(s).replaceAll('"', '&quot;');
}
