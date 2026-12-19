/**
 * 100% Free, Tokenless Street-Level Imagery Client for LG Web.
 *
 * Primary:  Panoramax Federated STAC API (https://api.panoramax.xyz/api)
 *           - MIT open source, ZERO API key, true 360° equirectangular panoramas,
 *             vector coverage tiles (`sequences` + `pictures`), sequence prev/next walking.
 *           - Runs `place_position` + sequence + tight `bbox` searches IN PARALLEL with
 *             strict AbortSignal & timeout budgets so drops resolve fast and accurately!
 * Fallback: KartaView Public API v2.0 (https://api.kartaview.org/2.0/photo/)
 *           - Open source crowdsourced street imagery, ZERO API key for public reads.
 */

export const PANORAMAX_API_BASE = 'https://api.panoramax.xyz/api';
export const PANORAMAX_MVT_TILES = 'https://api.panoramax.xyz/api/map/{z}/{x}/{y}.mvt';

const MAX_SNAP_DISTANCE_M = 350;

export function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLng = (lng2 - lng1) * toRad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function fetchJsonWithTimeout(url, { timeoutMs = 4000, signal = null } = {}) {
  if (signal?.aborted) return null;
  const ctrl = new AbortController();
  const onAbort = () => ctrl.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { Accept: 'application/geo+json, application/json' },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

function normalizePanoramaxFeature(feat) {
  if (!feat || !feat.geometry?.coordinates) return null;
  const props = feat.properties || {};
  const assets = feat.assets || {};
  const coords = feat.geometry.coordinates;
  const lng = Number(coords[0]);
  const lat = Number(coords[1]);
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;

  const links = Array.isArray(feat.links) ? feat.links : [];

  const fov =
    Number(props['pers:interior_orientation']?.field_of_view) ||
    Number(props.field_of_view) ||
    0;
  const is360 = fov >= 300 || props['geovisio:image_type'] === 'equirectangular';

  // Ordered fallback URLs (SD 2048px -> thumb -> HD -> visual)
  const urls = Array.from(
    new Set(
      [assets.sd?.href, assets.thumb?.href, assets.hd?.href, assets.visual?.href].filter(
        (u) => typeof u === 'string' && u.startsWith('http')
      )
    )
  );
  if (!urls.length) return null;

  const nextLink = links.find((l) => l.rel === 'next' && l.href);
  const prevLink = links.find((l) => l.rel === 'prev' && l.href);
  const selfLink = links.find((l) => l.rel === 'self' && l.href);

  const heading = Number.isFinite(Number(props['view:azimuth']))
    ? Number(props['view:azimuth'])
    : Number.isFinite(Number(props['exif:GPSImgDirection']))
    ? Number(props['exif:GPSImgDirection'])
    : 0;

  const rawDate = props.datetime || props.created || '';
  const captureDate = rawDate ? String(rawDate).slice(0, 10) : '';
  const producer =
    (Array.isArray(props.providers) && props.providers[0]?.name) ||
    props['geovisio:producer'] ||
    'Panoramax Community';

  return {
    active: true,
    id: String(feat.id),
    collection: feat.collection || '',
    provider: 'Panoramax',
    producer,
    imageUrl: urls[0],
    fallbackUrls: urls.slice(1),
    thumbUrl: assets.thumb?.href || urls[0],
    is360,
    lng,
    lat,
    heading,
    captureDate,
    nextHref: nextLink?.href || null,
    prevHref: prevLink?.href || null,
    selfHref: selfLink?.href || null,
    yaw: 0,
    pitch: 0,
    fov: 72,
  };
}

export async function fetchPanoramaxItemByHref(href, { timeoutMs = 4500, signal = null } = {}) {
  if (!href) return null;
  const json = await fetchJsonWithTimeout(href, { timeoutMs, signal });
  if (!json) return null;
  if (json.type === 'Feature') return normalizePanoramaxFeature(json);
  if (Array.isArray(json.features) && json.features.length) {
    return normalizePanoramaxFeature(json.features[0]);
  }
  return null;
}

export async function fetchPanoramaxById(pictureId, opts = {}) {
  if (!pictureId) return null;
  const url = `${PANORAMAX_API_BASE}/search?ids=${encodeURIComponent(pictureId)}&limit=1`;
  return fetchPanoramaxItemByHref(url, opts);
}

function rankCandidates(items, targetLng, targetLat, maxDistM = MAX_SNAP_DISTANCE_M) {
  const byId = new Map();
  for (const item of items) {
    if (!item || byId.has(item.id)) continue;
    const dist = haversineMeters(targetLat, targetLng, item.lat, item.lng);
    if (dist <= maxDistM) {
      byId.set(item.id, { ...item, distanceM: Math.round(dist) });
    }
  }
  const list = Array.from(byId.values());
  // Strongly prefer true 360° panoramas on the same block (-80m effective bonus)
  // while keeping drops strictly within MAX_SNAP_DISTANCE_M!
  list.sort((a, b) => {
    const scoreA = a.distanceM - (a.is360 ? 80 : 0);
    const scoreB = b.distanceM - (b.is360 ? 80 : 0);
    return scoreA - scoreB;
  });
  return list;
}

async function searchPanoramaxParallel(lng, lat, { collectionId = null, signal = null } = {}) {
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const makeBbox = (dLat) => {
    const dLng = dLat / cosLat;
    return [
      (lng - dLng).toFixed(6),
      (lat - dLat).toFixed(6),
      (lng + dLng).toFixed(6),
      (lat + dLat).toFixed(6),
    ].join(',');
  };

  const pos = `${lng.toFixed(6)},${lat.toFixed(6)}`;
  const urls = [
    `${PANORAMAX_API_BASE}/search?place_position=${pos}&place_distance=0-75&place_fov_tolerance=180&limit=20`,
    `${PANORAMAX_API_BASE}/search?bbox=${makeBbox(0.0014)}&limit=45`,
  ];
  if (collectionId) {
    urls.unshift(
      `${PANORAMAX_API_BASE}/search?collections=${encodeURIComponent(collectionId)}&bbox=${makeBbox(
        0.0014
      )}&limit=30`
    );
  }

  const responses = await Promise.all(
    urls.map((u) => fetchJsonWithTimeout(u, { timeoutMs: 3800, signal }))
  );

  const collected = [];
  for (const fc of responses) {
    if (Array.isArray(fc?.features)) {
      for (const f of fc.features) {
        const norm = normalizePanoramaxFeature(f);
        if (norm) collected.push(norm);
      }
    }
  }

  return rankCandidates(collected, lng, lat, MAX_SNAP_DISTANCE_M).slice(0, 5);
}

async function searchKartaViewFallback(lng, lat, { signal = null } = {}) {
  const json = await fetchJsonWithTimeout(
    `https://api.kartaview.org/2.0/photo/?lat=${lat.toFixed(6)}&lng=${lng.toFixed(
      6
    )}&radius=280&itemsPerPage=12`,
    { timeoutMs: 3200, signal }
  );
  const rows = json?.result?.data;
  if (!Array.isArray(rows) || !rows.length) return [];

  const collected = [];
  for (const r of rows) {
    const rLat = Number(r.lat);
    const rLng = Number(r.lng);
    const urls = Array.from(
      new Set(
        [r.fileurlProc, r.fileurlLTh, r.fileurlTh].filter(
          (u) => typeof u === 'string' && u.startsWith('http')
        )
      )
    );
    if (!urls.length || !Number.isFinite(rLat) || !Number.isFinite(rLng)) continue;
    collected.push({
      active: true,
      id: `kv-${r.id}`,
      collection: String(r.sequenceId || ''),
      provider: 'KartaView',
      producer: 'KartaView Community',
      imageUrl: urls[0],
      fallbackUrls: urls.slice(1),
      thumbUrl: r.fileurlTh || urls[0],
      is360: Number(r.fieldOfView) >= 300 || String(r.fieldOfView) === '360',
      lng: rLng,
      lat: rLat,
      heading: Number(r.heading) || 0,
      captureDate: r.shotDate ? String(r.shotDate).slice(0, 10) : '',
      nextHref: null,
      prevHref: null,
      selfHref: null,
      yaw: 0,
      pitch: 0,
      fov: 72,
    });
  }
  return rankCandidates(collected, lng, lat, MAX_SNAP_DISTANCE_M).slice(0, 3);
}

/**
 * Fast, parallel, AbortSignal-cancellable lookup returning top ranked nearby candidates (<= 350m).
 */
export async function findStreetViewCandidates(
  lng,
  lat,
  { pictureId = null, collectionId = null, signal = null } = {}
) {
  if (signal?.aborted) return [];
  const candidates = [];

  if (pictureId) {
    const [direct, nearby] = await Promise.all([
      fetchPanoramaxById(pictureId, { timeoutMs: 3500, signal }),
      searchPanoramaxParallel(lng, lat, { collectionId, signal }),
    ]);
    if (direct) {
      candidates.push({
        ...direct,
        distanceM: Math.round(haversineMeters(lat, lng, direct.lat, direct.lng)),
      });
    }
    for (const c of nearby) {
      if (!candidates.some((x) => x.id === c.id)) candidates.push(c);
    }
  } else {
    const pnx = await searchPanoramaxParallel(lng, lat, { collectionId, signal });
    candidates.push(...pnx);
  }

  if (!candidates.length && !signal?.aborted) {
    const kv = await searchKartaViewFallback(lng, lat, { signal });
    candidates.push(...kv);
  }

  return candidates.slice(0, 4);
}
