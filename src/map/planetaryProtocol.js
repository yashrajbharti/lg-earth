/**
 * MapLibre GL JS Custom Protocol (`nasa-trek://`) for NASA JPL Solar System Treks
 * (Moon Trek LRO/LOLA & Mars Trek Viking/MOLA).
 *
 * NASA Trek serves global mosaics in Equirectangular (EPSG:4326) WMTS layout where
 * zoom `eqZ` has `2^(eqZ + 1)` columns and `2^eqZ` rows.
 *
 * For any Web Mercator (EPSG:3857) tile `(z, x, y)` requested by MapLibre:
 *  - When `z >= 1`, `eqZ = z - 1` has `2^z` columns — an EXACT 1:1 horizontal match with `x`!
 *  - Vertically, we map all 256 Mercator scanlines via inverse Mercator latitude into
 *    the corresponding 1–2 NASA Trek equirectangular tiles and copy scanlines on an
 *    offscreen 256×256 canvas with an LRU decoded-bitmap cache.
 *
 * Result: 100% free, zero-API-key, zero-watermark, geodetically accurate 3D Moon & 3D Mars
 * globes straight from official NASA JPL tile servers!
 */

const TILE_SIZE = 256;
const RAD2DEG = 180 / Math.PI;
const BITMAP_CACHE_MAX = 180;

const bitmapCache = new Map(); // url -> Promise<ImageBitmap | null>
const resolvedExt = new Map(); // `${body}/${layer}` -> 'jpg' | 'png'

function mercatorYToLat(normY) {
  const n = Math.PI * (1 - 2 * normY);
  return Math.atan(Math.sinh(n)) * RAD2DEG;
}

function cacheGetOrFetch(url, signal) {
  if (bitmapCache.has(url)) {
    const val = bitmapCache.get(url);
    bitmapCache.delete(url);
    bitmapCache.set(url, val);
    return val;
  }

  const p = fetch(url, { mode: 'cors', signal })
    .then((res) => {
      if (!res.ok) return null;
      return res.blob();
    })
    .then((blob) => (blob ? createImageBitmap(blob) : null))
    .catch(() => null);

  bitmapCache.set(url, p);
  if (bitmapCache.size > BITMAP_CACHE_MAX) {
    const oldestKey = bitmapCache.keys().next().value;
    const oldest = bitmapCache.get(oldestKey);
    bitmapCache.delete(oldestKey);
    oldest?.then((bmp) => bmp?.close?.()).catch(() => {});
  }
  return p;
}

async function fetchNasaTrekTile(body, layer, ext, eqZ, eqX, eqY, signal) {
  const key = `${body}/${layer}`;
  const preferredExt = resolvedExt.get(key) || ext;
  const makeUrl = (e) =>
    `https://trek.nasa.gov/tiles/${body}/EQ/${layer}/1.0.0/default/default028mm/${eqZ}/${eqY}/${eqX}.${e}`;

  let bmp = await cacheGetOrFetch(makeUrl(preferredExt), signal);
  if (!bmp && !signal?.aborted) {
    const altExt = preferredExt === 'jpg' ? 'png' : 'jpg';
    bmp = await cacheGetOrFetch(makeUrl(altExt), signal);
    if (bmp) resolvedExt.set(key, altExt);
  }
  return bmp;
}

async function canvasToBuffer(canvas) {
  if (typeof canvas.convertToBlob === 'function') {
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.9 });
    return blob.arrayBuffer();
  }
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('Failed to encode planetary tile'));
        else blob.arrayBuffer().then(resolve, reject);
      },
      'image/jpeg',
      0.9
    );
  });
}

function createCanvas() {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(TILE_SIZE, TILE_SIZE);
  }
  const c = document.createElement('canvas');
  c.width = TILE_SIZE;
  c.height = TILE_SIZE;
  return c;
}

let registered = false;

export function registerPlanetaryProtocol(maplibregl) {
  if (registered || !maplibregl?.addProtocol) return;
  registered = true;

  maplibregl.addProtocol('nasa-trek', async (params, abortController) => {
    // Format: nasa-trek://{Body}/{Layer}/{ext}/{z}/{x}/{y}
    const raw = params.url.replace('nasa-trek://', '');
    const parts = raw.split('/');
    if (parts.length < 6) {
      throw new Error(`Invalid nasa-trek URL: ${params.url}`);
    }
    const [body, layer, ext, zStr, xStr, yStr] = parts;
    const z = Number(zStr);
    const x = Number(xStr);
    const y = Number(yStr);
    const signal = abortController?.signal;

    const canvas = createCanvas();
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = body === 'Mars' ? '#4a2112' : '#181a1e';
    ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);

    if (z === 0) {
      // Mercator z=0 spans 360° -> fetch both z=0 equirectangular hemispheres (0,0) & (1,0)
      const [left, right] = await Promise.all([
        fetchNasaTrekTile(body, layer, ext, 0, 0, 0, signal),
        fetchNasaTrekTile(body, layer, ext, 0, 1, 0, signal),
      ]);
      if (signal?.aborted) throw new Error('AbortError');

      for (let py = 0; py < TILE_SIZE; py++) {
        const lat = mercatorYToLat((py + 0.5) / TILE_SIZE);
        const sy = Math.max(0, Math.min(TILE_SIZE - 1, Math.floor(((90 - lat) / 180) * TILE_SIZE)));
        if (left) ctx.drawImage(left, 0, sy, left.width, 1, 0, py, 128, 1);
        if (right) ctx.drawImage(right, 0, sy, right.width, 1, 128, py, 128, 1);
      }

      const data = await canvasToBuffer(canvas);
      return { data };
    }

    // For z >= 1: eqZ = z - 1 has 2^z columns (1:1 horizontal match with x!) and 2^(z-1) rows
    const n = 1 << z;
    const eqZ = z - 1;
    const eqRows = 1 << eqZ;
    const eqX = ((x % n) + n) % n;

    const latTop = mercatorYToLat(y / n);
    const latBot = mercatorYToLat((y + 1) / n);
    const eqYMin = Math.max(0, Math.min(eqRows - 1, Math.floor(((90 - latTop) / 180) * eqRows)));
    const eqYMax = Math.max(0, Math.min(eqRows - 1, Math.floor(((90 - latBot) / 180) * eqRows)));

    const rowIndices = [];
    for (let r = eqYMin; r <= eqYMax; r++) rowIndices.push(r);

    const bitmaps = await Promise.all(
      rowIndices.map((r) => fetchNasaTrekTile(body, layer, ext, eqZ, eqX, r, signal))
    );
    if (signal?.aborted) throw new Error('AbortError');

    const byRow = new Map();
    rowIndices.forEach((r, idx) => {
      if (bitmaps[idx]) byRow.set(r, bitmaps[idx]);
    });

    for (let py = 0; py < TILE_SIZE; py++) {
      const lat = mercatorYToLat((y + (py + 0.5) / TILE_SIZE) / n);
      const globalPy = ((90 - lat) / 180) * eqRows * TILE_SIZE;
      const eqY = Math.max(0, Math.min(eqRows - 1, Math.floor(globalPy / TILE_SIZE)));
      const bmp = byRow.get(eqY);
      if (!bmp) continue;
      const localY = Math.max(
        0,
        Math.min(bmp.height - 1, Math.floor(((globalPy - eqY * TILE_SIZE) / TILE_SIZE) * bmp.height))
      );
      ctx.drawImage(bmp, 0, localY, bmp.width, 1, 0, py, TILE_SIZE, 1);
    }

    const data = await canvasToBuffer(canvas);
    return { data };
  });
}
