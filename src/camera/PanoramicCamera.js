/**
 * Scalable N-Screen Panoramic Camera Engine for MapLibre GL JS v5.
 *
 * Dynamically adapts to ANY number of connected Chrome screens (1, 2, 3, 5, 7, 27+):
 *  1. 'single' — Standard single-viewport globe/map.
 *  2. 'wall'   — Flat Panoramic Wall:
 *                • For 2–5 screens: exact shared-frustum virtual canvas sliced across
 *                  screens with physical bezel gap compensation.
 *                • For 6–27+ screens: O(1)-GPU tiled geographic horizontal offset.
 *  3. 'curved' — Curved Liquid Galaxy Cockpit:
 *                • Orbital / low-pitch view (z < 5.5 or pitch < 26°): unified panoramic
 *                  frustum so there is always ONE continuous 3D Earth/Moon/Mars across
 *                  the curved screens (never duplicated globes!).
 *                • Tilted cockpit / city / terrain view (z >= 5.5 && pitch >= 26°):
 *                  1x viewport per screen with TRUE eye-centered Liquid Galaxy yaw using
 *                  the exact pitched ground-plane azimuth formula:
 *                    Δψ = 2 * atan( tan(hFOV_with_bezel / 2) / sin(pitch) )
 *                  and exact inverse `localToMaster()` so dragging any screen stays locked!
 */

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const EARTH_CIRCUMFERENCE_M = 40075016.68557849;
const EARTH_RADIUS_M = 6378137;
const MAPLIBRE_VFOV_DEG = 36.86989764584402; // tan(vFOV/2) = 1/3

export function wrapLng(lng) {
  let x = (((lng + 180) % 360) + 360) % 360 - 180;
  return x === -180 ? 180 : x;
}

export function clampLat(lat) {
  return Math.max(-85, Math.min(85, lat));
}

export function normalizeBearing(deg) {
  let b = (((deg + 180) % 360) + 360) % 360 - 180;
  return b === -180 ? 180 : b;
}

function offsetLngLat(lng, lat, distMeters, bearingDeg) {
  if (!distMeters) return [lng, lat];
  const δ = distMeters / EARTH_RADIUS_M;
  const θ = bearingDeg * DEG2RAD;
  const φ1 = lat * DEG2RAD;
  const λ1 = lng * DEG2RAD;

  const sinφ1 = Math.sin(φ1);
  const cosφ1 = Math.cos(φ1);
  const sinδ = Math.sin(δ);
  const cosδ = Math.cos(δ);

  const sinφ2 = sinφ1 * cosδ + cosφ1 * sinδ * Math.cos(θ);
  const φ2 = Math.asin(Math.max(-1, Math.min(1, sinφ2)));
  const λ2 = λ1 + Math.atan2(Math.sin(θ) * sinδ * cosφ1, cosδ - sinφ1 * sinφ2);

  return [wrapLng(λ2 * RAD2DEG), clampLat(φ2 * RAD2DEG)];
}

function getMetersPerPixel(lat, zoom) {
  const worldPixels = 512 * Math.pow(2, zoom);
  const cosLat = Math.max(0.15, Math.cos(lat * DEG2RAD));
  return (EARTH_CIRCUMFERENCE_M * cosLat) / worldPixels;
}

function getCameraGroundRadiusMeters(lat, zoom, pitchDeg, viewportHeight) {
  const mpp = getMetersPerPixel(lat, zoom);
  const vFovRad = MAPLIBRE_VFOV_DEG * DEG2RAD;
  const camDistPx = (viewportHeight / 2) / Math.tan(vFovRad / 2);
  const camDistM = camDistPx * mpp;
  return camDistM * Math.sin(pitchDeg * DEG2RAD);
}

export function computeHorizontalFovDeg(width, height, bezelPx = 0) {
  const effectiveAspect = Math.max(0.08, (width + Math.max(0, bezelPx)) / Math.max(1, height));
  const vFovRad = MAPLIBRE_VFOV_DEG * DEG2RAD;
  return 2 * Math.atan(Math.tan(vFovRad / 2) * effectiveAspect) * RAD2DEG;
}

