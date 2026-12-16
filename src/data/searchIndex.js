import gazetteer from './gazetteer.json';
import { PLANETS, PLANETARY_LANDMARKS } from '../map/planetaryData.js';

const KIND_ICONS = {
  capital: 'account_balance',
  city: 'location_city',
  country: 'public',
  region: 'map',
  landmark: 'tour',
  nature: 'landscape',
  space: 'rocket_launch',
};

function normalize(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

// Pre-index all Earth, Moon, and Mars entries once at startup for 0ms autocomplete
const INDEXED_PLACES = ['earth', 'moon', 'mars'].flatMap((planet) =>
  (gazetteer[planet] || []).map((entry) => {
    const nameNorm = normalize(entry.n);
    const subNorm = normalize(entry.s);
    const aliasesNorm = (entry.a || []).map(normalize);
    const words = `${nameNorm} ${aliasesNorm.join(' ')}`.split(/[\s·,/()-]+/).filter(Boolean);
    return {
      planet,
      name: entry.n,
      sub: entry.s,
      kind: entry.k || 'city',
      icon: KIND_ICONS[entry.k] || 'location_on',
      lat: entry.lat,
      lng: entry.lng,
      zoom: entry.z ?? (planet === 'earth' ? 12.5 : 6.0),
      pitch: entry.p ?? (planet === 'earth' ? 56 : 42),
      nameNorm,
      subNorm,
      aliasesNorm,
      words,
    };
  })
);

/**
 * Parse raw decimal or cardinal coordinates:
 *  - "28.613, -17.868"
 *  - "35.6852 139.7528"
 *  - "27.175N 78.042E" / "33.86° S, 151.21° E"
 */
export function parseCoordinatesQuery(query) {
  const q = query.trim();
  const cardinal = q.match(
    /^(\d+(?:\.\d+)?)\s*°?\s*([NSns])\s*[, ]\s*(\d+(?:\.\d+)?)\s*°?\s*([EWew])$/
  );
  if (cardinal) {
    const lat = Number(cardinal[1]) * (cardinal[2].toUpperCase() === 'S' ? -1 : 1);
    const lng = Number(cardinal[3]) * (cardinal[4].toUpperCase() === 'W' ? -1 : 1);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
  }

  const decimal = q.match(/^(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)$/);
  if (decimal) {
    const lat = Number(decimal[1]);
    const lng = Number(decimal[2]);
    if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
  }
  return null;
}

function scorePlace(place, qNorm, tokens, activePlanet) {
  let score = 0;

  if (place.nameNorm === qNorm) score = 120;
  else if (place.aliasesNorm.includes(qNorm)) score = 112;
  else if (place.nameNorm.startsWith(qNorm)) score = 96;
  else if (place.aliasesNorm.some((a) => a.startsWith(qNorm))) score = 88;
  else if (place.words.some((w) => w.startsWith(qNorm))) score = 78;
  else if (place.nameNorm.includes(qNorm)) score = 66;
  else if (place.aliasesNorm.some((a) => a.includes(qNorm))) score = 58;
  else if (place.subNorm.includes(qNorm)) score = 44;
  else if (tokens.length > 1) {
    // Multi-word query (e.g. "india taj", "mars rover", "apollo moon")
    const hay = `${place.nameNorm} ${place.subNorm} ${place.aliasesNorm.join(' ')} ${place.planet}`;
    if (tokens.every((t) => hay.includes(t))) {
      score = 52;
    }
  }

  if (!score) return 0;

  // Strongly prioritize active planet while still allowing cross-planet discoveries!
  if (place.planet === activePlanet) {
    score += 30;
  }

  // Slight boost for capitals/landmarks/cities over broad regions on tie
  if (place.kind === 'capital' || place.kind === 'landmark') score += 3;
  else if (place.kind === 'city' || place.kind === 'space') score += 2;

  return score;
}

/**
 * Instant 0ms offline search across KML placemarks, active presets,
 * planetary landmarks, and the open-source Earth/Moon/Mars JSON gazetteer.
 */
export function searchLocalPlaces({
  query,
  activePlanet = 'earth',
  presets = [],
  kmlDocs = [],
  limit = 8,
}) {
  const q = String(query || '').trim();
  if (!q) return [];

  // 1. Direct coordinate jump (decimal or N/S/E/W)
  const coords = parseCoordinatesQuery(q);
  if (coords) {
    const pLabel = PLANETS[activePlanet]?.label || 'Earth';
    return [
      {
        icon: 'my_location',
        title: `${coords.lat.toFixed(4)}°, ${coords.lng.toFixed(4)}°`,
        sub: `Fly to coordinates on ${pLabel}`,
        planet: activePlanet,
        target: {
          center: [coords.lng, coords.lat],
          zoom: activePlanet === 'earth' ? 12.2 : 6.0,
          pitch: 48,
          bearing: 0,
          projection: 'globe',
        },
      },
    ];
  }

  const qNorm = normalize(q);
  const tokens = qNorm.split(/\s+/).filter(Boolean);
  const results = [];
  const seen = new Set();

  const pushUnique = (item, score) => {
    const key = `${item.planet || activePlanet}:${normalize(item.title)}`;
    if (seen.has(key)) return;
    seen.add(key);
    results.push({ item, score });
  };

  // 2. Loaded KML placemarks (highest priority when matched)
  for (const doc of kmlDocs || []) {
    for (const pm of doc.placemarks || []) {
      const pn = normalize(pm.name);
      if (pn.includes(qNorm) && pm.lookAt) {
        pushUnique(
          {
            icon: 'pin_drop',
            title: pm.name,
            sub: `KML · ${doc.name}`,
            planet: activePlanet,
            target: pm.lookAt,
          },
          pn.startsWith(qNorm) ? 165 : 140
        );
      }
    }
  }

  // 3. Active planet presets (including dynamic ISS Live Track)
  for (const p of presets || []) {
    const ln = normalize(p.label);
    const sn = normalize(p.sub);
    if (ln.includes(qNorm) || sn.includes(qNorm)) {
      pushUnique(
        {
          icon: p.dynamic === 'iss' ? 'satellite_alt' : p.icon || 'travel_explore',
          title: p.label,
          sub: p.sub,
          planet: activePlanet,
          dynamic: p.dynamic,
          target: p,
        },
        ln.startsWith(qNorm) ? 158 : 126
      );
    }
  }

  // 4. Open-source Earth / Moon / Mars JSON gazetteer (supports cross-planet switching!)
  for (const place of INDEXED_PLACES) {
    const score = scorePlace(place, qNorm, tokens, activePlanet);
    if (!score) continue;
    const isOtherPlanet = place.planet !== activePlanet;
    const pLabel = PLANETS[place.planet]?.label || place.planet;
    const coordTag = `${Math.abs(place.lat).toFixed(1)}°${place.lat >= 0 ? 'N' : 'S'}, ${Math.abs(place.lng).toFixed(1)}°${place.lng >= 0 ? 'E' : 'W'}`;
    pushUnique(
      {
        icon: place.icon,
        title: place.name,
        sub: isOtherPlanet
          ? `${pLabel} · ${place.sub} · Switch & Fly`
          : `${place.sub} · ${coordTag}`,
        planet: place.planet,
        switchPlanet: isOtherPlanet ? place.planet : null,
        target: {
          center: [place.lng, place.lat],
          zoom: place.zoom,
          pitch: place.pitch,
          bearing: place.planet === 'earth' && place.zoom >= 13 ? 20 : 10,
          projection: 'globe',
        },
      },
      score
    );
  }

  // 5. Any extra Moon/Mars curated landmarks not already matched
  for (const body of ['moon', 'mars']) {
    for (const lm of PLANETARY_LANDMARKS[body] || []) {
      const ln = normalize(lm.name);
      const cn = normalize(lm.category);
      if (ln.includes(qNorm) || cn.includes(qNorm)) {
        const isOther = body !== activePlanet;
        pushUnique(
          {
            icon: 'place',
            title: lm.name,
            sub: isOther
              ? `${PLANETS[body].label} · ${lm.category} · Switch & Fly`
              : `${PLANETS[body].label} · ${lm.category}`,
            planet: body,
            switchPlanet: isOther ? body : null,
            target: {
              center: [lm.lng, lm.lat],
              zoom: 6.2,
              pitch: 44,
              bearing: 12,
              projection: 'globe',
            },
          },
          (body === activePlanet ? 90 : 60)
        );
      }
    }
  }

  results.sort((a, b) => b.score - a.score);
  return results.slice(0, limit).map((r) => r.item);
}

export function getGazetteerStats() {
  return {
    total: INDEXED_PLACES.length,
    earth: (gazetteer.earth || []).length,
    moon: (gazetteer.moon || []).length,
    mars: (gazetteer.mars || []).length,
  };
}
