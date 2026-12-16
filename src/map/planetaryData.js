/**
 * Curated Planetary Definitions, Fly-To Presets, Interactive Landmarks,
 * and Coordinate Graticules for Earth, Moon, and Mars.
 */

export const PLANETS = {
  earth: {
    id: 'earth',
    label: 'Earth',
    adjective: 'Earth',
    articleName: 'Earth',
    resetLabel: 'Whole Earth',
    icon: 'public',
    defaultTheme: 'blue-marble',
    searchPlaceholder: 'Search Earth',
    tab2Label: 'Feeds',
    layersTitle: 'Live Earth Feeds',
    layersBadge: 'GPU deck.gl',
    stylesTitle: 'Earth Map Styles',
    destTitle: 'Earth Destinations',
    telemetrySource: 'Feeds Ready',
    radiusKm: 6371,
    defaultCamera: { center: [8, 28], zoom: 2.35, pitch: 20, bearing: 0, projection: 'globe' },
    apiTestTarget: {
      label: 'FlyTo Tokyo',
      latitude: 35.6852,
      longitude: 139.7528,
      elevation: 5500,
      tilt: 64,
      bearing: 32,
    },
  },
  moon: {
    id: 'moon',
    label: 'Moon',
    adjective: 'Lunar',
    articleName: 'the Moon',
    resetLabel: 'Full Moon',
    icon: 'dark_mode',
    defaultTheme: 'moon-lro',
    elevationTheme: 'moon-lola',
    searchPlaceholder: 'Search Moon',
    tab2Label: 'Layers',
    layersTitle: 'Lunar Surface Layers',
    layersBadge: 'NASA LRO',
    stylesTitle: 'Lunar Map Styles',
    destTitle: 'Lunar Destinations',
    telemetrySource: 'NASA LRO Trek',
    radiusKm: 1737.4,
    defaultCamera: { center: [10, 12], zoom: 2.35, pitch: 18, bearing: 0, projection: 'globe' },
    apiTestTarget: {
      label: 'FlyTo Apollo 11',
      latitude: 0.674,
      longitude: 23.473,
      elevation: 240000,
      tilt: 42,
      bearing: 12,
    },
  },
  mars: {
    id: 'mars',
    label: 'Mars',
    adjective: 'Martian',
    articleName: 'Mars',
    resetLabel: 'Whole Mars',
    icon: 'brightness_7',
    defaultTheme: 'mars-viking',
    elevationTheme: 'mars-mola',
    searchPlaceholder: 'Search Mars',
    tab2Label: 'Layers',
    layersTitle: 'Martian Surface Layers',
    layersBadge: 'NASA Viking',
    stylesTitle: 'Mars Map Styles',
    destTitle: 'Mars Destinations',
    telemetrySource: 'NASA Mars Trek',
    radiusKm: 3389.5,
    defaultCamera: { center: [-78, 4], zoom: 2.35, pitch: 18, bearing: 0, projection: 'globe' },
    apiTestTarget: {
      label: 'FlyTo Olympus Mons',
      latitude: 18.65,
      longitude: -133.8,
      elevation: 450000,
      tilt: 48,
      bearing: 24,
    },
  },
};

export const MOON_PRESETS = [
  {
    id: 'moon-orbit',
    label: 'Full Moon',
    sub: 'Whole 3D Moon',
    icon: 'dark_mode',
    center: [10, 12],
    zoom: 2.35,
    pitch: 18,
    bearing: 0,
    projection: 'globe',
  },
  {
    id: 'apollo-11',
    label: 'Apollo 11',
    sub: 'Sea of Tranquility',
    icon: 'flag',
    center: [23.473, 0.674],
    zoom: 6.4,
    pitch: 42,
    bearing: 12,
    projection: 'globe',
  },
  {
    id: 'apollo-15',
    label: 'Apollo 15',
    sub: 'Hadley–Apennine',
    icon: 'flag',
    center: [3.634, 26.132],
    zoom: 6.4,
    pitch: 44,
    bearing: -10,
    projection: 'globe',
  },
  {
    id: 'apollo-17',
    label: 'Apollo 17',
    sub: 'Taurus–Littrow',
    icon: 'flag',
    center: [30.772, 20.191],
    zoom: 6.4,
    pitch: 44,
    bearing: 16,
    projection: 'globe',
  },
  {
    id: 'tycho',
    label: 'Tycho Crater',
    sub: '85 km Ray Crater',
    icon: 'adjust',
    center: [-11.36, -43.31],
    zoom: 6.2,
    pitch: 46,
    bearing: -15,
    projection: 'globe',
  },
  {
    id: 'copernicus',
    label: 'Copernicus',
    sub: '93 km Impact Basin',
    icon: 'adjust',
    center: [-20.08, 9.62],
    zoom: 6.2,
    pitch: 44,
    bearing: 18,
    projection: 'globe',
  },
  {
    id: 'chandrayaan-3',
    label: 'Chandrayaan-3',
    sub: 'Shiv Shakti South Pole',
    icon: 'rocket_launch',
    center: [32.32, -69.37],
    zoom: 6.0,
    pitch: 40,
    bearing: 0,
    projection: 'globe',
  },
  {
    id: 'mare-orientale',
    label: 'Mare Orientale',
    sub: '930 km Ring Basin',
    icon: 'trip_origin',
    center: [-92.8, -19.4],
    zoom: 4.8,
    pitch: 36,
    bearing: -10,
    projection: 'globe',
  },
];