function greatCircleDistanceMeters(lng1, lat1, lng2, lat2) {
  const p1 = lat1 * DEG2RAD;
  const p2 = lat2 * DEG2RAD;
  const dp = (lat2 - lat1) * DEG2RAD;
  const dl = wrapLng(lng2 - lng1) * DEG2RAD;
  const a =
    Math.sin(dp / 2) * Math.sin(dp / 2) +
    Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
}

export class PanoramicCamera {
  constructor(map, stageEl, options = {}) {
    this.map = map;
    this.stageEl = stageEl;
    this.screenIndex = options.screenIndex || 0;
    this.activeSlots = [this.screenIndex];
    this.rig = {
      mode: options.mode || 'wall',
      rigAngleDeg: options.rigAngleDeg || 36,
      bezelPx: options.bezelPx || 0,
      autoFov: options.autoFov ?? true,
    };
    this.isApplyingRemote = false;
    this._suppressMoveUntil = 0;
    this._activeFly = null;
    this._lastMasterCamera = null;
    this._inCockpitLayout = false;
  }

  /**
   * Curved LG cockpit yaw engages once zoomed into tilted terrain/city views
   * (z >= 5.5 and pitch >= 26°). In orbital / top-down views, Curved LG uses a
   * single unified frustum so planets never duplicate across monitors.
   */
  _shouldUseCockpit(zoom, pitch) {
    if (this.rig.mode !== 'curved') return false;
    if (this.activeSlots.length <= 1 && this.screenIndex === 0) return false;
    return (zoom ?? 0) >= 5.5 && (pitch ?? 0) >= 26;
  }

  setActiveSlots(screenIndices) {
    const unique = Array.from(new Set([...(screenIndices || []), this.screenIndex])).sort(
      (a, b) => a - b
    );
    const prevKey = this.activeSlots.join(',');
    const nextKey = unique.join(',');
    if (prevKey === nextKey) return;

    this.activeSlots = unique;
    this.applyStageLayout();
    if (this._lastMasterCamera) {
      this.applyMasterCamera(this._lastMasterCamera, { preserveFly: true });
    }
  }

  setScreenIndex(screenIndex) {
    this.screenIndex = screenIndex;
    this.setActiveSlots([...this.activeSlots, screenIndex]);
    this.applyStageLayout();
    if (this._lastMasterCamera) {
      this.applyMasterCamera(this._lastMasterCamera, { preserveFly: true });
    }
  }

  updateRig(rigPatch) {
    this.rig = { ...this.rig, ...rigPatch };
    const cam = this._lastMasterCamera;
    this._inCockpitLayout = cam ? this._shouldUseCockpit(cam.zoom, cam.pitch) : false;
    this.applyStageLayout();
    if (cam) {
      this.applyMasterCamera(cam, { preserveFly: true });
    }
  }

  /**
   * Determine slot metrics from live connected tabs.
   * Uses shared-frustum virtual canvas whenever total wall width fits cleanly in GPU
   * texture limits (all 2..9 screen rigs in simulator, and up to 5 full-HD multi-tab
   * monitors) for both Flat Wall AND Curved LG orbital/top-down views so there is
   * always ONE seamless 3D planet! Falls back to O(1)-GPU tiled mode for 10..27+ walls.
   */
  _getWallMetrics() {
    const count = Math.max(1, this.activeSlots.length);
    const slotIdx = Math.max(0, this.activeSlots.indexOf(this.screenIndex));
    const centerSlot = (count - 1) / 2;
    const offsetFromCenter = slotIdx - centerSlot;
    const isOrbitalCurved = this.rig.mode === 'curved' && !this._inCockpitLayout;
    const winW = window.innerWidth || 1024;
    const estWallW = count * winW + Math.max(0, count - 1) * (this.rig.bezelPx || 0);
    const fitsVirtualGpu = count <= 9 && estWallW <= 8192;
    const useVirtualCanvas =
      (this.rig.mode === 'wall' || isOrbitalCurved) && count > 1 && fitsVirtualGpu;
    return { count, slotIdx, offsetFromCenter, useVirtualCanvas };
  }

  isUsingVirtualCanvas() {
    return this._getWallMetrics().useVirtualCanvas;
  }

