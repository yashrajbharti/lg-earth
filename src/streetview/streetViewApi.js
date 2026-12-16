/**
 * 100% Free, Tokenless Street-Level Imagery Client for LG Web.
 *
 * Primary:  Panoramax Federated STAC API (https://api.panoramax.xyz/api)
 *           - MIT open source, ZERO API key, true 360° equirectangular panoramas,
 *             vector coverage tiles (`sequences` + `pictures`), sequence prev/next walking.
 *           - Uses `place_position` + `place_distance` nearest-point spatial queries AND
 *             exact picture/sequence matching so Pegman drops EXACTLY where released!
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

async function fetchJsonWithTimeout(url, timeoutMs = 5500) {
  const ctrl = new AbortController();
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

  // Ordered fallback URLs for this picture (SD 2048px -> HD -> visual -> thumb)
  const urls = Array.from(
    new Set(
      [assets.sd?.href, assets.hd?.href, assets.visual?.href, assets.thumb?.href].filter(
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

export async function fetchPanoramaxItemByHref(href) {
  if (!href) return null;
  const json = await fetchJsonWithTimeout(href, 6000);
  if (!json) return null;
  if (json.type === 'Feature') return normalizePanoramaxFeature(json);
  if (Array.isArray(json.features) && json.features.length) {
    return normalizePanoramaxFeature(json.features[0]);
  }
  return null;
}

export async function fetchPanoramaxById(pictureId) {
  if (!pictureId) return null;
  const url = `${PANORAMAX_API_BASE}/search?ids=${encodeURIComponent(pictureId)}&limit=1`;
  return fetchPanoramaxItemByHref(url);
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
  // Rank strictly by distance, with a modest bonus (-22m effective) for true 360° panoramas
  // so we never jump across the city just for a 360° shot!
  list.sort((a, b) => {
    const scoreA = a.distanceM - (a.is360 ? 22 : 0);
    const scoreB = b.distanceM - (b.is360 ? 22 : 0);
    return scoreA - scoreB;
  });
  return list;
}

/**
 * Query Panoramax using exact `place_position` nearest-point search first,
 * exact `collections` if dropped on a blue sequence road, and tight `bbox` fallback.
 */
async function searchPanoramaxCandidates(lng, lat, { collectionId = null } = {}) {
  const collected = [];
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));

  // 1. If dropped directly on a rendered blue sequence line, search THAT exact sequence first!
  if (collectionId) {
    const dLat = 0.0012; // ~130m tight box along the sequence
    const dLng = dLat / cosLat;
    const bbox = [
      (lng - dLng).toFixed(6),
      (lat - dLat).toFixed(6),
      (lng + dLng).toFixed(6),
      (lat + dLat).toFixed(6),
    ].join(',');
    const seqFc = await fetchJsonWithTimeout(
      `${PANORAMAX_API_BASE}/search?collections=${encodeURIComponent(collectionId)}&bbox=${bbox}&limit=40`
    );
    if (Array.isArray(seqFc?.features)) {
      for (const f of seqFc.features) {
        const norm = normalizePanoramaxFeature(f);
        if (norm) collected.push(norm);
      }
    }
  }

  // 2. Panoramax nearest-point spatial search (`place_position` + `place_distance`)
  if (collected.length < 3) {
    const pos = `${lng.toFixed(6)},${lat.toFixed(6)}`;
    const nearFc = await fetchJsonWithTimeout(
      `${PANORAMAX_API_BASE}/search?place_position=${pos}&place_distance=0-60&place_fov_tolerance=180&limit=20`
    );
    if (Array.isArray(nearFc?.features)) {
      for (const f of nearFc.features) {
        const norm = normalizePanoramaxFeature(f);
        if (norm) collected.push(norm);
      }
    }
  }

  // 3. Tight bbox fallback (~65m then ~220m, never jumping 1km+ away!)
  if (collected.length < 3) {
    for (const dLat of [0.00055, 0.002]) {
      const dLng = dLat / cosLat;
      const bbox = [
        (lng - dLng).toFixed(6),
        (lat - dLat).toFixed(6),
        (lng + dLng).toFixed(6),
        (lat + dLat).toFixed(6),
      ].join(',');
      const fc = await fetchJsonWithTimeout(
        `${PANORAMAX_API_BASE}/search?bbox=${bbox}&limit=60`
      );
      if (Array.isArray(fc?.features)) {
        for (const f of fc.features) {
          const norm = normalizePanoramaxFeature(f);
          if (norm) collected.push(norm);
        }
      }
      if (rankCandidates(collected, lng, lat, 260).length >= 3) break;
    }
  }

  return rankCandidates(collected, lng, lat, MAX_SNAP_DISTANCE_M).slice(0, 6);
}

/**
 * Tokenless KartaView public read fallback (`https://api.kartaview.org/2.0/photo/`).
 */
async function searchKartaViewCandidates(lng, lat) {
  const collected = [];
  for (const radius of [120, 320]) {
    const json = await fetchJsonWithTimeout(
      `https://api.kartaview.org/2.0/photo/?lat=${lat.toFixed(6)}&lng=${lng.toFixed(
        6
      )}&radius=${radius}&itemsPerPage=15`,
      4500
    );
    const rows = json?.result?.data;
    if (!Array.isArray(rows) || !rows.length) continue;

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
    if (collected.length >= 3) break;
  }

  return rankCandidates(collected, lng, lat, MAX_SNAP_DISTANCE_M).slice(0, 4);
}

/**
 * Returns an ordered list of up to 8 nearest street-level candidates within 350m
 * so the viewer can seamlessly roll over to the next candidate if any remote image fails.
 */
export async function findStreetViewCandidates(lng, lat, { pictureId = null, collectionId = null } = {}) {
  const candidates = [];

  if (pictureId) {
    const direct = await fetchPanoramaxById(pictureId);
    if (direct) {
      candidates.push({
        ...direct,
        distanceM: Math.round(haversineMeters(lat, lng, direct.lat, direct.lng)),
      });
    }
  }

  const pnx = await searchPanoramaxCandidates(lng, lat, { collectionId });
  for (const c of pnx) {
    if (!candidates.some((x) => x.id === c.id)) candidates.push(c);
  }

  // Only query KartaView if Panoramax has sparse or zero coverage nearby
  if (candidates.length < 2) {
    const kv = await searchKartaViewCandidates(lng, lat);
    for (const c of kv) {
      if (!candidates.some((x) => x.id === c.id)) candidates.push(c);
    }
  }

  return candidates.slice(0, 8);
}

export async function findNearestStreetView(lng, lat, opts = {}) {
  const list = await findStreetViewCandidates(lng, lat, opts);
  return list[0] || null;
}