export const MARS_PRESETS = [
  {
    id: 'mars-orbit',
    label: 'Whole Mars',
    sub: 'Full 3D Mars',
    icon: 'brightness_7',
    center: [-78, 4],
    zoom: 2.35,
    pitch: 18,
    bearing: 0,
    projection: 'globe',
  },
  {
    id: 'olympus-mons',
    label: 'Olympus Mons',
    sub: '21.9 km Shield Volcano',
    icon: 'volcano',
    center: [-133.8, 18.65],
    zoom: 5.5,
    pitch: 48,
    bearing: 24,
    projection: 'globe',
  },
  {
    id: 'valles-marineris',
    label: 'Valles Marineris',
    sub: '4,000 km Grand Canyon',
    icon: 'landscape',
    center: [-59.2, -13.9],
    zoom: 5.0,
    pitch: 46,
    bearing: -18,
    projection: 'globe',
  },
  {
    id: 'jezero',
    label: 'Jezero Crater',
    sub: 'Perseverance Rover',
    icon: 'rocket_launch',
    center: [77.58, 18.38],
    zoom: 6.4,
    pitch: 44,
    bearing: 15,
    projection: 'globe',
  },
  {
    id: 'gale-crater',
    label: 'Gale Crater',
    sub: 'Curiosity & Mt. Sharp',
    icon: 'flag',
    center: [137.8, -5.4],
    zoom: 6.2,
    pitch: 44,
    bearing: -20,
    projection: 'globe',
  },
  {
    id: 'hellas',
    label: 'Hellas Planitia',
    sub: '2,300 km Impact Basin',
    icon: 'trip_origin',
    center: [70.5, -42.4],
    zoom: 4.5,
    pitch: 38,
    bearing: 10,
    projection: 'globe',
  },
  {
    id: 'tharsis',
    label: 'Tharsis Montes',
    sub: 'Giant Volcano Chain',
    icon: 'volcano',
    center: [-112.9, 0.8],
    zoom: 4.8,
    pitch: 42,
    bearing: 22,
    projection: 'globe',
  },
  {
    id: 'syrtis-major',
    label: 'Syrtis Major',
    sub: 'Dark Basaltic Shield',
    icon: 'terrain',
    center: [69.5, 8.4],
    zoom: 4.8,
    pitch: 40,
    bearing: -12,
    projection: 'globe',
  },
];

