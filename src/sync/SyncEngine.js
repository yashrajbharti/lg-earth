import { BroadcastTransport } from './BroadcastTransport.js';
import { WebSocketTransport } from './WebSocketTransport.js';

export const DEFAULT_STATE = {
  camera: {
    center: [8, 28],
    zoom: 2.35,
    bearing: 0,
    pitch: 20,
    roll: 0,
    projection: 'globe',
  },
  rig: {
    mode: 'wall',       // 'single' | 'wall' | 'curved'
    totalScreens: 3,    // 3 or 5
    rigAngleDeg: 36,    // Horizontal yaw step per screen in Curved LG mode
    bezelPx: 0,         // Physical bezel compensation (px) in Flat Wall mode
    autoFov: true,      // Auto-match curved yaw step to viewport hFOV
  },
  planet: 'earth',      // 'earth' | 'moon' | 'mars'
  theme: 'blue-marble', // active theme for current planet
  layers: {
    earthquakes: false,
    satellites: false,
    flights: false,
    cables: false,
    terminator: false,
    buildings: false,
    planetaryMissions: true,
    planetaryGeology: true,
    planetaryGrid: false,
  },
  fx: {
    glow: 1.0,
    scanlines: false,
    vignette: false,
    autoOrbit: true,
  },
  kmlDocs: [],          // Synced KML/KMZ/GeoJSON overlays across all Chrome tabs
  kmlTimeline: null,    // Synced KML timeline state { active, playing, currentMs, minMs, maxMs, speed, loop }
  kmlTour: null,        // Synced <gx:Tour> playlist playback state { active, playing, docId, tourId, tourName, stepIndex, totalSteps, stepLabel }
  kmlOverrides: null,   // Synced <gx:AnimatedUpdate> runtime overrides { models: {}, hiddenPlacemarks: {} }
  rigLogo: null,        // Liquid Galaxy leftmost-screen (-1) ScreenOverlay logo
  rigBalloon: null,     // Liquid Galaxy rightmost-screen (+1) HTML KML balloon
  rigOrbit: null,       // Active 360° orbit state { active, target }
  streetView: null,     // Active tokenless Panoramax/KartaView 360° Street View state
  selectedFeature: null,
};

/**
 * Multi-tab / Multi-PC Sync Engine.
 * Supports BroadcastChannel out-of-the-box and optional WebSocket relay bridge.
 */
export class SyncEngine {
  constructor(options = {}) {
    this.tabId = `tab-${Math.random().toString(36).slice(2, 9)}`;
    this.screenIndex = Number.isFinite(options.screenIndex) ? options.screenIndex : 0;
    this.role = options.role || (this.screenIndex === 0 ? 'master' : 'slave');
    this.channelName = options.channelName || 'lgearth-sync-v1';
    this.wsUrl = options.wsUrl || null;

    this.state = structuredClone(DEFAULT_STATE);
    if (options.initialMode) this.state.rig.mode = options.initialMode;
    if (options.totalScreens) this.state.rig.totalScreens = options.totalScreens;
    if (options.initialPlanet) this.state.planet = options.initialPlanet;
    if (options.initialTheme) this.state.theme = options.initialTheme;

    this.transports = [];
    this.peers = new Map();
    this.listeners = new Map();
    this.seq = 0;
    this.transportStatus = { broadcast: 'disconnected', websocket: 'disabled' };
    this._heartbeatTimer = null;
    this._pruneTimer = null;
    this._lastCamBroadcast = 0;
    this._pendingCamFrame = null;
  }

