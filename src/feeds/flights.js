/**
 * Global ADS-B Flight Tracking via keyless CORS-enabled `adsb.lol` global hub rings,
 * with smooth 60 FPS dead-reckoning interpolation and global corridor fallback.
 */

const DEG2RAD = Math.PI / 180;

// Sample 4 major aviation regions via keyless CORS-enabled adsb.lol v2 point API
const ADSB_REGIONS = [
  { lat: 49.5, lon: 6.0, distNm: 250 },   // Western Europe
  { lat: 40.5, lon: -75.0, distNm: 250 }, // US Northeast Corridor
  { lat: 34.0, lon: -118.0, distNm: 250 },// US West Coast
  { lat: 35.5, lon: 139.5, distNm: 250 }, // Tokyo / East Asia
];

const MAJOR_HUBS = [
  ['JFK', -73.78, 40.64], ['LAX', -118.41, 33.94], ['ORD', -87.90, 41.97],
  ['MIA', -80.29, 25.79], ['YVR', -123.18, 49.19], ['GRU', -46.47, -23.43],
  ['LHR', -0.45, 51.47], ['CDG', 2.55, 49.01], ['FRA', 8.57, 50.03],
  ['MAD', -3.57, 40.48], ['IST', 28.75, 41.28], ['DXB', 55.36, 25.25],
  ['DOH', 51.61, 25.27], ['DEL', 77.10, 28.56], ['BOM', 72.87, 19.09],
  ['SIN', 103.99, 1.36], ['HKG', 113.92, 22.31], ['HND', 139.78, 35.55],
  ['ICN', 126.44, 37.46], ['SYD', 151.18, -33.95], ['JNB', 28.24, -26.14],
  ['CAI', 31.41, 30.12], ['SFO', -122.38, 37.62], ['AMS', 4.77, 52.31],
];

const CORRIDORS = [
  [0, 6], [0, 7], [0, 8], [0, 1], [0, 3], [0, 5], [1, 17], [1, 18], [1, 19],
  [2, 6], [2, 8], [6, 11], [6, 15], [6, 13], [6, 20], [7, 11], [7, 17], [8, 13],
  [8, 15], [10, 11], [10, 13], [11, 13], [11, 14], [11, 15], [11, 19], [12, 6],
  [13, 15], [13, 17], [15, 17], [15, 19], [16, 17], [16, 22], [17, 22], [23, 0],
  [9, 5], [7, 21], [21, 20], [3, 5], [4, 17], [14, 15],
];