  applyStageLayout() {
    const winW = window.innerWidth;
    const winH = window.innerHeight;
    const { bezelPx } = this.rig;
    const { count, slotIdx, useVirtualCanvas } = this._getWallMetrics();

    if (useVirtualCanvas) {
      const wallWidth = count * winW + (count - 1) * bezelPx;
      const shiftX = -(slotIdx * (winW + bezelPx));

      this.stageEl.style.width = `${wallWidth}px`;
      this.stageEl.style.height = `${winH}px`;
      this.stageEl.style.transform = `translate3d(${shiftX}px, 0, 0)`;

      const nativeDpr = window.devicePixelRatio || 1;
      const safeDpr = Math.max(0.5, Math.min(nativeDpr, 4096 / Math.max(1, wallWidth)));
      if (typeof this.map.setPixelRatio === 'function') {
        this.map.setPixelRatio(safeDpr);
      }
    } else {
      this.stageEl.style.width = '100%';
      this.stageEl.style.height = '100%';
      this.stageEl.style.transform = 'none';

      if (typeof this.map.setPixelRatio === 'function') {
        this.map.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      }
    }

    // Suppress async MapLibre ResizeObserver 'move' bounces triggered by stage width changes
    this._suppressMoveUntil = performance.now() + 450;
    const prevApplying = this.isApplyingRemote;
    this.isApplyingRemote = true;
    try {
      this.map.resize();
    } finally {
      this.isApplyingRemote = prevApplying;
    }
  }

  /**
   * Computes the exact horizontal ground-plane azimuth offset (degrees) for this screen
   * in tilted Curved Liquid Galaxy cockpit mode:
   *   Δψ = 2 * atan( tan(hFOV_with_bezel / 2) / sin(pitch) )
   * so the right edge of screen k meets the left edge of screen k+1 with zero overlap!
   */
  getCurvedYawOffsetDeg(pitchDeg = null) {
    if (this.screenIndex === 0) return 0;
    const { count, offsetFromCenter } = this._getWallMetrics();
    const units = count > 1 ? offsetFromCenter : this.screenIndex;
    if (Math.abs(units) < 0.001) return 0;

    if (!this.rig.autoFov) {
      const manualStep = count > 6 ? Math.min(this.rig.rigAngleDeg, 360 / count) : this.rig.rigAngleDeg;
      return units * manualStep;
    }

    const p = pitchDeg ?? this._lastMasterCamera?.pitch ?? this.map.getPitch?.() ?? 55;
    const sinPitch = Math.max(0.4, Math.sin(Math.max(24, Math.min(89, p)) * DEG2RAD));
    const hFovRad = computeHorizontalFovDeg(window.innerWidth, window.innerHeight, this.rig.bezelPx) * DEG2RAD;
    const exactSeamStepDeg = 2 * Math.atan(Math.tan(hFovRad / 2) / sinPitch) * RAD2DEG;
    const clampedStep = count > 6 ? Math.min(exactSeamStepDeg, 360 / count) : Math.min(82, exactSeamStepDeg);

    return units * clampedStep;
  }

  masterToLocal(masterCam) {
    const [lng, lat] = masterCam.center;
    const zoom = masterCam.zoom;
    const bearing = masterCam.bearing || 0;
    const pitch = masterCam.pitch || 0;
    const roll = masterCam.roll || 0;

    if (this.rig.mode === 'single') {
      return { center: [lng, lat], zoom, bearing, pitch, roll };
    }

    const { offsetFromCenter, useVirtualCanvas } = this._getWallMetrics();

    // Shared-frustum virtual canvas handles Flat Wall (<=5) AND Orbital/Low-Pitch Curved LG (<=5)
    if (useVirtualCanvas || Math.abs(offsetFromCenter) < 0.001) {
      return { center: [lng, lat], zoom, bearing, pitch, roll };
    }

    // Flat Wall for 6..27+ screens OR Curved LG at orbital/low-pitch for 6..27+ screens
    if (this.rig.mode === 'wall' || !this._shouldUseCockpit(zoom, pitch)) {
      const stepPx = window.innerWidth + (this.rig.bezelPx || 0);
      const distMeters = Math.abs(offsetFromCenter) * stepPx * getMetersPerPixel(lat, zoom);
      const dir = offsetFromCenter >= 0 ? bearing + 90 : bearing - 90;
      const [tileLng, tileLat] = offsetLngLat(lng, lat, distMeters, dir);
      return { center: [tileLng, tileLat], zoom, bearing, pitch, roll };
    }

    // TRUE Eye-Centered Liquid Galaxy Cockpit Yaw (exact pitched ground-plane seam!)
    const deltaDeg = this.getCurvedYawOffsetDeg(pitch);
    const R = getCameraGroundRadiusMeters(lat, zoom, pitch, window.innerHeight);
    const [eyeLng, eyeLat] = offsetLngLat(lng, lat, R, bearing + 180);
    const cockpitBearing = normalizeBearing(bearing + deltaDeg);
    const [cockpitLng, cockpitLat] = offsetLngLat(eyeLng, eyeLat, R, cockpitBearing);

    return { center: [cockpitLng, cockpitLat], zoom, bearing: cockpitBearing, pitch, roll };
  }

