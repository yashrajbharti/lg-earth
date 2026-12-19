/**
 * Lightweight, Zero-Dependency WebGL 360° Equirectangular Panorama & Street View Viewer
 * with Multi-Screen Liquid Galaxy Panoramic Sync & Bulletproof Fallback Loading.
 *
 * - Prefers WebGL2 (falls back to WebGL1 with `CLAMP_TO_EDGE` so non-power-of-two
 *   panoramas NEVER render black!).
 * - Cleanly separates true 360° interactive panoramas (`sv-mode-360`) from static
 *   flat street photos (`sv-mode-flat`): flat photos disable 360° drag/compass spin
 *   and clearly label themselves as non-360° street photos.
 * - Hard verification deadlines + instant Cancel/`Esc` abort so loading NEVER hangs.
 */

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision highp float;
uniform sampler2D u_tex;
uniform float u_yaw;
uniform float u_pitch;
uniform float u_vFov;
uniform float u_aspect;
varying vec2 v_uv;

const float PI = 3.14159265358979323846;

void main() {
  vec2 ndc = v_uv * 2.0 - 1.0;
  float tanHalfV = tan(u_vFov * 0.5);
  float tanHalfH = tanHalfV * u_aspect;

  vec3 dir = normalize(vec3(ndc.x * tanHalfH, ndc.y * tanHalfV, 1.0));

  float cp = cos(u_pitch);
  float sp = sin(u_pitch);
  vec3 dp = vec3(
    dir.x,
    dir.y * cp + dir.z * sp,
    -dir.y * sp + dir.z * cp
  );

  float cy = cos(u_yaw);
  float sy = sin(u_yaw);
  vec3 world = vec3(
    dp.x * cy + dp.z * sy,
    dp.y,
    -dp.x * sy + dp.z * cy
  );

  float lon = atan(world.x, world.z);
  float lat = asin(clamp(world.y, -1.0, 1.0));
  vec2 eqUv = vec2(clamp(lon / (2.0 * PI) + 0.5, 0.0005, 0.9995), clamp(0.5 - lat / PI, 0.0005, 0.9995));

  gl_FragColor = texture2D(u_tex, eqUv);
}
`;

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

function loadImageAsset(url, { useCors = true, timeoutMs = 3800, signal = null } = {}) {
  return new Promise((resolve, reject) => {
    if (!url || signal?.aborted) {
      reject(new Error('Aborted or empty URL'));
      return;
    }
    const img = new Image();
    if (useCors) img.crossOrigin = 'anonymous';

    let settled = false;
    const onAbort = () => finish(reject, new Error('Aborted'));
    const finish = (fn, arg) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      img.onload = null;
      img.onerror = null;
      fn(arg);
    };

    signal?.addEventListener('abort', onAbort, { once: true });
    const timer = setTimeout(() => {
      img.src = '';
      finish(reject, new Error('Timeout'));
    }, timeoutMs);

    img.onload = () => {
      if (img.naturalWidth >= 64 && img.naturalHeight >= 32) {
        finish(resolve, img);
      } else {
        finish(reject, new Error('Empty image dimensions'));
      }
    };
    img.onerror = () => finish(reject, new Error('Image load error'));
    img.src = url;
  });
}

export class StreetViewViewer {
  constructor(rootEl, { isEmbedded = false, getScreenOffset, onViewChange, onStep, onExit, onLoadError }) {
    this.rootEl = rootEl;
    this.isEmbedded = isEmbedded;
    this.getScreenOffset = getScreenOffset || (() => ({ offsetFromCenter: 0, count: 1 }));
    this.onViewChange = onViewChange;
    this.onStep = onStep;
    this.onExit = onExit;
    this.onLoadError = onLoadError;

    this.activeItem = null;
    this.view = { yaw: 0, pitch: 0, fov: 72 };
    this.mode = 'none'; // 'webgl360' | 'flat' | 'none'
    this._dragging = false;
    this._lastPtr = null;
    this._gl = null;
    this._prog = null;
    this._tex = null;
    this._uniforms = {};
    this._texReady = false;
    this._loadSeq = 0;

    this._buildDom();
    this._initWebGL();
    this._bindEvents();
  }

  _buildDom() {
    this.rootEl.innerHTML = `
      <canvas class="sv-canvas" id="sv-canvas"></canvas>
      <div class="sv-flat-stage" id="sv-flat-stage">
        <img class="sv-flat-img" id="sv-flat-img" alt="Street-level view" draggable="false" />
      </div>
      <div class="sv-loading" id="sv-loading">
        <div class="sv-loading-row">
          <span class="sv-spinner" aria-hidden="true"></span>
          <span id="sv-loading-text">Loading 360° Street View…</span>
        </div>
        <button type="button" class="m3-pill-btn sv-cancel-btn" id="sv-cancel-btn">Cancel</button>
      </div>
      <div class="sv-hud" id="sv-hud">
        <div class="sv-top-bar">
          <button type="button" class="m3-pill-btn sv-exit-btn" id="sv-exit-btn" title="Exit Street View (Esc)">
            <span class="ms ms-sm">arrow_back</span>
            <span>Exit Street View</span>
          </button>
          <div class="sv-meta-pill" id="sv-meta-pill">
            <span class="ms ms-sm" id="sv-meta-icon" aria-hidden="true">360</span>
            <span id="sv-meta-text">Panoramax 360°</span>
          </div>
          <div class="sv-compass-pill" id="sv-compass-pill" title="Click to reset view forward">
            <span class="ms ms-sm" id="sv-compass-icon">explore</span>
            <span id="sv-compass-deg">0° N</span>
          </div>
        </div>

        <div class="sv-bottom-bar">
          <div class="sv-nav-pill">
            <button type="button" class="sv-nav-btn" id="sv-prev-btn" title="Step backward along street (↓ / S)">
              <span class="ms ms-sm">arrow_downward</span>
              <span>Back</span>
            </button>
            <button type="button" class="sv-nav-btn" id="sv-next-btn" title="Step forward along street (↑ / W)">
              <span class="ms ms-sm">arrow_upward</span>
              <span>Forward</span>
            </button>
            <span class="sv-nav-sep" aria-hidden="true"></span>
            <button type="button" class="sv-nav-icon" id="sv-zoom-in" title="Zoom In">
              <span class="ms ms-sm">add</span>
            </button>
            <button type="button" class="sv-nav-icon" id="sv-zoom-out" title="Zoom Out">
              <span class="ms ms-sm">remove</span>
            </button>
          </div>
          <div class="sv-hint-chip" id="sv-hint-chip">Drag to look 360° · Scroll to zoom · [Esc] Exit</div>
        </div>
      </div>
    `;

    this.canvas = this.rootEl.querySelector('#sv-canvas');
    this.flatStage = this.rootEl.querySelector('#sv-flat-stage');
    this.flatImg = this.rootEl.querySelector('#sv-flat-img');
    this.loadingEl = this.rootEl.querySelector('#sv-loading');
    this.loadingText = this.rootEl.querySelector('#sv-loading-text');
    this.hudEl = this.rootEl.querySelector('#sv-hud');
    this.metaIcon = this.rootEl.querySelector('#sv-meta-icon');
    this.metaText = this.rootEl.querySelector('#sv-meta-text');
    this.compassPill = this.rootEl.querySelector('#sv-compass-pill');
    this.compassIcon = this.rootEl.querySelector('#sv-compass-icon');
    this.compassDeg = this.rootEl.querySelector('#sv-compass-deg');
    this.prevBtn = this.rootEl.querySelector('#sv-prev-btn');
    this.nextBtn = this.rootEl.querySelector('#sv-next-btn');
    this.hintChip = this.rootEl.querySelector('#sv-hint-chip');

    if (this.isEmbedded) {
      this.hudEl.style.display = 'none';
    }
  }

  _initWebGL() {
    const gl =
      this.canvas.getContext('webgl2', { antialias: true, alpha: false }) ||
      this.canvas.getContext('webgl', { antialias: true, alpha: false });
    if (!gl) return;
    this._gl = gl;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };

    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT_SRC));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG_SRC));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    this._prog = prog;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const loc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    this._tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this._tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    this._uniforms = {
      yaw: gl.getUniformLocation(prog, 'u_yaw'),
      pitch: gl.getUniformLocation(prog, 'u_pitch'),
      vFov: gl.getUniformLocation(prog, 'u_vFov'),
      aspect: gl.getUniformLocation(prog, 'u_aspect'),
    };
  }

  _bindEvents() {
    const triggerExit = () => this.onExit?.();
    this.rootEl.querySelector('#sv-exit-btn')?.addEventListener('click', triggerExit);
    this.rootEl.querySelector('#sv-cancel-btn')?.addEventListener('click', triggerExit);

    this.prevBtn?.addEventListener('click', () => {
      if (this.activeItem?.prevHref) this.onStep?.('prev', this.activeItem.prevHref);
    });
    this.nextBtn?.addEventListener('click', () => {
      if (this.activeItem?.nextHref) this.onStep?.('next', this.activeItem.nextHref);
    });
    this.compassPill?.addEventListener('click', () => {
      if (this.mode !== 'webgl360') return;
      this.view.yaw = 0;
      this.view.pitch = 0;
      this._render();
      this.onViewChange?.({ ...this.view });
    });
    this.rootEl.querySelector('#sv-zoom-in')?.addEventListener('click', () => this._adjustFov(-10));
    this.rootEl.querySelector('#sv-zoom-out')?.addEventListener('click', () => this._adjustFov(10));

    // Only enable 360° look-around dragging when in true WebGL 360° panorama mode!
    const onDown = (e) => {
      if (this.mode !== 'webgl360') return;
      if (e.target.closest('button')) return;
      this._dragging = true;
      this._lastPtr = { x: e.clientX, y: e.clientY };
      this.canvas.style.cursor = 'grabbing';
    };

    const onMove = (e) => {
      if (!this._dragging || !this._lastPtr || this.mode !== 'webgl360') return;
      const dx = e.clientX - this._lastPtr.x;
      const dy = e.clientY - this._lastPtr.y;
      this._lastPtr = { x: e.clientX, y: e.clientY };

      const sensitivity = (this.view.fov / 75) * 0.22;
      this.view.yaw = ((this.view.yaw - dx * sensitivity + 180) % 360 + 360) % 360 - 180;
      this.view.pitch = Math.max(-80, Math.min(80, this.view.pitch + dy * sensitivity));
      this._render();
      this.onViewChange?.({ ...this.view });
    };

    const onUp = () => {
      if (!this._dragging) return;
      this._dragging = false;
      this._lastPtr = null;
      this.canvas.style.cursor = this.mode === 'webgl360' ? 'grab' : 'default';
    };

    this.rootEl.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('blur', onUp);

    this.rootEl.addEventListener(
      'wheel',
      (e) => {
        if (this.mode !== 'webgl360' || !this.activeItem) return;
        e.preventDefault();
        this._adjustFov(e.deltaY > 0 ? 5 : -5);
      },
      { passive: false }
    );

    window.addEventListener('resize', () => {
      if (this.activeItem) this._render();
    });

    window.addEventListener('keydown', (e) => {
      if (!this.rootEl.classList.contains('open')) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      // Allow Escape even while loading!
      if (e.key === 'Escape') {
        e.preventDefault();
        this.onExit?.();
        return;
      }
      if (!this.activeItem) return;
      if ((e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') && this.activeItem.nextHref) {
        e.preventDefault();
        this.onStep?.('next', this.activeItem.nextHref);
      } else if ((e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') && this.activeItem.prevHref) {
        e.preventDefault();
        this.onStep?.('prev', this.activeItem.prevHref);
      } else if (this.mode === 'webgl360' && e.key === 'ArrowLeft') {
        e.preventDefault();
        this.view.yaw = ((this.view.yaw - 14 + 180) % 360 + 360) % 360 - 180;
        this._render();
        this.onViewChange?.({ ...this.view });
      } else if (this.mode === 'webgl360' && e.key === 'ArrowRight') {
        e.preventDefault();
        this.view.yaw = ((this.view.yaw + 14 + 180) % 360 + 360) % 360 - 180;
        this._render();
        this.onViewChange?.({ ...this.view });
      }
    });
  }

  _adjustFov(delta) {
    if (this.mode !== 'webgl360') return;
    this.view.fov = Math.max(35, Math.min(100, this.view.fov + delta));
    this._render();
    this.onViewChange?.({ ...this.view });
  }

  showLoading(message = 'Finding nearest 360° Street View…') {
    this.rootEl.classList.add('open');
    this.loadingText.textContent = message;
    this.loadingEl.classList.add('visible');
  }

  hideLoading() {
    this.loadingEl.classList.remove('visible');
  }

  /**
   * Probes top 3 candidates with strict per-image timeout (`3.8s`) and an overall
   * `8.5s` deadline + AbortSignal so loading NEVER hangs forever!
   */
  async pickVerifiedCandidate(candidates, { signal = null } = {}) {
    const deadline = Date.now() + 8500;
    const limited = (candidates || []).slice(0, 3);

    for (const item of limited) {
      if (signal?.aborted || Date.now() >= deadline) return null;
      const urls = [item.imageUrl, ...(item.fallbackUrls || [])].filter(Boolean).slice(0, 2);

      for (const url of urls) {
        const remaining = deadline - Date.now();
        if (signal?.aborted || remaining < 600) return null;
        const perTimeout = Math.min(3800, remaining);

        if (item.is360 && this._gl) {
          try {
            const img = await loadImageAsset(url, { useCors: true, timeoutMs: perTimeout, signal });
            return { item: { ...item, imageUrl: url }, preloadedImg: img, corsOk: true };
          } catch {
            // Try non-CORS flat load if CORS failed
          }
        }
        if (signal?.aborted || Date.now() >= deadline) return null;
        try {
          const img = await loadImageAsset(url, {
            useCors: false,
            timeoutMs: Math.min(3200, Math.max(600, deadline - Date.now())),
            signal,
          });
          return { item: { ...item, imageUrl: url }, preloadedImg: img, corsOk: false };
        } catch {
          // Roll over to next URL / candidate
        }
      }
    }
    return null;
  }

  open(item, preloaded = null) {
    if (!item || !item.active) {
      this.close();
      return;
    }

    const sameImage = this.activeItem?.id === item.id && this.activeItem?.imageUrl === item.imageUrl;
    this.activeItem = item;
    this.view = {
      yaw: Number.isFinite(item.yaw) ? item.yaw : 0,
      pitch: Number.isFinite(item.pitch) ? item.pitch : 0,
      fov: Number.isFinite(item.fov) ? item.fov : 72,
    };

    this.rootEl.classList.add('open');
    this._updateHudMeta();

    if (sameImage && this._texReady) {
      this.hideLoading();
      this._render();
      return;
    }

    if (preloaded?.preloadedImg) {
      this._commitLoadedImage(item, preloaded.preloadedImg, preloaded.corsOk);
      return;
    }

    this._loadRemoteItem(item);
  }

  close() {
    this._loadSeq++;
    this._dragging = false;
    this._lastPtr = null;
    this.activeItem = null;
    this._texReady = false;
    this.mode = 'none';
    this.rootEl.classList.remove('open', 'sv-mode-flat', 'sv-mode-360');
    this.hideLoading();
  }

  applyRemoteView(v) {
    if (!this.activeItem || this.mode !== 'webgl360' || !v) return;
    if (Number.isFinite(v.yaw)) this.view.yaw = v.yaw;
    if (Number.isFinite(v.pitch)) this.view.pitch = v.pitch;
    if (Number.isFinite(v.fov)) this.view.fov = v.fov;
    this._render();
  }

  _updateHudMeta() {
    const it = this.activeItem;
    if (!it) return;
    const isInteractive360 = this.mode === 'webgl360';
    this.rootEl.classList.toggle('sv-mode-360', isInteractive360);
    this.rootEl.classList.toggle('sv-mode-flat', this.mode === 'flat');

    if (this.metaIcon) this.metaIcon.textContent = isInteractive360 ? '360' : 'photo_camera';
    const typeTag = isInteractive360 ? '360° Panorama' : 'Flat Photo (Non-360°)';
    const parts = [`${it.provider} · ${typeTag}`];
    if (it.captureDate) parts.push(it.captureDate);
    if (Number.isFinite(it.lat) && Number.isFinite(it.lng)) {
      parts.push(`${it.lat.toFixed(4)}°, ${it.lng.toFixed(4)}°`);
    }
    this.metaText.textContent = parts.join('  ·  ');

    if (this.prevBtn) this.prevBtn.disabled = !it.prevHref;
    if (this.nextBtn) this.nextBtn.disabled = !it.nextHref;
    if (this.compassPill) {
      this.compassPill.title = isInteractive360
        ? 'Click to reset 360° view forward'
        : 'Fixed camera heading (non-360° photo)';
    }
    if (this.hintChip) {
      this.hintChip.textContent = isInteractive360
        ? 'Drag to look 360° · Scroll to zoom · [Esc] Exit'
        : 'Static street photo (non-360°) · Use Forward/Back to walk · [Esc] Exit';
    }
    this._updateCompass();
  }

  _updateCompass() {
    if (!this.activeItem) return;
    const isInteractive360 = this.mode === 'webgl360';
    const yawOffset = isInteractive360 ? this.view.yaw : 0;
    const absHeading = (((this.activeItem.heading || 0) + yawOffset) % 360 + 360) % 360;
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const card = dirs[Math.round(absHeading / 45) % 8];
    if (this.compassDeg) {
      this.compassDeg.textContent = isInteractive360
        ? `${Math.round(absHeading)}° ${card}`
        : `${Math.round(absHeading)}° ${card} · Fixed`;
    }
    if (this.compassIcon) this.compassIcon.style.transform = `rotate(${-absHeading}deg)`;
  }

  _commitLoadedImage(item, img, corsOk) {
    if (item.is360 && corsOk && this._gl) {
      try {
        const gl = this._gl;
        gl.bindTexture(gl.TEXTURE_2D, this._tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        const err = gl.getError();
        if (err === gl.NO_ERROR) {
          this.mode = 'webgl360';
          this._texReady = true;
          this.canvas.style.display = 'block';
          this.canvas.style.cursor = 'grab';
          this.flatStage.style.display = 'none';
          this.hideLoading();
          this._updateHudMeta();
          this._render();
          return true;
        }
      } catch {
        // Fall through to flat image display
      }
    }

    // Verified non-empty flat street photo (non-draggable!)
    this.canvas.style.display = 'none';
    this.flatStage.style.display = 'grid';
    this.flatImg.src = img.src;
    this.mode = 'flat';
    this._texReady = true;
    this.hideLoading();
    this._updateHudMeta();
    return true;
  }

  async _loadRemoteItem(item) {
    const seq = ++this._loadSeq;
    this._texReady = false;
    this.showLoading(item.is360 ? 'Loading 360° panorama…' : 'Loading street-level photo…');

    const urls = [item.imageUrl, ...(item.fallbackUrls || [])].filter(Boolean).slice(0, 2);
    for (const url of urls) {
      if (item.is360 && this._gl) {
        try {
          const img = await loadImageAsset(url, { useCors: true, timeoutMs: 4200 });
          if (seq !== this._loadSeq) return;
          this._commitLoadedImage({ ...item, imageUrl: url }, img, true);
          return;
        } catch {
          // Try non-CORS or next fallback URL
        }
      }
      try {
        const img = await loadImageAsset(url, { useCors: false, timeoutMs: 3600 });
        if (seq !== this._loadSeq) return;
        this._commitLoadedImage({ ...item, imageUrl: url }, img, false);
        return;
      } catch {
        // Try next URL
      }
    }

    if (seq !== this._loadSeq) return;
    this.close();
    this.onLoadError?.('This street photo host was unreachable — try another blue road');
  }

  _render() {
    this._updateCompass();
    if (this.mode !== 'webgl360' || !this._gl || !this._texReady) return;

    const gl = this._gl;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(this.rootEl.clientWidth * dpr));
    const h = Math.max(1, Math.floor(this.rootEl.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    gl.viewport(0, 0, w, h);

    const aspect = w / h;
    const vFovRad = this.view.fov * DEG2RAD;
    const hFovDeg = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect) * RAD2DEG;

    const { offsetFromCenter, count } = this.getScreenOffset();
    const screenStepDeg = count > 1 ? Math.min(hFovDeg, 360 / count) : 0;
    const localYawDeg = this.view.yaw + offsetFromCenter * screenStepDeg;

    gl.useProgram(this._prog);
    gl.uniform1f(this._uniforms.yaw, localYawDeg * DEG2RAD);
    gl.uniform1f(this._uniforms.pitch, this.view.pitch * DEG2RAD);
    gl.uniform1f(this._uniforms.vFov, vFovRad);
    gl.uniform1f(this._uniforms.aspect, aspect);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
}