function computeHeading(lng1, lat1, lng2, lat2) {
  const φ1 = lat1 * DEG2RAD;
  const φ2 = lat2 * DEG2RAD;
  const Δλ = (lng2 - lng1) * DEG2RAD;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function buildFallbackFlights() {
  const airlines = ['UAL', 'DAL', 'BAW', 'AFR', 'DLH', 'UAE', 'QTR', 'SIA', 'ANA', 'JAL', 'AIC', 'THY', 'KLM', 'QFA', 'AAL'];
  const flights = [];
  const now = Date.now();
  let n = 0;

  for (const [aIdx, bIdx] of CORRIDORS) {
    const a = MAJOR_HUBS[aIdx];
    const b = MAJOR_HUBS[bIdx];
    const countPerRoute = 10;
    for (let i = 0; i < countPerRoute; i++) {
      const reverse = i % 2 === 1;
      const from = reverse ? b : a;
      const to = reverse ? a : b;
      const progress = ((i + 0.5) / countPerRoute + (n * 0.037)) % 1;
      let dLng = to[1] - from[1];
      if (dLng > 180) dLng -= 360;
      if (dLng < -180) dLng += 360;
      let lng = from[1] + dLng * progress + Math.sin(n * 3.1) * 0.8;
      if (lng > 180) lng -= 360;
      if (lng < -180) lng += 360;
      const lat = from[2] + (to[2] - from[2]) * progress + Math.cos(n * 2.3) * 0.6;
      const heading = computeHeading(lng, lat, to[1], to[2]);
      const callsign = `${airlines[n % airlines.length]}${100 + ((n * 37) % 890)}`;

      flights.push({
        type: 'flight',
        id: `sim-fl-${n}`,
        callsign,
        country: `${from[0]} → ${to[0]}`,
        baseLng: lng,
        baseLat: lat,
        lng,
        lat,
        altM: 9500 + ((n * 450) % 2800),
        velocityMs: 225 + ((n * 19) % 45),
        heading,
        fetchedAt: now,
      });
      n++;
    }
  }
  return flights;
}

export async function fetchFlights() {
  // Share 1 cached ADS-B snapshot across all synced tabs (prevents duplicate API requests)
  try {
    const cached = localStorage.getItem('panoglobe_flights_v2');
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Date.now() - parsed.ts < 60_000 && parsed.items?.length) {
        return { status: parsed.status, items: parsed.items };
      }
    }
  } catch {
    // Ignore storage access restrictions
  }

  const collected = new Map();
  const now = Date.now();

  // In Vite dev server use local CORS-free proxy; in static builds use zero-error corridor simulation
  if (import.meta.env.DEV) {
    await Promise.all(
      ADSB_REGIONS.map(async (r) => {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 6500);
          const url = `/proxy/adsb/v2/point/${r.lat}/${r.lon}/${r.distNm}`;
          const res = await fetch(url, { signal: controller.signal });
          clearTimeout(timer);
          if (!res.ok) return;
          const data = await res.json();
          for (const ac of data.ac || []) {
            if (ac.lat == null || ac.lon == null || ac.alt_baro === 'ground') continue;
            const id = ac.hex || `${ac.lat}-${ac.lon}`;
            if (collected.has(id)) continue;
            const altFt = Number(ac.alt_baro) || Number(ac.alt_geom) || 30000;
            const gsKts = Number(ac.gs) || 430;
            collected.set(id, {
              type: 'flight',
              id,
              callsign: (ac.flight || ac.r || ac.hex || 'AIRCRAFT').trim(),
              country: ac.t ? `TYPE ${ac.t}` : 'ADS-B LIVE',
              baseLng: ac.lon,
              baseLat: ac.lat,
              lng: ac.lon,
              lat: ac.lat,
              altM: Math.round(altFt * 0.3048),
              velocityMs: gsKts * 0.514444,
              heading: Number(ac.track) || 0,
              fetchedAt: now,
            });
          }
        } catch {
          // Proxy unavailable
        }
      })
    );
  }

  let result;
  if (collected.size >= 25) {
    result = { status: 'live', items: Array.from(collected.values()).slice(0, 1200) };
  } else {
    result = { status: 'sim', items: buildFallbackFlights() };
  }

  try {
    localStorage.setItem(
      'panoglobe_flights_v2',
      JSON.stringify({ ts: now, status: result.status, items: result.items })
    );
  } catch {
    // Ignore quota errors
  }

  return result;
}

export function advanceFlights(flights, nowMs = Date.now()) {
  if (!flights?.length) return [];

  const result = new Array(flights.length);
  for (let i = 0; i < flights.length; i++) {
    const f = flights[i];
    const dtSec = Math.min(1800, Math.max(0, (nowMs - f.fetchedAt) / 1000));
    const distM = f.velocityMs * dtSec;
    const hRad = f.heading * DEG2RAD;

    const dLat = (distM * Math.cos(hRad)) / 111320;
    const cosLat = Math.max(0.2, Math.cos(f.baseLat * DEG2RAD));
    const dLng = (distM * Math.sin(hRad)) / (111320 * cosLat);

    let lat = f.baseLat + dLat;
    if (lat > 82) lat = 82 - (lat - 82);
    if (lat < -82) lat = -82 - (lat + 82);
    let lng = ((f.baseLng + dLng + 180) % 360 + 360) % 360 - 180;

    const trailDeg = 0.65;
    const tailLng = lng - Math.sin(hRad) * (trailDeg / Math.max(0.35, Math.cos(lat * DEG2RAD)));
    const tailLat = lat - Math.cos(hRad) * trailDeg;

    result[i] = {
      ...f,
      lng,
      lat,
      position: [lng, lat, Math.min(f.altM * 1.5, 22000)],
      tailPosition: [tailLng, tailLat, Math.min(f.altM * 1.5, 22000)],
    };
  }
  return result;
}