export const PLANETARY_LANDMARKS = {
  moon: [
    {
      name: 'Apollo 11 · Tranquility Base',
      category: 'APOLLO MISSION',
      group: 'missions',
      lat: 0.674,
      lng: 23.473,
      color: '#60a5fa',
      desc: 'First crewed lunar landing site (Neil Armstrong & Buzz Aldrin, July 20, 1969) on the basaltic plains of Mare Tranquillitatis.',
      stats: { Mission: 'Apollo 11', Date: 'Jul 20, 1969', Region: 'Mare Tranquillitatis', Elevation: '-1.9 km' },
    },
    {
      name: 'Apollo 15 · Hadley–Apennine',
      category: 'APOLLO MISSION',
      group: 'missions',
      lat: 26.132,
      lng: 3.634,
      color: '#60a5fa',
      desc: 'First mission to deploy the Lunar Roving Vehicle, exploring Hadley Rille beside the 4.5 km Mons Hadley peaks.',
      stats: { Mission: 'Apollo 15', Date: 'Jul 30, 1971', Region: 'Palus Putredinis', Rover: 'LRV-1 (27.9 km)' },
    },
    {
      name: 'Apollo 17 · Taurus–Littrow',
      category: 'APOLLO MISSION',
      group: 'missions',
      lat: 20.191,
      lng: 30.772,
      color: '#60a5fa',
      desc: 'Most recent human mission to the Moon, featuring geologist Harrison Schmitt and 110 kg of lunar samples.',
      stats: { Mission: 'Apollo 17', Date: 'Dec 11, 1972', Region: 'Taurus–Littrow', Samples: '110.5 kg' },
    },
    {
      name: 'Chandrayaan-3 · Shiv Shakti',
      category: 'LUNAR LANDER',
      group: 'missions',
      lat: -69.373,
      lng: 32.319,
      color: '#34d399',
      desc: 'ISRO Vikram lander & Pragyan rover — humanity’s first soft landing in the lunar south polar region.',
      stats: { Mission: 'Chandrayaan-3', Date: 'Aug 23, 2023', Agency: 'ISRO', Region: 'South Polar Highlands' },
    },
    {
      name: 'Tycho Crater',
      category: 'IMPACT CRATER',
      group: 'geology',
      lat: -43.31,
      lng: -11.36,
      color: '#f8fafc',
      desc: 'Prominent 85 km-wide young impact crater (~108 Myr old) surrounded by dramatic bright ejecta rays spanning 1,500 km.',
      stats: { Diameter: '85 km', Depth: '4.8 km', Age: '~108 Myr', CentralPeak: '2.0 km' },
    },
    {
      name: 'Copernicus Crater',
      category: 'IMPACT CRATER',
      group: 'geology',
      lat: 9.62,
      lng: -20.08,
      color: '#f8fafc',
      desc: 'Iconic 93 km terraced crater in eastern Oceanus Procellarum with towering central mountain peaks.',
      stats: { Diameter: '93 km', Depth: '3.8 km', Age: '~800 Myr', Region: 'Oceanus Procellarum' },
    },
    {
      name: 'Mare Orientale',
      category: 'IMPACT BASIN',
      group: 'geology',
      lat: -19.4,
      lng: -92.8,
      color: '#a8c7fa',
      desc: 'Spectacular 930 km bullseye multi-ring impact basin straddling the Moon’s western limb.',
      stats: { Diameter: '930 km', Rings: '3 Concentric', Age: '~3.8 Gyr', Type: 'Multi-Ring Basin' },
    },
    {
      name: 'Mare Imbrium',
      category: 'LUNAR MARE',
      group: 'geology',
      lat: 32.8,
      lng: -15.6,
      color: '#93c5fd',
      desc: 'Sea of Showers — one of the largest basalt-flooded impact basins on the nearside Moon.',
      stats: { Diameter: '1,145 km', Type: 'Basalt Mare', Border: 'Montes Apenninus', Age: '~3.85 Gyr' },
    },
    {
      name: 'Aristarchus Plateau',
      category: 'VOLCANIC PLATEAU',
      group: 'geology',
      lat: 23.7,
      lng: -47.4,
      color: '#fde047',
      desc: 'Brightest large geological formation on the Moon, home to Vallis Schröteri — the largest sinuous volcanic rille.',
      stats: { Crater: '40 km', Rille: 'Vallis Schröteri', Albedo: 'Highest Nearside', Type: 'Volcanic Complex' },
    },
  ],

  mars: [
    {
      name: 'Olympus Mons',
      category: 'SHIELD VOLCANO',
      group: 'geology',
      lat: 18.65,
      lng: -133.8,
      color: '#fb923c',
      desc: 'Largest volcano in the Solar System — nearly 22 km high (2.5× Mount Everest) and 600 km across.',
      stats: { Height: '21.9 km', Width: '600 km', Caldera: '85 × 60 km', Region: 'Tharsis' },
    },
    {
      name: 'Valles Marineris',
      category: 'CANYON SYSTEM',
      group: 'geology',
      lat: -13.9,
      lng: -59.2,
      color: '#f97316',
      desc: 'Colossal tectonic rift valley stretching over 4,000 km across the Martian equator and plunging up to 7 km deep.',
      stats: { Length: '4,000 km', MaxDepth: '7 km', MaxWidth: '200 km', Origin: 'Tectonic Rift' },
    },
    {
      name: 'Jezero Crater · Perseverance',
      category: 'MARS ROVER',
      group: 'missions',
      lat: 18.38,
      lng: 77.58,
      color: '#34d399',
      desc: '45 km ancient lakebed and river delta explored by NASA’s Perseverance rover and the Ingenuity Mars Helicopter.',
      stats: { Mission: 'Mars 2020', Landed: 'Feb 18, 2021', Diameter: '45 km', Feature: 'Ancient River Delta' },
    },
    {
      name: 'Gale Crater · Curiosity',
      category: 'MARS ROVER',
      group: 'missions',
      lat: -5.4,
      lng: 137.8,
      color: '#34d399',
      desc: '154 km impact crater containing Mount Sharp (Aeolis Mons), a 5.5 km layered mountain preserving ancient watery climates.',
      stats: { Mission: 'MSL Curiosity', Landed: 'Aug 6, 2012', Peak: 'Mount Sharp (5.5 km)', Diameter: '154 km' },
    },
    {
      name: 'Hellas Planitia',
      category: 'IMPACT BASIN',
      group: 'geology',
      lat: -42.4,
      lng: 70.5,
      color: '#fbbf24',
      desc: 'One of the largest impact craters in the Solar System — 2,300 km wide and over 7 km below Martian datum.',
      stats: { Diameter: '2,300 km', Depth: '7.1 km', Pressure: '11.5 mbar (Peak)', Hemisphere: 'Southern' },
    },
    {
      name: 'Tharsis Montes',
      category: 'VOLCANIC CHAIN',
      group: 'geology',
      lat: 0.8,
      lng: -112.9,
      color: '#fb923c',
      desc: 'Trio of colossal shield volcanoes (Ascraeus, Pavonis, and Arsia Mons) aligned along the elevated Tharsis bulge.',
      stats: { Volcanoes: '3 Giant Shields', MaxHeight: '18.2 km', Span: '1,400 km', Region: 'Tharsis Rise' },
    },
    {
      name: 'Elysium Planitia · InSight',
      category: 'MARS LANDER',
      group: 'missions',
      lat: 4.5,
      lng: 135.62,
      color: '#60a5fa',
      desc: 'Broad volcanic plain where NASA’s InSight lander detected over 1,300 marsquakes and mapped the Martian core.',
      stats: { Mission: 'NASA InSight', Landed: 'Nov 26, 2018', Quakes: '1,319 Detected', Region: 'Elysium' },
    },
    {
      name: 'Syrtis Major',
      category: 'DARK ALBEDO REGION',
      group: 'geology',
      lat: 8.4,
      lng: 69.5,
      color: '#f87171',
      desc: 'Prominent dark basaltic shield volcanic province — the first Martian surface feature ever documented by telescope (1659).',
      stats: { Span: '1,300 km', Rock: 'Basaltic Plains', FirstSeen: '1659 (Huygens)', Type: 'Low-Relief Shield' },
    },
    {
      name: 'Arcadia Planitia',
      category: 'ICE PLAINS',
      group: 'geology',
      lat: 46.7,
      lng: -172.0,
      color: '#7dd3fc',
      desc: 'Smooth northern lowland plains harboring vast sheets of shallow buried water ice — prime future human landing candidate.',
      stats: { IceDepth: '< 1 m', Terrain: 'Smooth Lowlands', Latitude: '46.7° N', Interest: 'ISRU Water Ice' },
    },
  ],
};