  start() {
    // Always attach BroadcastChannel for instant zero-latency local multi-tab sync
    const bc = new BroadcastTransport(this.channelName);
    this._attachTransport(bc);

    // Optional pluggable WebSocket relay for multi-PC Liquid Galaxy clusters
    if (this.wsUrl) {
      this.connectWebSocket(this.wsUrl);
    }

    // Register self in peer list and notify local UI immediately
    this._registerSelf();
    this._emit('peers', this.getPeers());

    // Announce presence and ask existing peers for live state
    this._send({ type: 'HELLO', peer: this._peerPayload() });
    this._send({ type: 'REQUEST_STATE' });

    this._heartbeatTimer = setInterval(() => {
      this._registerSelf();
      this._send({ type: 'HEARTBEAT', peer: this._peerPayload() });
    }, 1500);

    this._pruneTimer = setInterval(() => {
      const now = Date.now();
      let changed = false;
      for (const [id, peer] of this.peers.entries()) {
        if (id !== this.tabId && now - peer.lastSeen > 4500) {
          this.peers.delete(id);
          changed = true;
        }
      }
      if (changed) this._emit('peers', this.getPeers());
    }, 2000);

    const onUnload = () => {
      this._send({ type: 'BYE', tabId: this.tabId });
      this.stop();
    };
    window.addEventListener('pagehide', onUnload);
    window.addEventListener('beforeunload', onUnload);
  }

  connectWebSocket(url) {
    this.disconnectWebSocket();
    if (!url) return;
    this.wsUrl = url;
    const ws = new WebSocketTransport(url, this.channelName);
    this._attachTransport(ws);
  }

  disconnectWebSocket() {
    const idx = this.transports.findIndex((t) => t.type === 'websocket');
    if (idx !== -1) {
      this.transports[idx].close();
      this.transports.splice(idx, 1);
    }
    this.wsUrl = null;
    this.transportStatus.websocket = 'disabled';
    this._emit('transportStatus', { ...this.transportStatus });
  }

  _attachTransport(transport) {
    transport.onMessage((msg) => this._handleIncoming(msg));
    transport.onStatus((status) => {
      this.transportStatus[transport.type] = status;
      this._emit('transportStatus', { ...this.transportStatus });
      if (transport.type === 'websocket' && status === 'connected') {
        transport.send({
          senderId: this.tabId,
          type: 'HELLO',
          peer: this._peerPayload(),
        });
        transport.send({ senderId: this.tabId, type: 'REQUEST_STATE' });
      }
    });
    transport.connect();
    this.transports.push(transport);
  }

  stop() {
    if (this._heartbeatTimer) clearInterval(this._heartbeatTimer);
    if (this._pruneTimer) clearInterval(this._pruneTimer);
    for (const t of this.transports) t.close();
    this.transports = [];
  }

