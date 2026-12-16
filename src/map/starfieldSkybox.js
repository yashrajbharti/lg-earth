/**
 * 3D Procedural Celestial Starfield & Milky Way Skybox Canvas.
 *
 * Uses a deterministic seeded 3D celestial sphere so every connected panoramic
 * Chrome tab renders the EXACT same constellations and Milky Way band,
 * rotating smoothly with the 3D globe camera and stitching seamlessly across
 * both Flat Panoramic Wall and Curved Liquid Galaxy Cockpit rigs!
 */

const DEG2RAD = Math.PI / 180;

// Deterministic Mulberry32 PRNG (identical star catalog across all synced Chrome tabs)
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STAR_PALETTE = [
  [188, 216, 255], // O/B blue-white
  [216, 232, 255], // B/A crisp ice white
  [255, 255, 255], // A/F pure white
  [255, 244, 218], // G solar cream
  [255, 218, 158], // K warm gold
  [255, 186, 152], // M soft amber-rose
];

function generateCatalog() {
  const rand = mulberry32(421987);
  const stars = [];

  // 1. Deep uniform isotropic sky stars (~1,550)
  for (let i = 0; i < 1550; i++) {
    const u = rand() * 2 - 1;
    const phi = rand() * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    const x = r * Math.cos(phi);
    const y = u;
    const z = r * Math.sin(phi);

    const mag = Math.pow(rand(), 3.2); // Few bright hero stars, many crisp faint stars
    const size = 0.65 + mag * 2.15;
    const alpha = 0.35 + mag * 0.65;
    const color = STAR_PALETTE[Math.floor(rand() * STAR_PALETTE.length)];
    const twinkleSpeed = 0.6 + rand() * 2.4;
    const twinklePhase = rand() * Math.PI * 2;

    stars.push({ x, y, z, size, alpha, color, hero: mag > 0.72, twinkleSpeed, twinklePhase });
  }

  // 2. Tilted Milky Way galactic plane band (~750 finer clustered stars)
  const tilt = 38 * DEG2RAD;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);

  for (let i = 0; i < 750; i++) {
    const lon = rand() * Math.PI * 2;
    // Gaussian-like concentration near galactic equator
    const lat = (rand() + rand() + rand() - 1.5) * 0.24;
    const cx = Math.cos(lat) * Math.cos(lon);
    const cy = Math.sin(lat);
    const cz = Math.cos(lat) * Math.sin(lon);

    // Tilt galactic plane in celestial space
    const x = cx;
    const y = cy * cosT - cz * sinT;
    const z = cy * sinT + cz * cosT;

    const mag = Math.pow(rand(), 2.6);
    stars.push({
      x,
      y,
      z,
      size: 0.55 + mag * 1.45,
      alpha: 0.22 + mag * 0.55,
      color: rand() > 0.35 ? [202, 224, 255] : [235, 220, 255],
      hero: false,
      twinkleSpeed: 0.5 + rand() * 1.8,
      twinklePhase: rand() * Math.PI * 2,
    });
  }

  // 3. Soft cosmic nebula / Milky Way dust clouds anchored along the galactic band
  const nebulae = [];
  for (let i = 0; i < 18; i++) {
    const lon = (i / 18) * Math.PI * 2 + (rand() - 0.5) * 0.2;
    const lat = (rand() - 0.5) * 0.16;
    const cx = Math.cos(lat) * Math.cos(lon);
    const cy = Math.sin(lat);
    const cz = Math.cos(lat) * Math.sin(lon);
    const x = cx;
    const y = cy * cosT - cz * sinT;
    const z = cy * sinT + cz * cosT;

    nebulae.push({
      x,
      y,
      z,
      radiusScale: 0.22 + rand() * 0.26,
      color:
        i % 3 === 0
          ? 'rgba(56, 128, 255, 0.085)'
          : i % 3 === 1
          ? 'rgba(139, 92, 246, 0.07)'
          : 'rgba(34, 211, 238, 0.055)',
    });
  }

  return { stars, nebulae };
}

export class StarfieldSkybox {
  constructor(canvasEl) {
    this.canvas = canvasEl;
    this.ctx = canvasEl?.getContext('2d');
    const catalog = generateCatalog();
    this.stars = catalog.stars;
    this.nebulae = catalog.nebulae;

    this.state = {
      lng: 8,
      lat: 28,
      bearing: 0,
      pitch: 20,
      zoom: 2.35,
      // Panoramic slicing metadata
      mode: 'single',
      slotIdx: 0,
      totalScreens: 1,
      curvedYawDeg: 0,
    };

    this._raf = null;
    this._t = 0;
    this._width = 1;
    this._height = 1;
    this._dpr = 1;

    if (this.canvas) {
      this.resize();
      window.addEventListener('resize', () => this.resize());
    }
  }

  resize() {
    if (!this.canvas) return;
    this._dpr = Math.min(window.devicePixelRatio || 1, 2);
    this._width = Math.max(1, window.innerWidth);
    this._height = Math.max(1, window.innerHeight);
    this.canvas.width = Math.round(this._width * this._dpr);
    this.canvas.height = Math.round(this._height * this._dpr);
  }

