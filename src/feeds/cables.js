/**
 * Submarine fiber-optic cable network.
 * Tries TeleGeography's CORS-friendly GitHub GeoJSON first, falling back to
 * a rich bundled multi-waypoint global trunk backbone with zero CORS noise.
 */

const GITHUB_CABLE_URL =
  'https://raw.githubusercontent.com/telegeography/www.submarinecablemap.com/master/web/public/api/v3/cable/cable-geo.json';

const FALLBACK_CABLES = [
  // Transatlantic
  { id: 'marea', name: 'MAREA (Virginia Beach – Bilbao)', path: [[-75.9, 36.8], [-64, 38.2], [-50, 40.4], [-35, 42.1], [-18, 43.3], [-2.9, 43.3]] },
  { id: 'dunant', name: 'Dunant (Virginia Beach – Saint-Hilaire)', path: [[-75.9, 36.8], [-60, 39.8], [-44, 42.5], [-26, 45.2], [-10, 46.4], [-2.0, 46.7]] },
  { id: 'grace-hopper', name: 'Grace Hopper (NY – Bude – Bilbao)', path: [[-73.9, 40.6], [-58, 43.5], [-42, 46.8], [-24, 49.5], [-4.5, 50.8], [-2.9, 43.3]] },
  { id: 'havfrue', name: 'HAVFRUE / AEC-2 (NJ – Denmark – Norway)', path: [[-74.0, 40.2], [-56, 47.0], [-36, 53.5], [-16, 57.5], [2.0, 56.8], [8.2, 55.6]] },
  { id: 'apollo', name: 'Apollo North (NY – Cornwall, UK)', path: [[-73.2, 40.8], [-55, 44.8], [-35, 48.2], [-15, 50.0], [-4.6, 50.8]] },
  { id: 'ellalink', name: 'EllaLink (Fortaleza – Madeira – Sines)', path: [[-38.5, -3.7], [-32, 4.5], [-24, 15.5], [-17.0, 32.6], [-8.8, 37.9]] },
  { id: 'sacs', name: 'SACS (Fortaleza – Luanda)', path: [[-38.5, -3.7], [-25, -5.2], [-10, -7.0], [4, -8.1], [13.2, -8.8]] },
  // Europe – Africa (2Africa & WACS)
  { id: '2africa-w', name: '2Africa West (UK – Lisbon – Dakar – Lagos – Cape Town)', path: [[-4.5, 50.8], [-10.5, 43.0], [-9.2, 38.7], [-14.0, 27.5], [-17.4, 14.7], [-11.5, 4.5], [-4.0, 5.2], [3.4, 6.4], [8.5, -1.5], [13.2, -8.8], [14.5, -22.5], [18.4, -33.9]] },
  { id: 'wacs', name: 'WACS (Portugal – Canary – Ivory Coast – South Africa)', path: [[-9.2, 38.7], [-16.2, 28.1], [-18.8, 15.2], [-14.5, 4.0], [-4.0, 4.2], [4.5, 3.0], [11.5, -12.0], [15.8, -28.0], [18.4, -33.9]] },
  { id: '2africa-e', name: '2Africa East (Cape Town – Maputo – Mombasa – Djibouti – Suez)', path: [[18.4, -33.9], [28.0, -33.5], [32.6, -25.9], [40.5, -14.0], [39.6, -4.0], [48.0, 4.0], [51.5, 11.8], [43.3, 12.6], [39.0, 21.5], [32.5, 29.9]] },
  // Europe – Middle East – Asia
  { id: 'seamewe6', name: 'SEA-ME-WE 6 (Marseille – Suez – Mumbai – Singapore)', path: [[5.4, 43.3], [12.0, 38.0], [19.5, 35.0], [29.9, 31.2], [32.5, 29.9], [39.1, 21.5], [43.3, 12.6], [56.5, 20.5], [67.0, 24.5], [72.8, 19.0], [76.5, 8.2], [82.0, 6.5], [95.0, 6.2], [103.8, 1.3]] },
  { id: 'imewe', name: 'IMEWE (Marseille – Alexandria – Jeddah – Mumbai)', path: [[5.4, 43.3], [15.2, 36.2], [29.9, 31.2], [33.0, 28.5], [39.1, 21.5], [44.5, 12.4], [55.0, 17.5], [66.5, 22.8], [72.8, 19.0]] },
  { id: 'peace', name: 'PEACE (Marseille – Kenya – Karachi – Singapore)', path: [[5.4, 43.3], [16.5, 35.5], [32.3, 31.2], [43.3, 12.6], [49.0, 7.0], [39.6, -4.0], [55.5, 8.0], [67.0, 24.8], [76.0, 9.5], [92.0, 5.5], [103.8, 1.3]] },
  { id: 'blue-raman', name: 'Blue-Raman (Genoa – Aqaba – Oman – Mumbai)', path: [[8.9, 44.4], [15.0, 37.8], [26.0, 34.0], [34.9, 29.5], [41.0, 17.0], [45.0, 12.5], [58.5, 23.6], [72.8, 19.0]] },
  { id: 'safe', name: 'SAFE (Cape Town – Mauritius – Cochin – Penang)', path: [[18.4, -33.9], [32.0, -32.0], [57.5, -20.2], [68.0, -4.0], [76.2, 9.9], [86.0, 6.5], [100.3, 5.4]] },
  // Intra-Asia & Oceania
  { id: 'sjc2', name: 'SJC2 (Singapore – Hong Kong – Taipei – Tokyo)', path: [[103.8, 1.3], [108.5, 9.5], [114.2, 22.2], [121.8, 25.1], [129.0, 31.5], [139.8, 35.5]] },
  { id: 'apg', name: 'Asia Pacific Gateway (Singapore – Da Nang – Shanghai – Busan – Tokyo)', path: [[103.8, 1.3], [108.2, 16.0], [117.5, 23.5], [121.8, 31.0], [129.0, 35.1], [139.8, 35.5]] },
  { id: 'indigo', name: 'INDIGO (Singapore – Jakarta – Perth – Sydney)', path: [[103.8, 1.3], [106.8, -6.1], [110.0, -18.0], [115.8, -31.9], [132.0, -37.5], [151.2, -33.9]] },
  { id: 'asc', name: 'Australia-Singapore Cable (Perth – Christmas Island – Singapore)', path: [[115.8, -31.9], [108.0, -19.5], [105.6, -10.4], [103.8, 1.3]] },
  // Transpacific (split cleanly at ±180° to avoid antimeridian wrap lines)
  { id: 'faster-w', name: 'FASTER West (Chiba, Japan → Antimeridian)', path: [[140.4, 35.2], [154, 39.5], [168, 42.5], [179.9, 44.2]] },
  { id: 'faster-e', name: 'FASTER East (Antimeridian → Oregon)', path: [[-179.9, 44.2], [-164, 45.2], [-144, 44.8], [-124.0, 43.3]] },
  { id: 'jupiter-w', name: 'JUPITER West (Manila – Maruyama → Antimeridian)', path: [[122.9, 14.1], [132, 26.5], [139.9, 35.0], [158, 33.0], [179.9, 30.5]] },
  { id: 'jupiter-e', name: 'JUPITER East (Antimeridian → Los Angeles)', path: [[-179.9, 30.5], [-160, 31.2], [-140, 32.5], [-118.4, 33.9]] },
  { id: 'scn-w', name: 'Southern Cross NEXT West (Sydney – Auckland – Fiji → 180°)', path: [[151.2, -33.9], [164, -36.0], [174.7, -36.8], [178.4, -18.1], [179.9, -15.5]] },
  { id: 'scn-e', name: 'Southern Cross NEXT East (180° – Hawaii – Los Angeles)', path: [[-179.9, -15.5], [-168, 2.0], [-157.8, 21.3], [-138, 28.5], [-118.4, 33.9]] },
  // Americas
  { id: 'curie', name: 'Curie (Los Angeles – Panama – Valparaiso)', path: [[-118.4, 33.9], [-110.0, 20.0], [-95.0, 10.0], [-81.0, 7.5], [-81.5, -6.0], [-76.0, -18.0], [-71.6, -33.0]] },
  { id: 'sam1', name: 'SAm-1 (Miami – San Juan – Fortaleza – Rio – Buenos Aires)', path: [[-80.1, 25.7], [-66.1, 18.4], [-52.0, 8.0], [-38.5, -3.7], [-38.0, -14.5], [-43.1, -22.9], [-51.0, -31.0], [-58.4, -34.6]] },
  { id: 'monet', name: 'Monet (Boca Raton – Fortaleza – Santos)', path: [[-80.0, 26.3], [-64.0, 20.5], [-48.0, 9.5], [-38.5, -3.7], [-36.5, -13.0], [-46.3, -23.9]] },
  { id: 'firmina', name: 'Firmina (Myrtle Beach – Punta del Este – Las Toninas)', path: [[-78.9, 33.7], [-62.0, 22.0], [-44.0, 4.0], [-34.0, -12.0], [-42.0, -25.0], [-54.9, -34.9], [-56.7, -36.5]] },
];

