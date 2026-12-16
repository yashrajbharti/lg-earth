/**
 * Computes a GeoJSON Polygon covering Earth's real-time night hemisphere
 * from the current UTC solar declination & hour angle.
 */
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export function getSubsolarPoint(date = new Date()) {
  const startOfYear = Date.UTC(date.getUTCFullYear(), 0, 0);
  const dayOfYear = (date.getTime() - startOfYear) / 86400000;
  // Approximate solar declination in degrees
  const declination =
    -23.44 * Math.cos(((2 * Math.PI) / 365.24) * (dayOfYear + 10));

  const utcHours =
    date.getUTCHours() +
    date.getUTCMinutes() / 60 +
    date.getUTCSeconds() / 3600;
  // Subsolar longitude: 0° at 12:00 UTC, moving west 15°/hour
  let subsolarLng = (12 - utcHours) * 15;
  if (subsolarLng > 180) subsolarLng -= 360;
  if (subsolarLng < -180) subsolarLng += 360;

  return { lng: subsolarLng, lat: declination };
}

export function buildSolarTerminatorGeoJSON(date = new Date()) {
  const { lng: sunLng, lat: sunLat } = getSubsolarPoint(date);
  const declRad = sunLat * DEG2RAD;
  const tanDecl = Math.tan(declRad);

  const ring = [];
  const step = 4;

  // Compute terminator curve across -180..+180
  for (let lon = -180; lon <= 180; lon += step) {
    const haRad = (lon - sunLng) * DEG2RAD;
    let lat;
    if (Math.abs(tanDecl) < 1e-4) {
      lat = Math.cos(haRad) >= 0 ? -85 : 85;
    } else {
      lat = Math.atan(-Math.cos(haRad) / tanDecl) * RAD2DEG;
    }
    lat = Math.max(-85, Math.min(85, lat));
    ring.push([lon, lat]);
  }

  // Close polygon over the night pole (south pole if sun is north, north pole if sun is south)
  const nightPoleLat = sunLat >= 0 ? -85 : 85;
  ring.push([180, nightPoleLat]);
  ring.push([-180, nightPoleLat]);
  ring.push(ring[0]);

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { subsolarLng: sunLng, subsolarLat: sunLat },
        geometry: {
          type: 'Polygon',
          coordinates: [ring],
        },
      },
    ],
  };
}