export function getPlanetaryLandmarkCounts(planetId) {
  const list = PLANETARY_LANDMARKS[planetId] || [];
  let missions = 0;
  let geology = 0;
  for (const lm of list) {
    if (lm.group === 'missions') missions++;
    else geology++;
  }
  return { total: list.length, missions, geology };
}

export function planetaryLandmarksToGeoJSON(
  planetId,
  { missions = true, geology = true } = {}
) {
  const list = (PLANETARY_LANDMARKS[planetId] || []).filter((lm) =>
    lm.group === 'missions' ? missions : geology
  );
  return {
    type: 'FeatureCollection',
    features: list.map((lm, idx) => ({
      type: 'Feature',
      id: idx,
      geometry: { type: 'Point', coordinates: [lm.lng, lm.lat] },
      properties: {
        name: lm.name,
        category: lm.category,
        group: lm.group,
        color: lm.color,
        desc: lm.desc,
        statsJson: JSON.stringify(lm.stats || {}),
      },
    })),
  };
}

let cachedGraticule = null;

/**
 * Generates a 30° planetary lat/lon graticule (Selenographic / Areographic grid)
 * with highlighted Equator (0° lat) and Prime Meridian (0° lon).
 */
export function buildPlanetaryGraticuleGeoJSON(stepDeg = 30) {
  if (cachedGraticule && stepDeg === 30) return cachedGraticule;
  const features = [];

  // Parallels (latitude lines)
  for (let lat = -60; lat <= 60; lat += stepDeg) {
    const coords = [];
    for (let lng = -180; lng <= 180; lng += 4) {
      coords.push([lng, lat]);
    }
    features.push({
      type: 'Feature',
      properties: { major: lat === 0 ? 1 : 0, kind: 'parallel', value: lat },
      geometry: { type: 'LineString', coordinates: coords },
    });
  }

  // Meridians (longitude lines)
  for (let lng = -180; lng < 180; lng += stepDeg) {
    const coords = [];
    for (let lat = -84; lat <= 84; lat += 4) {
      coords.push([lng, lat]);
    }
    features.push({
      type: 'Feature',
      properties: { major: lng === 0 ? 1 : 0, kind: 'meridian', value: lng },
      geometry: { type: 'LineString', coordinates: coords },
    });
  }

  const fc = { type: 'FeatureCollection', features };
  if (stepDeg === 30) cachedGraticule = fc;
  return fc;
}
