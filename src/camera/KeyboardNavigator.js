/**
 * Smooth 60 FPS Continuous Keyboard Flight Controller for LG Web.
 *
 * Replaces MapLibre's jerky, canvas-focus-only keyboard handler with a buttery
 * Google Earth–style continuous navigator that works across Earth, Moon, Mars,
 * and N-screen panoramic rigs (solo, multi-tab, and Rig Simulator):
 *
 *   Arrows / WASD              -> Bearing-aware, zoom-scaled pan (supports diagonals)
 *   Shift + Left / Right, Q/E  -> Smooth camera heading rotation (yaw)
 *   Shift + Up / Down, PgUp/Dn -> Smooth 2D <-> 3D camera pitch tilt (0°..80°)
 *   + / =  and  - / _          -> Smooth continuous zoom in / out
 *   N                          -> Ease camera back to North (bearing = 0°)
 *   T                          -> Toggle 2D top-down (0°) <-> 3D tilted (55°)
 *
 * Automatically yields to inputs, open top menus, search combobox, Rig API modal,
 * and 360° Street View (which has its own keyboard controls).
 */

const DEG2RAD = Math.PI / 180;

const NAV_CODES = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyQ',
  'KeyE',
  'Equal',
  'Minus',
  'NumpadAdd',
  'NumpadSubtract',
  'PageUp',
  'PageDown',
  'ShiftLeft',
  'ShiftRight',
]);

function normalizeLng(lng) {
  return ((((lng + 180) % 360) + 360) % 360) - 180;
}