  on(event, handler) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event).add(handler);
    return () => this.listeners.get(event)?.delete(handler);
  }

  _emit(event, payload) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) fn(payload);
  }

  _peerPayload() {
    return {
      tabId: this.tabId,
      screenIndex: this.screenIndex,
      role: this.role,
      mode: this.state.rig.mode,
      viewport: { w: window.innerWidth, h: window.innerHeight },
      lastSeen: Date.now(),
    };
  }

  _registerSelf() {
    this.peers.set(this.tabId, this._peerPayload());
  }

  getPeers() {
    return Array.from(this.peers.values()).sort((a, b) => a.screenIndex - b.screenIndex);
  }

  getScreenPeers() {
    return this.getPeers().filter((p) => p.role !== 'controller');
  }

  /**
   * Computes the next unused alternating Liquid Galaxy screen index:
   * 0 -> +1 -> -1 -> +2 -> -2 -> +3 -> -3 -> ... (scales cleanly to 27+ screens!)
   */
  getNextAvailableScreenIndex() {
    const used = new Set(this.getScreenPeers().map((p) => p.screenIndex));
    if (!used.has(0)) return 0;
    for (let k = 1; k <= 99; k++) {
      if (!used.has(k)) return k;
      if (!used.has(-k)) return -k;
    }
    return used.size;
  }

  setScreenIndex(nextIndex) {
    this.screenIndex = nextIndex;
    this.role = nextIndex === 0 ? 'master' : 'slave';
    this._registerSelf();
    this._send({ type: 'HEARTBEAT', peer: this._peerPayload() });
    this._emit('peers', this.getPeers());
  }

  /**
   * Broadcast canonical master camera state (throttled to ~60Hz rAF cadence).
   */
  broadcastCamera(camera, immediate = false) {
    this.state.camera = {
      ...this.state.camera,
      ...camera,
      autoRotate: Boolean(camera?.autoRotate),
    };
    const now = performance.now();
    if (immediate || now - this._lastCamBroadcast >= 14) {
      this._lastCamBroadcast = now;
      this._send({ type: 'CAMERA', camera: this.state.camera });
      return;
    }
    if (!this._pendingCamFrame) {
      this._pendingCamFrame = requestAnimationFrame(() => {
        this._pendingCamFrame = null;
        this._lastCamBroadcast = performance.now();
        this._send({ type: 'CAMERA', camera: this.state.camera });
      });
    }
  }

  /**
   * Trigger a synchronized cinematic flyTo across every connected screen.
   */
  broadcastFlyTo(target) {
    const fly = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      duration: 2200,
      ...target,
    };
    this.state.camera = {
      ...this.state.camera,
      ...(target.center ? { center: target.center } : {}),
      ...(target.zoom !== undefined ? { zoom: target.zoom } : {}),
      ...(target.bearing !== undefined ? { bearing: target.bearing } : {}),
      ...(target.pitch !== undefined ? { pitch: target.pitch } : {}),
      ...(target.projection ? { projection: target.projection } : {}),
      autoRotate: false,
    };
    this._send({ type: 'FLY_TO', fly });
    this._emit('flyTo', fly);
  }

  /**
   * Patch rig, theme, layers, fx, or selectedFeature and broadcast to all tabs.
   */
  updateState(patch) {
    if (patch.rig) this.state.rig = { ...this.state.rig, ...patch.rig };
    if (patch.layers) this.state.layers = { ...this.state.layers, ...patch.layers };
    if (patch.fx) this.state.fx = { ...this.state.fx, ...patch.fx };
    if (patch.planet !== undefined) this.state.planet = patch.planet;
    if (patch.theme !== undefined) this.state.theme = patch.theme;
    if (patch.kmlDocs !== undefined) this.state.kmlDocs = patch.kmlDocs;
    if (patch.kmlTimeline !== undefined) this.state.kmlTimeline = patch.kmlTimeline;
    if (patch.kmlTour !== undefined) this.state.kmlTour = patch.kmlTour;
    if (patch.kmlOverrides !== undefined) this.state.kmlOverrides = patch.kmlOverrides;
    if (patch.rigLogo !== undefined) this.state.rigLogo = patch.rigLogo;
    if (patch.rigBalloon !== undefined) this.state.rigBalloon = patch.rigBalloon;
    if (patch.rigOrbit !== undefined) this.state.rigOrbit = patch.rigOrbit;
    if (patch.streetView !== undefined) this.state.streetView = patch.streetView;
    if (patch.selectedFeature !== undefined) this.state.selectedFeature = patch.selectedFeature;
    if (patch.camera) this.state.camera = { ...this.state.camera, ...patch.camera };

    this._send({ type: 'PATCH_STATE', patch });
    this._emit('state', { state: this.state, patch, remote: false });
  }

  _send(msg) {
    const envelope = {
      ...msg,
      senderId: this.tabId,
      seq: ++this.seq,
      ts: Date.now(),
    };
    for (const t of this.transports) {
      t.send(envelope);
    }
  }

  _handleIncoming(msg) {
    if (!msg || msg.senderId === this.tabId) return;

    switch (msg.type) {
      case 'HELLO':
      case 'HEARTBEAT': {
        if (msg.peer) {
          const isNew = !this.peers.has(msg.peer.tabId);
          this.peers.set(msg.peer.tabId, { ...msg.peer, lastSeen: Date.now() });
          if (msg.type === 'HELLO' || isNew) {
            // Reply with our own presence so the newcomer sees us immediately
            this._send({ type: 'HEARTBEAT', peer: this._peerPayload() });
          }
          this._emit('peers', this.getPeers());
        }
        break;
      }

      case 'BYE': {
        if (this.peers.delete(msg.tabId)) {
          this._emit('peers', this.getPeers());
        }
        break;
      }

      case 'REQUEST_STATE': {
        const otherPeers = Array.from(this.peers.values()).filter((p) => p.tabId !== msg.senderId);
        const hasController = otherPeers.some((p) => p.role === 'controller');
        const hasOtherMaster = otherPeers.some((p) => p.screenIndex === 0);
        const shouldRespond =
          this.role === 'controller' ||
          (!hasController && (this.screenIndex === 0 || !hasOtherMaster));
        if (shouldRespond) {
          this._send({ type: 'FULL_STATE', state: this.state });
        }
        break;
      }

      case 'FULL_STATE': {
        if (!msg.state) return;
        this.state = {
          ...this.state,
          ...msg.state,
          camera: { ...this.state.camera, ...msg.state.camera },
          rig: { ...this.state.rig, ...msg.state.rig },
          layers: { ...this.state.layers, ...msg.state.layers },
          fx: { ...this.state.fx, ...msg.state.fx },
        };
        this._emit('fullState', this.state);
        this._emit('camera', this.state.camera);
        this._emit('state', { state: this.state, patch: msg.state, remote: true });
        break;
      }

      case 'CAMERA': {
        if (!msg.camera) return;
        this.state.camera = { ...this.state.camera, ...msg.camera };
        this._emit('camera', this.state.camera);
        break;
      }

      case 'SV_VIEW': {
        if (!msg.view) return;
        if (this.state.streetView) {
          this.state.streetView = { ...this.state.streetView, ...msg.view };
        }
        this._emit('streetViewCamera', msg.view);
        break;
      }

      case 'FLY_TO': {
        if (msg.fly) this._emit('flyTo', msg.fly);
        break;
      }

      case 'PATCH_STATE': {
        if (!msg.patch) return;
        const p = msg.patch;
        if (p.rig) this.state.rig = { ...this.state.rig, ...p.rig };
        if (p.layers) this.state.layers = { ...this.state.layers, ...p.layers };
        if (p.fx) this.state.fx = { ...this.state.fx, ...p.fx };
        if (p.planet !== undefined) this.state.planet = p.planet;
        if (p.theme !== undefined) this.state.theme = p.theme;
        if (p.kmlDocs !== undefined) this.state.kmlDocs = p.kmlDocs;
        if (p.kmlTimeline !== undefined) this.state.kmlTimeline = p.kmlTimeline;
        if (p.kmlTour !== undefined) this.state.kmlTour = p.kmlTour;
        if (p.kmlOverrides !== undefined) this.state.kmlOverrides = p.kmlOverrides;
        if (p.rigLogo !== undefined) this.state.rigLogo = p.rigLogo;
        if (p.rigBalloon !== undefined) this.state.rigBalloon = p.rigBalloon;
        if (p.rigOrbit !== undefined) this.state.rigOrbit = p.rigOrbit;
        if (p.streetView !== undefined) this.state.streetView = p.streetView;
        if (p.selectedFeature !== undefined) this.state.selectedFeature = p.selectedFeature;
        if (p.camera) this.state.camera = { ...this.state.camera, ...p.camera };
        this._emit('state', { state: this.state, patch: p, remote: true });
        break;
      }

      case 'LG_COMMAND': {
        if (msg.command) this._emit('lgCommand', msg.command);
        break;
      }

      case 'LG_LOG_HISTORY': {
        if (Array.isArray(msg.logs)) this._emit('lgLogs', msg.logs);
        break;
      }
    }
  }

  /**
   * Stream 360° Street View look-around orientation (yaw, pitch, fov) across all screens.
   */
  broadcastStreetView(view) {
    if (this.state.streetView) {
      this.state.streetView = { ...this.state.streetView, ...view };
    }
    const now = performance.now();
    if (now - (this._lastSvBroadcast || 0) >= 14) {
      this._lastSvBroadcast = now;
      this._send({ type: 'SV_VIEW', view });
      return;
    }
    if (!this._pendingSvFrame) {
      this._pendingSvFrame = requestAnimationFrame(() => {
        this._pendingSvFrame = null;
        this._lastSvBroadcast = performance.now();
        if (this.state.streetView) {
          this._send({
            type: 'SV_VIEW',
            view: {
              yaw: this.state.streetView.yaw,
              pitch: this.state.streetView.pitch,
              fov: this.state.streetView.fov,
            },
          });
        }
      });
    }
  }

  /**
   * Dispatch a local/simulated LG_COMMAND across BroadcastChannel when running
   * purely statically without the Node.js LGWeb Rig Server.
   */
  emitLocalLgCommand(command) {
    this._send({ type: 'LG_COMMAND', command });
    this._emit('lgCommand', command);
  }
}