  updateCamera(cam, panoMetrics = {}) {
    if (cam?.center) {
      this.state.lng = cam.center[0];
      this.state.lat = cam.center[1];
    }
    if (Number.isFinite(cam?.bearing)) this.state.bearing = cam.bearing;
    if (Number.isFinite(cam?.pitch)) this.state.pitch = cam.pitch;
    if (Number.isFinite(cam?.zoom)) this.state.zoom = cam.zoom;
    if (panoMetrics.mode !== undefined) this.state.mode = panoMetrics.mode;
    if (panoMetrics.slotIdx !== undefined) this.state.slotIdx = panoMetrics.slotIdx;
    if (panoMetrics.totalScreens !== undefined) this.state.totalScreens = panoMetrics.totalScreens;
    if (panoMetrics.curvedYawDeg !== undefined) this.state.curvedYawDeg = panoMetrics.curvedYawDeg;
  }

  start() {
    if (!this.ctx) return;
    let lastDraw = 0;
    const loop = (now) => {
      this._raf = requestAnimationFrame(loop);
      // 30 FPS twinkle & camera-sync draw (silky smooth, minimal CPU)
      if (now - lastDraw < 33) return;
      lastDraw = now;
      this._t = now * 0.001;
      this.draw();
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = null;
  }

  draw() {
    const ctx = this.ctx;
    if (!ctx) return;

    const w = this._width;
    const h = this._height;
    const dpr = this._dpr;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Rich deep-space gradient base
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.9);
    bg.addColorStop(0, '#050c1d');
    bg.addColorStop(0.55, '#020612');
    bg.addColorStop(1, '#01030a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Compute celestial camera rotation from Earth globe camera
    // Gentle parallax factor makes spinning the Earth sweep the starry sky naturally
    const yawRad =
      (-this.state.lng * 0.65 - this.state.bearing * 0.85 - (this.state.mode === 'curved' ? this.state.curvedYawDeg : 0)) *
      DEG2RAD;
    const pitchRad = (this.state.lat * 0.45 + (this.state.pitch - 20) * 0.55) * DEG2RAD;
    const rollRad = (-this.state.bearing * 0.12) * DEG2RAD;

    const cosY = Math.cos(yawRad);
    const sinY = Math.sin(yawRad);
    const cosP = Math.cos(pitchRad);
    const sinP = Math.sin(pitchRad);
    const cosR = Math.cos(rollRad);
    const sinR = Math.sin(rollRad);

    // Panoramic Flat Wall optical center shift so constellations stitch continuously across screens!
    const isWall = this.state.mode === 'wall' && this.state.totalScreens > 1;
    const centerSlot = (this.state.totalScreens - 1) / 2;
    const wallShiftX = isWall ? -(this.state.slotIdx - centerSlot) * w : 0;

    // Focal length matching ~60° skybox vertical FOV
    const focal = h * 0.95;
    const cx = w * 0.5 + wallShiftX;
    const cy = h * 0.5;

    // Project helper: rotates celestial unit vector into camera space -> screen (sx, sy)
    const project = (vx, vy, vz) => {
      // Yaw around Y
      const x1 = vx * cosY - vz * sinY;
      const z1 = vx * sinY + vz * cosY;
      const y1 = vy;
      // Pitch around X
      const y2 = y1 * cosP - z1 * sinP;
      const z2 = y1 * sinP + z1 * cosP;
      if (z2 <= 0.08) return null;
      // Subtle roll around Z
      const x3 = x1 * cosR - y2 * sinR;
      const y3 = x1 * sinR + y2 * cosR;
      const sx = cx + (x3 / z2) * focal;
      const sy = cy - (y3 / z2) * focal;
      return { sx, sy, z: z2 };
    };

    // 1. Render soft Milky Way / nebula glows
    for (let i = 0; i < this.nebulae.length; i++) {
      const n = this.nebulae[i];
      const p = project(n.x, n.y, n.z);
      if (!p) continue;
      const rad = Math.min(w, h) * n.radiusScale * (1.2 / Math.max(0.45, p.z));
      if (p.sx + rad < 0 || p.sx - rad > w || p.sy + rad < 0 || p.sy - rad > h) continue;
      const grad = ctx.createRadialGradient(p.sx, p.sy, 0, p.sx, p.sy, rad);
      grad.addColorStop(0, n.color);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Render crisp twinkling stars + glowing hero stars
    const t = this._t;
    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      const p = project(s.x, s.y, s.z);
      if (!p || p.sx < -8 || p.sx > w + 8 || p.sy < -8 || p.sy > h + 8) continue;

      const tw = 0.72 + 0.28 * Math.sin(t * s.twinkleSpeed + s.twinklePhase);
      const a = Math.min(1, s.alpha * tw);
      const [r, g, b] = s.color;

      if (s.hero) {
        const halo = ctx.createRadialGradient(p.sx, p.sy, 0, p.sx, p.sy, s.size * 3.8);
        halo.addColorStop(0, `rgba(${r},${g},${b},${(a * 0.65).toFixed(2)})`);
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, s.size * 3.8, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = `rgba(${r},${g},${b},${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