function normalizeBearing(b) {
  return ((((b + 180) % 360) + 360) % 360) - 180;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export class KeyboardNavigator {
  constructor({ onEngage, onSnapNorth, onToggleTilt, isBlocked } = {}) {
    this.onEngage = onEngage;
    this.onSnapNorth = onSnapNorth;
    this.onToggleTilt = onToggleTilt;
    this.isBlocked = isBlocked;

    this.held = new Set();
    // Smoothed velocities for fluid acceleration & gentle coast-to-stop inertia
    this.vel = {
      right: 0,
      up: 0,
      zoom: 0,
      bearing: 0,
      pitch: 0,
    };

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onReset = this._onReset.bind(this);

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onReset);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this._onReset();
    });
  }

  _shouldIgnore(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return true;
    if (this.isBlocked?.()) return true;

    const target = e.target;
    if (target && target.nodeType === 1) {
      const tag = target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
        return true;
      }
      if (
        target.closest('#ge-menus') ||
        target.closest('#ge-search-wrap') ||
        target.closest('[role="menu"]') ||
        target.closest('[role="listbox"]') ||
        target.closest('.rig-theme-wrap.open')
      ) {
        return true;
      }
    }

    if (
      document.getElementById('streetview-root')?.classList.contains('open') ||
      document.getElementById('api-modal-backdrop')?.classList.contains('open') ||
      document.querySelector('#ge-menus .ge-menu-item.open')
    ) {
      return true;
    }

    return false;
  }

  _onKeyDown(e) {
    if (this._shouldIgnore(e)) return;

    const code = e.code;

    // One-shot orientation helpers (N = North, T = Toggle 2D/3D tilt)
    if (!e.repeat && !e.shiftKey) {
      if (code === 'KeyN') {
        e.preventDefault();
        this.onEngage?.();
        this.onSnapNorth?.();
        return;
      }
      if (code === 'KeyT') {
        e.preventDefault();
        this.onEngage?.();
        this.onToggleTilt?.();
        return;
      }
    }

    if (!NAV_CODES.has(code)) return;

    // Don't hijack Shift alone until combined with an arrow key
    if (code === 'ShiftLeft' || code === 'ShiftRight') {
      this.held.add(code);
      return;
    }

    e.preventDefault();
    this.held.add(code);
    if (e.shiftKey) this.held.add('ShiftLeft');
    this.onEngage?.();
  }

  _onKeyUp(e) {
    const code = e.code;
    this.held.delete(code);
    if (code === 'ShiftLeft' || code === 'ShiftRight') {
      this.held.delete('ShiftLeft');
      this.held.delete('ShiftRight');
    }
  }

  _onReset() {
    this.held.clear();
  }

  hasActiveMotion() {
    const v = this.vel;
    const anyHeld =
      this.held.size > 0 &&
      !(
        this.held.size === 1 &&
        (this.held.has('ShiftLeft') || this.held.has('ShiftRight'))
      );
    return (
      anyHeld ||
      Math.abs(v.right) > 0.008 ||
      Math.abs(v.up) > 0.008 ||
      Math.abs(v.zoom) > 0.008 ||
      Math.abs(v.bearing) > 0.008 ||
      Math.abs(v.pitch) > 0.008
    );
  }

  /**
   * Advances camera state smoothly by `dtSec`. Returns updated camera object if moving,
   * or `null` when idle.
   */
  step(cam, dtSec) {
    if (!cam || dtSec <= 0) return null;

    if (this.isBlocked?.()) {
      this.held.clear();
      this.vel = { right: 0, up: 0, zoom: 0, bearing: 0, pitch: 0 };
      return null;
    }

    const shift = this.held.has('ShiftLeft') || this.held.has('ShiftRight');

    // Target pan inputs (-1..+1)
    let targetRight = 0;
    let targetUp = 0;
    let targetZoom = 0;
    let targetBearing = 0;
    let targetPitch = 0;

    // WASD always pans smoothly even if Shift is held; Arrows switch to Rotate/Tilt with Shift
    if (this.held.has('KeyD') || (!shift && this.held.has('ArrowRight'))) targetRight += 1;
    if (this.held.has('KeyA') || (!shift && this.held.has('ArrowLeft'))) targetRight -= 1;
    if (this.held.has('KeyW') || (!shift && this.held.has('ArrowUp'))) targetUp += 1;
    if (this.held.has('KeyS') || (!shift && this.held.has('ArrowDown'))) targetUp -= 1;

    // Normalize diagonal pan speed so diagonals aren't 1.41x faster
    const panLen = Math.hypot(targetRight, targetUp);
    if (panLen > 1) {
      targetRight /= panLen;
      targetUp /= panLen;
    }

    // Rotate heading (Q/E or Shift + Left/Right)
    if (this.held.has('KeyE') || (shift && this.held.has('ArrowRight'))) targetBearing += 1;
    if (this.held.has('KeyQ') || (shift && this.held.has('ArrowLeft'))) targetBearing -= 1;

    // Tilt pitch 2D <-> 3D (PageUp/PageDown or Shift + Up/Down)
    if (this.held.has('PageUp') || (shift && this.held.has('ArrowUp'))) targetPitch += 1;
    if (this.held.has('PageDown') || (shift && this.held.has('ArrowDown'))) targetPitch -= 1;

    // Zoom (+/-)
    if (this.held.has('Equal') || this.held.has('NumpadAdd')) targetZoom += 1;
    if (this.held.has('Minus') || this.held.has('NumpadSubtract')) targetZoom -= 1;

    // Exponential smoothing for responsive start & silky glide-to-stop inertia
    const smoothAxis = (cur, target) => {
      const rate = target !== 0 ? 14 : 11;
      const alpha = 1 - Math.exp(-rate * dtSec);
      const next = cur + (target - cur) * alpha;
      return Math.abs(next) < 0.004 && target === 0 ? 0 : next;
    };

    this.vel.right = smoothAxis(this.vel.right, targetRight);
    this.vel.up = smoothAxis(this.vel.up, targetUp);
    this.vel.zoom = smoothAxis(this.vel.zoom, targetZoom);
    this.vel.bearing = smoothAxis(this.vel.bearing, targetBearing);
    this.vel.pitch = smoothAxis(this.vel.pitch, targetPitch);

    const v = this.vel;
    if (
      v.right === 0 &&
      v.up === 0 &&
      v.zoom === 0 &&
      v.bearing === 0 &&
      v.pitch === 0
    ) {
      return null;
    }

    const curLng = Number(cam.center?.[0]) || 0;
    const curLat = Number(cam.center?.[1]) || 0;
    const curZoom = Number.isFinite(cam.zoom) ? cam.zoom : 2.35;
    const curBearing = Number.isFinite(cam.bearing) ? cam.bearing : 0;
    const curPitch = Number.isFinite(cam.pitch) ? cam.pitch : 20;

    // Bearing-aware, zoom-scaled globe pan speed
    const degPerSec = 260 / Math.pow(2, curZoom);
    const bRad = curBearing * DEG2RAD;
    const north = v.up * Math.cos(bRad) - v.right * Math.sin(bRad);
    const east = v.up * Math.sin(bRad) + v.right * Math.cos(bRad);

    const cosLat = Math.max(0.22, Math.cos(curLat * DEG2RAD));
    const nextLat = clamp(curLat + north * degPerSec * dtSec, -84.5, 84.5);
    const nextLng = normalizeLng(curLng + (east * degPerSec * dtSec) / cosLat);

    const nextZoom = clamp(curZoom + v.zoom * 2.4 * dtSec, 1.1, 18.5);
    const nextBearing = normalizeBearing(curBearing + v.bearing * 68 * dtSec);
    const nextPitch = clamp(curPitch + v.pitch * 46 * dtSec, 0, 80);

    return {
      ...cam,
      center: [nextLng, nextLat],
      zoom: nextZoom,
      bearing: nextBearing,
      pitch: nextPitch,
      projection: cam.projection || 'globe',
    };
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onReset);
  }
}