  localToMaster() {
    const c = this.map.getCenter();
    const zoom = this.map.getZoom();
    const bearing = this.map.getBearing();
    const pitch = this.map.getPitch();
    const roll = typeof this.map.getRoll === 'function' ? this.map.getRoll() : 0;
    const projection = this.map.getProjection?.()?.type === 'mercator' ? 'mercator' : 'globe';

    if (this.rig.mode === 'single') {
      return {
        center: [wrapLng(c.lng), clampLat(c.lat)],
        zoom,
        bearing: normalizeBearing(bearing),
        pitch,
        roll,
        projection,
      };
    }

    // Keep layout regime synced when the user zooms/tilts interactively
    if (this.rig.mode === 'curved') {
      const nextCockpit = this._shouldUseCockpit(zoom, pitch);
      if (nextCockpit !== this._inCockpitLayout) {
        this._inCockpitLayout = nextCockpit;
        this.applyStageLayout();
      }
    }

    const { offsetFromCenter, useVirtualCanvas } = this._getWallMetrics();
    if (useVirtualCanvas || Math.abs(offsetFromCenter) < 0.001) {
      return {
        center: [wrapLng(c.lng), clampLat(c.lat)],
        zoom,
        bearing: normalizeBearing(bearing),
        pitch,
        roll,
        projection,
      };
    }

    // Inverse for Flat Wall (6..27+ screens) or Orbital Curved LG (6..27+ screens)
    if (this.rig.mode === 'wall' || !this._shouldUseCockpit(zoom, pitch)) {
      const stepPx = window.innerWidth + (this.rig.bezelPx || 0);
      const distMeters = Math.abs(offsetFromCenter) * stepPx * getMetersPerPixel(c.lat, zoom);
      const invDir = offsetFromCenter >= 0 ? bearing - 90 : bearing + 90;
      const [mLng, mLat] = offsetLngLat(c.lng, c.lat, distMeters, invDir);
      return { center: [mLng, mLat], zoom, bearing: normalizeBearing(bearing), pitch, roll, projection };
    }

    // Exact inverse of Eye-Centered Liquid Galaxy Cockpit Yaw
    const deltaDeg = this.getCurvedYawOffsetDeg(pitch);
    const masterBearing = normalizeBearing(bearing - deltaDeg);
    const R = getCameraGroundRadiusMeters(c.lat, zoom, pitch, window.innerHeight);
    const [eyeLng, eyeLat] = offsetLngLat(c.lng, c.lat, R, bearing + 180);
    const [mLng, mLat] = offsetLngLat(eyeLng, eyeLat, R, masterBearing);

    return { center: [mLng, mLat], zoom, bearing: masterBearing, pitch, roll, projection };
  }

  applyMasterCamera(masterCam, { preserveFly = false } = {}) {
    this._lastMasterCamera = { ...masterCam };
    if (!preserveFly) {
      this.cancelFly();
    }

    // Seamlessly switch between orbital single-planet frustum and eye-centered cockpit yaw
    const nextCockpit = this._shouldUseCockpit(masterCam.zoom, masterCam.pitch);
    if (nextCockpit !== this._inCockpitLayout) {
      this._inCockpitLayout = nextCockpit;
      this.applyStageLayout();
    }

    if (masterCam.projection && typeof this.map.setProjection === 'function') {
      const currentProj = this.map.getProjection?.()?.type || 'globe';
      if (currentProj !== masterCam.projection) {
        this.map.setProjection({ type: masterCam.projection });
      }
    }

    const local = this.masterToLocal(masterCam);
    this.isApplyingRemote = true;
    try {
      this.map.jumpTo({
        center: local.center,
        zoom: local.zoom,
        bearing: local.bearing,
        pitch: local.pitch,
      });
    } finally {
      this.isApplyingRemote = false;
    }
  }

