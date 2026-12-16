/**
 * Live USGS 24-hour global earthquake feed (CORS-enabled, zero API key)
 * with graceful fallback if offline.
 */
const USGS_URL =
  'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson';

const FALLBACK_QUAKES = [
  { id: 'sim-q1', lng: 142.3, lat: 38.1, depthKm: 34, mag: 5.7, place: 'Off the east coast of Honshu, Japan', time: Date.now() - 1800000 },
  { id: 'sim-q2', lng: 142.8, lat: 27.4, depthKm: 420, mag: 5.4, place: 'Bonin Islands, Japan region', time: Date.now() - 3600000 },
  { id: 'sim-q3', lng: -71.5, lat: -30.2, depthKm: 48, mag: 5.1, place: 'Coquimbo, Chile', time: Date.now() - 5400000 },
  { id: 'sim-q4', lng: 126.9, lat: 1.8, depthKm: 61, mag: 4.9, place: 'Molucca Sea, Indonesia', time: Date.now() - 7200000 },
  { id: 'sim-q5', lng: -175.4, lat: -21.2, depthKm: 190, mag: 5.3, place: 'Tonga region', time: Date.now() - 9000000 },
  { id: 'sim-q6', lng: 25.4, lat: 36.4, depthKm: 14, mag: 4.5, place: 'Dodecanese Islands, Greece', time: Date.now() - 10800000 },
  { id: 'sim-q7', lng: -151.8, lat: 60.5, depthKm: 52, mag: 4.3, place: 'Southern Alaska', time: Date.now() - 12600000 },
  { id: 'sim-q8', lng: 75.2, lat: 41.3, depthKm: 18, mag: 4.7, place: 'Kyrgyzstan', time: Date.now() - 14400000 },
  { id: 'sim-q9', lng: -116.4, lat: 33.9, depthKm: 11, mag: 3.8, place: 'Southern California', time: Date.now() - 16200000 },
  { id: 'sim-q10', lng: 174.1, lat: -41.5, depthKm: 28, mag: 4.6, place: 'Cook Strait, New Zealand', time: Date.now() - 18000000 },
  { id: 'sim-q11', lng: -99.8, lat: 16.9, depthKm: 22, mag: 4.8, place: 'Guerrero, Mexico', time: Date.now() - 19800000 },
  { id: 'sim-q12', lng: 121.6, lat: 23.8, depthKm: 19, mag: 5.0, place: 'Hualien, Taiwan', time: Date.now() - 21600000 },
];

export async function fetchEarthquakes() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    const res = await fetch(USGS_URL, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const geojson = await res.json();

    const items = (geojson.features || [])
      .filter((f) => f?.geometry?.coordinates && (f.properties?.mag ?? 0) >= 1.8)
      .map((f) => {
        const [lng, lat, depthKm = 10] = f.geometry.coordinates;
        return {
          type: 'earthquake',
          id: f.id,
          lng,
          lat,
          depthKm: Number(depthKm.toFixed(1)),
          mag: Number((f.properties.mag ?? 0).toFixed(1)),
          place: f.properties.place || 'Unknown seismic zone',
          time: f.properties.time || Date.now(),
          url: f.properties.url || '',
        };
      })
      .sort((a, b) => b.mag - a.mag)
      .slice(0, 350);

    return { status: 'live', items };
  } catch {
    return {
      status: 'sim',
      items: FALLBACK_QUAKES.map((q) => ({ ...q, type: 'earthquake' })),
    };
  }
}