function flattenGeoJSON(geojson) {
  const paths = [];
  for (const feat of geojson.features || []) {
    const props = feat.properties || {};
    const name = props.name || props.id || 'Submarine Cable';
    const id = props.id || name;
    const geom = feat.geometry;
    if (!geom) continue;

    if (geom.type === 'LineString' && geom.coordinates?.length >= 2) {
      paths.push({ type: 'cable', id: `${id}-0`, name, path: geom.coordinates });
    } else if (geom.type === 'MultiLineString' && geom.coordinates?.length) {
      geom.coordinates.forEach((line, idx) => {
        if (line?.length >= 2) {
          paths.push({ type: 'cable', id: `${id}-${idx}`, name, path: line });
        }
      });
    }
  }
  return paths;
}

function subdivideLine(coords, maxStepDeg = 4) {
  if (!coords || coords.length < 2) return coords || [];
  const out = [coords[0]];
  for (let i = 1; i < coords.length; i++) {
    const [x1, y1] = coords[i - 1];
    const [x2, y2] = coords[i];
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(1, Math.ceil(dist / maxStepDeg));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      out.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]);
    }
  }
  return out;
}

export function cablesToGeoJSON(items) {
  return {
    type: 'FeatureCollection',
    features: items.map((c) => ({
      type: 'Feature',
      properties: { id: c.id, name: c.name },
      geometry: {
        type: 'LineString',
        coordinates: subdivideLine(c.path, 4),
      },
    })),
  };
}

export function getFallbackCables() {
  return FALLBACK_CABLES.map((c) => ({ ...c, type: 'cable' }));
}

export async function fetchSubmarineCables() {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(GITHUB_CABLE_URL, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const geojson = await res.json();
      const items = flattenGeoJSON(geojson);
      if (items.length > 50) {
        return { status: 'live', items };
      }
    }
  } catch {
    // Graceful fallback to bundled trunk backbone
  }

  return {
    status: 'sim',
    items: getFallbackCables(),
  };
}