  flyToMaster(target, onFrameMaster) {
    this.cancelFly();
    const start = this._lastMasterCamera || this.localToMaster();
    const duration = target.duration ?? 2200;
    const end = {
      center: target.center ?? start.center,
      zoom: target.zoom ?? start.zoom,
      bearing: target.bearing ?? start.bearing,
      pitch: target.pitch ?? start.pitch,
      roll: target.roll ?? 0,
      projection: target.projection ?? start.projection,
    };

    const startLng = start.center[0];
    const dLng = wrapLng(end.center[0] - startLng);
    const startLat = start.center[1];
    const dLat = end.center[1] - startLat;
    const startBearing = start.bearing || 0;
    const dBearing = normalizeBearing(end.bearing - startBearing);

    // Google Earth–style parabolic bounce arc for non-smooth flights (`<gx:flyToMode>bounce</gx:flyToMode>`,
    // presets, search, controller FlyTo): pulls smoothly out into space proportional to ground distance,
    // sweeps across the globe at orbital altitude, and dives back in to the target!
    // `<gx:flyToMode>smooth</gx:flyToMode>` (`target.smooth === true`) glides directly with zero bounce.
    let zoomDip = 0;
    if (!target.smooth) {
      const distM = greatCircleDistanceMeters(startLng, startLat, end.center[0], end.center[1]);
      if (distM > 500) {
        const midLat = (startLat + end.center[1]) / 2;
        const cosLat = Math.max(0.25, Math.cos(midLat * DEG2RAD));
        const apexZoom = Math.max(
          2.05,
          Math.min(18, Math.log2((40075016 * cosLat) / (distM * 0.85)))
        );
        const midZoom = (start.zoom + end.zoom) / 2;
        if (apexZoom < midZoom - 0.35) {
          zoomDip = midZoom - apexZoom;
        }
      }
    }

    const t0 = performance.now();

    const step = (now) => {
      const raw = Math.min(1, (now - t0) / duration);
      // Cubic ease-in-out for zoom/bearing/pitch; stronger S-curve for horizontal motion during big
      // bounce arcs so the camera lifts cleanly UP before sweeping across the globe, then dives IN!
      const tEase = target.smooth
        ? raw
        : raw < 0.5
        ? 4 * raw * raw * raw
        : 1 - Math.pow(-2 * raw + 2, 3) / 2;
      const tPos =
        !target.smooth && zoomDip > 1.5
          ? raw < 0.5
            ? 8 * raw * raw * raw * raw
            : 1 - Math.pow(-2 * raw + 2, 4) / 2
          : tEase;

      const done = raw >= 1;
      let cur;
      if (done) {
        cur = { ...end };
      } else {
        const baseZoom = start.zoom + (end.zoom - start.zoom) * tEase;
        const arcBell = zoomDip > 0 ? Math.sin(Math.PI * raw) : 0;
        const curZoom = Math.max(1.2, baseZoom - zoomDip * arcBell);

        // Relax steep 3D tilt slightly while high in orbital apex, then tilt back into 3D on descent
        const basePitch = start.pitch + (end.pitch - start.pitch) * tEase;
        const orbitalFactor =
          zoomDip > 1.5 ? Math.max(0, Math.min(1, (7.5 - curZoom) / 5.0)) * arcBell : 0;
        const curPitch = basePitch * (1 - 0.58 * orbitalFactor);

        cur = {
          center: [wrapLng(startLng + dLng * tPos), clampLat(startLat + dLat * tPos)],
          zoom: curZoom,
          bearing: normalizeBearing(startBearing + dBearing * tEase),
          pitch: curPitch,
          roll: 0,
          projection: end.projection,
        };
      }

      this.applyMasterCamera(cur, { preserveFly: true });
      if (onFrameMaster) onFrameMaster(cur, done);

      if (!done) {
        this._activeFly = requestAnimationFrame(step);
      } else {
        this._activeFly = null;
      }
    };

    this._activeFly = requestAnimationFrame(step);
  }

  cancelFly() {
    if (this._activeFly) {
      cancelAnimationFrame(this._activeFly);
      this._activeFly = null;
    }
  }
}
