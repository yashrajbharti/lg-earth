/**
 * LGWeb Map Themes for MapLibre GL JS v5 (16 Free, Zero-API-Key Globe Themes).
 *
 * IMPORTANT:
 *  - Map themes ONLY style the 3D globe, atmosphere, and geospatial overlays;
 *    the website UI chrome stays locked to its consistent Material 3 Expressive palette.
 *  - Every theme sets transparent outer space (`sky-color: rgba(0, 0, 0, 0)`) so the
 *    3D rotating Celestial Starfield & Milky Way Skybox shines brightly around Earth!
 */

export const THEMES = {
  'blue-marble': {
    id: 'blue-marble',
    label: 'Blue Marble',
    desc: 'NASA Relief + Bathymetry',
    swatch: 'linear-gradient(135deg, #0284c7 0%, #15803d 52%, #082f49 100%)',
    styleType: 'nasa-blue-marble',
    sky: {
      'sky-color': 'rgba(2, 10, 28, 0)',
      'sky-horizon-blend': 0.52,
      'horizon-color': '#38bdf8',
      'horizon-fog-blend': 0.52,
      'fog-color': '#0369a1',
      'fog-ground-blend': 0.24,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.96, 4.5, 0.74, 7, 0],
    },
    cableHex: '#7dd3fc',
    satColor: [110, 245, 175],
    satStationColor: [254, 240, 138],
    flightColor: [253, 224, 71],
    quakeColor: [251, 113, 133],
    terminatorColor: '#020919',
    terminatorLineColor: '#7dd3fc',
    terminatorOpacity: 0.42,
  },

  'google-earth': {
    id: 'google-earth',
    label: 'Google Earth',
    desc: 'Satellite + Places',
    swatch: 'linear-gradient(135deg, #1d4ed8 0%, #0f766e 55%, #020617 100%)',
    styleType: 'satellite-hybrid',
    sky: {
      'sky-color': 'rgba(2, 7, 20, 0)',
      'sky-horizon-blend': 0.45,
      'horizon-color': '#3b82f6',
      'horizon-fog-blend': 0.5,
      'fog-color': '#1d4ed8',
      'fog-ground-blend': 0.25,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.92, 4.5, 0.7, 7, 0],
    },
    cableHex: '#38bdf8',
    satColor: [110, 245, 175],
    satStationColor: [255, 214, 79],
    flightColor: [255, 212, 71],
    quakeColor: [255, 84, 96],
    terminatorColor: '#020612',
    terminatorLineColor: '#a8c7fa',
    terminatorOpacity: 0.44,
  },

  'ocean-bathymetry': {
    id: 'ocean-bathymetry',
    label: 'Deep Ocean',
    desc: 'Realistic Bathymetry',
    swatch: 'linear-gradient(135deg, #22d3ee 0%, #0369a1 50%, #0c4a6e 100%)',
    styleType: 'esri-ocean',
    sky: {
      'sky-color': 'rgba(3, 16, 36, 0)',
      'sky-horizon-blend': 0.48,
      'horizon-color': '#38bdf8',
      'horizon-fog-blend': 0.48,
      'fog-color': '#0284c7',
      'fog-ground-blend': 0.24,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.93, 4.5, 0.68, 7, 0],
    },
    cableHex: '#2dd4bf',
    satColor: [16, 185, 129],
    satStationColor: [245, 158, 11],
    flightColor: [234, 88, 12],
    quakeColor: [225, 29, 72],
    terminatorColor: '#031326',
    terminatorLineColor: '#67e8f9',
    terminatorOpacity: 0.34,
  },

  'emerald-earth': {
    id: 'emerald-earth',
    label: 'Emerald Earth',
    desc: 'Lush Green & Relief',
    swatch: 'linear-gradient(135deg, #22c55e 0%, #0f766e 52%, #075985 100%)',
    styleType: 'emerald-physical',
    sky: {
      'sky-color': 'rgba(3, 18, 28, 0)',
      'sky-horizon-blend': 0.5,
      'horizon-color': '#34d399',
      'horizon-fog-blend': 0.48,
      'fog-color': '#0d9488',
      'fog-ground-blend': 0.22,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.94, 4.5, 0.72, 7, 0],
    },
    cableHex: '#67e8f9',
    satColor: [167, 243, 208],
    satStationColor: [253, 224, 71],
    flightColor: [251, 191, 36],
    quakeColor: [251, 113, 133],
    terminatorColor: '#03141c',
    terminatorLineColor: '#6ee7b7',
    terminatorOpacity: 0.38,
  },

  'natgeo-earth': {
    id: 'natgeo-earth',
    label: 'NatGeo Physical',
    desc: 'Natural Shaded Relief',
    swatch: 'linear-gradient(135deg, #4ade80 0%, #38bdf8 55%, #0284c7 100%)',
    styleType: 'esri-natgeo',
    sky: {
      'sky-color': 'rgba(6, 22, 38, 0)',
      'sky-horizon-blend': 0.46,
      'horizon-color': '#7dd3fc',
      'horizon-fog-blend': 0.46,
      'fog-color': '#38bdf8',
      'fog-ground-blend': 0.22,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.92, 4.5, 0.68, 7, 0],
    },
    cableHex: '#0284c7',
    satColor: [16, 185, 129],
    satStationColor: [217, 119, 6],
    flightColor: [220, 38, 38],
    quakeColor: [225, 29, 72],
    terminatorColor: '#061526',
    terminatorLineColor: '#7dd3fc',
    terminatorOpacity: 0.32,
  },

  'pacific-teal': {
    id: 'pacific-teal',
    label: 'Emerald Abyss',
    desc: 'Dark Rainforest & Teal',
    swatch: 'linear-gradient(135deg, #10b981 0%, #0f4c5c 52%, #031521 100%)',
    styleType: 'vector-emerald-abyss',
    styleUrl: 'https://tiles.openfreemap.org/styles/dark',
    customRecolor: {
      land: '#092a22',
      landcover: '#0d382c',
      park: '#13523c',
      sand: '#1c3b2f',
      ice: '#99f6e4',
      water: '#041d2e',
      waterway: '#2dd4bf',
      border: '#34d399',
      borderWidth: [1.1, 2.0],
      roadMajor: '#2dd4bf',
      roadMinor: '#0f766e',
      roadCasing: '#042f2e',
      building: '#115e59',
      buildingRamp: [0, '#0f3d36', 35, '#115e59', 90, '#0d9488', 160, '#5eead4'],
      labelColor: '#ccfbf1',
      labelHalo: '#031521',
    },
    sky: {
      'sky-color': 'rgba(2, 16, 24, 0)',
      'sky-horizon-blend': 0.52,
      'horizon-color': '#14b8a6',
      'horizon-fog-blend': 0.52,
      'fog-color': '#0c4a6e',
      'fog-ground-blend': 0.28,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.94, 4.5, 0.72, 7, 0],
    },
    cableHex: '#5eead4',
    satColor: [110, 231, 183],
    satStationColor: [253, 224, 71],
    flightColor: [125, 211, 252],
    quakeColor: [251, 113, 133],
    terminatorColor: '#020d14',
    terminatorLineColor: '#2dd4bf',
    terminatorOpacity: 0.36,
  },

  'fjord-glacier': {
    id: 'fjord-glacier',
    label: 'Nordic Fjord',
    desc: 'Alpine Pine & Glacier',
    swatch: 'linear-gradient(135deg, #6ee7b7 0%, #2d6a4f 48%, #155e75 100%)',
    styleType: 'vector-fjord',
    styleUrl: 'https://tiles.openfreemap.org/styles/liberty',
    customRecolor: {
      land: '#d8f3dc',
      landcover: '#b7e4c7',
      park: '#40916c',
      sand: '#e6eed6',
      ice: '#f0f9ff',
      water: '#155e75',
      waterway: '#38bdf8',
      border: '#1b4332',
      borderWidth: [1.1, 2.0],
      roadMajor: '#0f766e',
      roadMinor: '#74c69d',
      roadCasing: '#1b4332',
      building: '#52796f',
      buildingRamp: [0, '#74c69d', 30, '#40916c', 80, '#2d6a4f', 150, '#164e63'],
      labelColor: '#082f49',
      labelHalo: '#ecfdf5',
    },
    sky: {
      'sky-color': 'rgba(7, 25, 42, 0)',
      'sky-horizon-blend': 0.48,
      'horizon-color': '#5eead4',
      'horizon-fog-blend': 0.46,
      'fog-color': '#0ea5e9',
      'fog-ground-blend': 0.24,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.92, 4.5, 0.68, 7, 0],
    },
    cableHex: '#67e8f9',
    satColor: [52, 211, 153],
    satStationColor: [245, 158, 11],
    flightColor: [14, 116, 144],
    quakeColor: [225, 29, 72],
    terminatorColor: '#071b2e',
    terminatorLineColor: '#5eead4',
    terminatorOpacity: 0.3,
  },

  'earth-clean': {
    id: 'earth-clean',
    label: 'Pure Satellite',
    desc: 'Unlabeled Earth',
    swatch: 'linear-gradient(135deg, #0d9488 0%, #0369a1 60%, #020617 100%)',
    styleType: 'satellite-clean',
    sky: {
      'sky-color': 'rgba(1, 5, 13, 0)',
      'sky-horizon-blend': 0.48,
      'horizon-color': '#2563eb',
      'horizon-fog-blend': 0.5,
      'fog-color': '#1e40af',
      'fog-ground-blend': 0.22,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.95, 4.5, 0.72, 7, 0],
    },
    cableHex: '#2dd4bf',
    satColor: [134, 239, 172],
    satStationColor: [253, 224, 71],
    flightColor: [251, 191, 36],
    quakeColor: [251, 113, 133],
    terminatorColor: '#01040a',
    terminatorLineColor: '#78dcbf',
    terminatorOpacity: 0.48,
  },

  'night-lights': {
    id: 'night-lights',
    label: 'Earth at Night',
    desc: 'NASA Black Marble',
    swatch: 'radial-gradient(circle at 35% 45%, #fde047 0%, #f59e0b 18%, #0f172a 58%, #02040a 100%)',
    styleType: 'nasa-black-marble',
    sky: {
      'sky-color': 'rgba(1, 3, 10, 0)',
      'sky-horizon-blend': 0.45,
      'horizon-color': '#1e3a8a',
      'horizon-fog-blend': 0.5,
      'fog-color': '#0b1636',
      'fog-ground-blend': 0.22,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.92, 4.5, 0.65, 7, 0],
    },
    cableHex: '#38bdf8',
    satColor: [74, 222, 128],
    satStationColor: [253, 224, 71],
    flightColor: [251, 146, 60],
    quakeColor: [255, 77, 109],
    terminatorColor: '#000208',
    terminatorLineColor: '#f59e0b',
    terminatorOpacity: 0.12,
  },

  'terrain-topo': {
    id: 'terrain-topo',
    label: 'Topo Relief',
    desc: 'Physical Elevation',
    swatch: 'linear-gradient(135deg, #d9f99d 0%, #86efac 50%, #38bdf8 100%)',
    styleType: 'topo-raster',
    sky: {
      'sky-color': 'rgba(8, 23, 38, 0)',
      'sky-horizon-blend': 0.45,
      'horizon-color': '#7dd3fc',
      'horizon-fog-blend': 0.45,
      'fog-color': '#bae6fd',
      'fog-ground-blend': 0.22,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.9, 4.5, 0.65, 7, 0],
    },
    cableHex: '#0369a1',
    satColor: [124, 58, 237],
    satStationColor: [217, 119, 6],
    flightColor: [220, 38, 38],
    quakeColor: [225, 29, 72],
    terminatorColor: '#091524',
    terminatorLineColor: '#7dd3fc',
    terminatorOpacity: 0.3,
  },

  blueprint: {
    id: 'blueprint',
    label: 'CAD Blueprint',
    desc: 'Cobalt Cyanotype',
    swatch: 'linear-gradient(135deg, #38bdf8 0%, #1d4ed8 50%, #0b2a6b 100%)',
    styleType: 'vector-blueprint',
    styleUrl: 'https://tiles.openfreemap.org/styles/dark',
    customRecolor: {
      land: '#0f3c8a',
      landcover: '#12469e',
      park: '#1652b5',
      sand: '#134496',
      ice: '#1e5ec4',
      water: '#082357',
      waterway: '#7dd3fc',
      border: '#bae6fd',
      borderWidth: [1.2, 2.2],
      roadMajor: '#e0f2fe',
      roadMinor: '#60a5fa',
      roadCasing: '#0b2a6b',
      building: '#2563eb',
      buildingRamp: [0, '#1d4ed8', 35, '#3b82f6', 90, '#93c5fd', 160, '#e0f2fe'],
      labelColor: '#e0f2fe',
      labelHalo: '#082357',
    },
    sky: {
      'sky-color': 'rgba(4, 15, 42, 0)',
      'sky-horizon-blend': 0.5,
      'horizon-color': '#38bdf8',
      'horizon-fog-blend': 0.5,
      'fog-color': '#0c4a6e',
      'fog-ground-blend': 0.25,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.92, 4.5, 0.7, 7, 0],
    },
    cableHex: '#fde047',
    satColor: [224, 242, 254],
    satStationColor: [253, 224, 71],
    flightColor: [253, 224, 71],
    quakeColor: [251, 113, 133],
    terminatorColor: '#04122e',
    terminatorLineColor: '#bae6fd',
    terminatorOpacity: 0.34,
  },

  daylight: {
    id: 'daylight',
    label: 'Daylight Map',
    desc: 'Crisp Light Vector',
    swatch: 'linear-gradient(135deg, #dbeafe 0%, #bfdbfe 55%, #60a5fa 100%)',
    styleType: 'vector-light',
    styleUrl: 'https://tiles.openfreemap.org/styles/liberty',
    sky: {
      'sky-color': 'rgba(11, 25, 48, 0)',
      'sky-horizon-blend': 0.45,
      'horizon-color': '#93c5fd',
      'horizon-fog-blend': 0.45,
      'fog-color': '#dbeafe',
      'fog-ground-blend': 0.25,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.9, 4.5, 0.65, 7, 0],
    },
    cableHex: '#0284c7',
    satColor: [16, 185, 129],
    satStationColor: [217, 119, 6],
    flightColor: [234, 88, 12],
    quakeColor: [225, 29, 72],
    terminatorColor: '#0c1830',
    terminatorLineColor: '#60a5fa',
    terminatorOpacity: 0.28,
  },

  obsidian: {
    id: 'obsidian',
    label: 'Obsidian OSINT',
    desc: 'Dark Tactical + Cyan',
    swatch: 'linear-gradient(135deg, #00e5ff 0%, #0f172a 60%, #03050b 100%)',
    styleType: 'vector-dark',
    styleUrl: 'https://tiles.openfreemap.org/styles/dark',
    vectorRecolor: {
      water: '#060d1c',
      land: '#0d1526',
      border: '#274b75',
      building: '#182b47',
    },
    sky: {
      'sky-color': 'rgba(2, 4, 10, 0)',
      'sky-horizon-blend': 0.5,
      'horizon-color': '#12365e',
      'horizon-fog-blend': 0.55,
      'fog-color': '#0a1e38',
      'fog-ground-blend': 0.3,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.9, 5, 0.7, 7, 0],
    },
    cableHex: '#00e5ff',
    satColor: [72, 245, 165],
    satStationColor: [255, 215, 70],
    flightColor: [255, 196, 61],
    quakeColor: [255, 72, 88],
    terminatorColor: '#00040c',
    terminatorLineColor: '#00e5ff',
    terminatorOpacity: 0.38,
  },

  cartoon: {
    id: 'cartoon',
    label: 'Cartoon World',
    desc: 'Stylized Illustrated',
    swatch: 'linear-gradient(135deg, #38bdf8 0%, #86efac 48%, #fde047 100%)',
    styleType: 'vector-cartoon',
    styleUrl: 'https://tiles.openfreemap.org/styles/liberty',
    customRecolor: {
      land: '#a7f3a0',
      landcover: '#7ae582',
      park: '#4ade80',
      sand: '#fde68a',
      ice: '#f0f9ff',
      water: '#38bdf8',
      waterway: '#0284c7',
      border: '#1e293b',
      borderWidth: [1.6, 2.8],
      roadMajor: '#fb923c',
      roadMinor: '#fef08a',
      roadCasing: '#1e293b',
      building: '#f9a8d4',
      buildingRamp: [0, '#fde047', 25, '#f9a8d4', 60, '#c4b5fd', 120, '#fb923c'],
      labelColor: '#0f172a',
      labelHalo: '#ffffff',
    },
    sky: {
      'sky-color': 'rgba(11, 34, 84, 0)',
      'sky-horizon-blend': 0.5,
      'horizon-color': '#7dd3fc',
      'horizon-fog-blend': 0.45,
      'fog-color': '#bae6fd',
      'fog-ground-blend': 0.24,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.92, 4.5, 0.7, 7, 0],
    },
    cableHex: '#f43f5e',
    satColor: [250, 204, 21],
    satStationColor: [244, 63, 94],
    flightColor: [255, 255, 255],
    quakeColor: [239, 68, 68],
    terminatorColor: '#1e1b4b',
    terminatorLineColor: '#fde047',
    terminatorOpacity: 0.24,
  },

  watercolor: {
    id: 'watercolor',
    label: 'Vintage Atlas',
    desc: 'Antique Parchment',
    swatch: 'linear-gradient(135deg, #f5ebe0 0%, #d5bdaf 48%, #84a98c 100%)',
    styleType: 'vector-vintage',
    styleUrl: 'https://tiles.openfreemap.org/styles/liberty',
    customRecolor: {
      land: '#f3e7d3',
      landcover: '#ead8bc',
      park: '#c9d6b5',
      sand: '#f0dcb9',
      ice: '#faf5eb',
      water: '#b8cdd4',
      waterway: '#7d9fa8',
      border: '#7c4a2d',
      borderWidth: [1.3, 2.3],
      roadMajor: '#b5653d',
      roadMinor: '#d4a373',
      roadCasing: '#8d5524',
      building: '#d5bdaf',
      buildingRamp: [0, '#e3d5ca', 30, '#d5bdaf', 80, '#b08968', 150, '#7f5539'],
      labelColor: '#3b2416',
      labelHalo: '#f7efe2',
    },
    sky: {
      'sky-color': 'rgba(20, 14, 10, 0)',
      'sky-horizon-blend': 0.45,
      'horizon-color': '#d4a373',
      'horizon-fog-blend': 0.45,
      'fog-color': '#e9d8c3',
      'fog-ground-blend': 0.22,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.88, 4.5, 0.65, 7, 0],
    },
    cableHex: '#9d174d',
    satColor: [15, 118, 110],
    satStationColor: [180, 83, 9],
    flightColor: [154, 52, 18],
    quakeColor: [190, 18, 60],
    terminatorColor: '#1f1610',
    terminatorLineColor: '#d4a373',
    terminatorOpacity: 0.3,
  },

  cyberpunk: {
    id: 'cyberpunk',
    label: 'Neon Cybergrid',
    desc: 'Synthwave Magenta',
    swatch: 'linear-gradient(135deg, #ff2a85 0%, #6d28d9 48%, #090418 100%)',
    styleType: 'vector-cyberpunk',
    styleUrl: 'https://tiles.openfreemap.org/styles/dark',
    customRecolor: {
      land: '#14092b',
      landcover: '#1a0c36',
      park: '#1e1240',
      sand: '#26113a',
      ice: '#2d1c54',
      water: '#070214',
      waterway: '#00f5ff',
      border: '#ff2a85',
      borderWidth: [1.3, 2.4],
      roadMajor: '#ff2a85',
      roadMinor: '#9333ea',
      roadCasing: '#2e1065',
      building: '#3b0764',
      buildingRamp: [0, '#4c1d95', 30, '#db2777', 80, '#00f5ff', 160, '#f472b6'],
      labelColor: '#f0abfc',
      labelHalo: '#090418',
    },
    sky: {
      'sky-color': 'rgba(9, 4, 24, 0)',
      'sky-horizon-blend': 0.55,
      'horizon-color': '#db2777',
      'horizon-fog-blend': 0.55,
      'fog-color': '#4c1d95',
      'fog-ground-blend': 0.3,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.94, 4.5, 0.72, 7, 0],
    },
    cableHex: '#00f5ff',
    satColor: [0, 245, 255],
    satStationColor: [255, 42, 133],
    flightColor: [253, 224, 71],
    quakeColor: [255, 42, 133],
    terminatorColor: '#05010e',
    terminatorLineColor: '#ff2a85',
    terminatorOpacity: 0.36,
  },

  // ======================== MOON (NASA JPL MOON TREK) ========================
  'moon-lro': {
    id: 'moon-lro',
    body: 'moon',
    label: 'Lunar Surface',
    desc: 'NASA LRO WAC Mosaic',
    swatch: 'linear-gradient(135deg, #cbd5e1 0%, #64748b 52%, #1e293b 100%)',
    styleType: 'nasa-trek',
    trek: {
      body: 'Moon',
      layer: 'LRO_WAC_Mosaic_Global_303ppd_v02',
      ext: 'jpg',
      maxzoom: 8,
      bg: '#16181c',
      attribution: 'NASA / GSFC / ASU LRO WAC Global Mosaic',
      contrast: 0.12,
      saturation: -0.05,
    },
    sky: {
      'sky-color': 'rgba(1, 3, 8, 0)',
      'sky-horizon-blend': 0.28,
      'horizon-color': '#94a3b8',
      'horizon-fog-blend': 0.25,
      'fog-color': '#334155',
      'fog-ground-blend': 0.1,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.28, 4.5, 0.12, 7, 0],
    },
    cableHex: '#60a5fa',
    satColor: [147, 197, 253],
    satStationColor: [253, 224, 71],
    flightColor: [253, 224, 71],
    quakeColor: [248, 113, 113],
    terminatorColor: '#010205',
    terminatorLineColor: '#94a3b8',
    terminatorOpacity: 0.55,
  },

  'moon-lola': {
    id: 'moon-lola',
    body: 'moon',
    label: 'Lunar Elevation',
    desc: 'NASA LOLA Relief',
    swatch: 'linear-gradient(135deg, #f97316 0%, #22c55e 45%, #3b82f6 80%, #6d28d9 100%)',
    styleType: 'nasa-trek',
    trek: {
      body: 'Moon',
      layer: 'LRO_LOLA_ClrShade_Global_128ppd_v04',
      ext: 'png',
      maxzoom: 7,
      bg: '#1a1630',
      attribution: 'NASA / GSFC LRO LOLA Color-Shaded Elevation',
      contrast: 0.08,
      saturation: 0.12,
    },
    sky: {
      'sky-color': 'rgba(2, 4, 12, 0)',
      'sky-horizon-blend': 0.3,
      'horizon-color': '#818cf8',
      'horizon-fog-blend': 0.25,
      'fog-color': '#312e81',
      'fog-ground-blend': 0.1,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.32, 4.5, 0.14, 7, 0],
    },
    cableHex: '#a8c7fa',
    satColor: [167, 243, 208],
    satStationColor: [253, 224, 71],
    flightColor: [253, 224, 71],
    quakeColor: [248, 113, 113],
    terminatorColor: '#02020a',
    terminatorLineColor: '#a8c7fa',
    terminatorOpacity: 0.48,
  },

  // ======================== MARS (NASA JPL MARS TREK) ========================
  'mars-viking': {
    id: 'mars-viking',
    body: 'mars',
    label: 'Mars True Color',
    desc: 'NASA Viking Mosaic',
    swatch: 'linear-gradient(135deg, #fb923c 0%, #b45309 52%, #451a03 100%)',
    styleType: 'nasa-trek',
    trek: {
      body: 'Mars',
      layer: 'Mars_Viking_MDIM21_ClrMosaic_global_232m',
      ext: 'jpg',
      maxzoom: 8,
      bg: '#381609',
      attribution: 'NASA / USGS Mars Viking MDIM 2.1 Colorized Mosaic',
      contrast: 0.1,
      saturation: 0.12,
    },
    sky: {
      'sky-color': 'rgba(14, 5, 2, 0)',
      'sky-horizon-blend': 0.45,
      'horizon-color': '#ea580c',
      'horizon-fog-blend': 0.45,
      'fog-color': '#7c2d12',
      'fog-ground-blend': 0.2,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.68, 4.5, 0.45, 7, 0],
    },
    cableHex: '#fde047',
    satColor: [125, 211, 252],
    satStationColor: [255, 255, 255],
    flightColor: [254, 240, 138],
    quakeColor: [56, 189, 248],
    terminatorColor: '#120502',
    terminatorLineColor: '#fb923c',
    terminatorOpacity: 0.46,
  },

  'mars-mola': {
    id: 'mars-mola',
    body: 'mars',
    label: 'Mars Elevation',
    desc: 'NASA MOLA Relief',
    swatch: 'linear-gradient(135deg, #ef4444 0%, #eab308 38%, #22c55e 68%, #2563eb 100%)',
    styleType: 'nasa-trek',
    trek: {
      body: 'Mars',
      layer: 'Mars_MGS_MOLA_ClrShade_merge_global_463m',
      ext: 'jpg',
      maxzoom: 7,
      bg: '#1c1936',
      attribution: 'NASA / GSFC MGS MOLA Color-Shaded Relief',
      contrast: 0.08,
      saturation: 0.14,
    },
    sky: {
      'sky-color': 'rgba(10, 5, 8, 0)',
      'sky-horizon-blend': 0.42,
      'horizon-color': '#f97316',
      'horizon-fog-blend': 0.4,
      'fog-color': '#7c2d12',
      'fog-ground-blend': 0.18,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.62, 4.5, 0.4, 7, 0],
    },
    cableHex: '#67e8f9',
    satColor: [125, 211, 252],
    satStationColor: [255, 255, 255],
    flightColor: [254, 240, 138],
    quakeColor: [56, 189, 248],
    terminatorColor: '#0e0508',
    terminatorLineColor: '#fb923c',
    terminatorOpacity: 0.42,
  },
};

export function getPlanetForTheme(themeId) {
  return THEMES[themeId]?.body || 'earth';
}

export function getThemesForPlanet(planetId = 'earth') {
  return Object.values(THEMES).filter((t) => (t.body || 'earth') === planetId);
}

const RASTER_SOURCES = {
  esriImagery: () => ({
    type: 'raster',
    tiles: [
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    ],
    tileSize: 256,
    maxzoom: 17, // Safe global cap (prevents Esri grey "Map data not yet available" tiles at z18-19)
    attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
  }),
  esriLabels: () => ({
    type: 'raster',
    tiles: [
      'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    ],
    tileSize: 256,
    maxzoom: 16,
  }),
  esriRoads: () => ({
    type: 'raster',
    tiles: [
      'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
    ],
    tileSize: 256,
    maxzoom: 16,
  }),
  esriTopo: () => ({
    type: 'raster',
    tiles: [
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    ],
    tileSize: 256,
    maxzoom: 16, // Safe global cap (clean MapLibre overzoom above z16, zero grey error tiles)
    attribution: 'Topo © Esri, USGS, NOAA',
  }),
  esriStreets: () => ({
    type: 'raster',
    tiles: [
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    ],
    tileSize: 256,
    maxzoom: 16,
    attribution: 'Streets © Esri, HERE, Garmin, OpenStreetMap',
  }),
};

export function getMapStyleForTheme(themeId = 'blue-marble') {
  const t = THEMES[themeId] || THEMES['blue-marble'];

  if (t.styleType === 'satellite-hybrid' || t.styleType === 'satellite-clean') {
    const sources = { 'esri-world-imagery': RASTER_SOURCES.esriImagery() };

    const layers = [
      { id: 'earth-bg', type: 'background', paint: { 'background-color': '#030816' } },
      {
        id: 'earth-satellite',
        type: 'raster',
        source: 'esri-world-imagery',
        paint: {
          'raster-saturation': 0.08,
          'raster-contrast': 0.06,
          'raster-brightness-max': 0.98,
        },
      },
    ];

    if (t.styleType === 'satellite-hybrid') {
      sources['esri-boundaries-labels'] = RASTER_SOURCES.esriLabels();
      layers.push({
        id: 'earth-labels',
        type: 'raster',
        source: 'esri-boundaries-labels',
        paint: { 'raster-opacity': 0.92 },
      });
    }

    return { version: 8, projection: { type: 'globe' }, sources, layers };
  }

  // NASA Blue Marble Next Generation (z0-8) seamlessly crossfading into Esri Satellite (z5.5-17+)
  if (t.styleType === 'nasa-blue-marble') {
    return {
      version: 8,
      projection: { type: 'globe' },
      sources: {
        'nasa-blue-marble': {
          type: 'raster',
          tiles: [
            'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg',
          ],
          tileSize: 256,
          maxzoom: 8,
          attribution: 'NASA EOSDIS GIBS Blue Marble · Esri Imagery',
        },
        'esri-world-imagery': RASTER_SOURCES.esriImagery(),
        'esri-boundaries-labels': RASTER_SOURCES.esriLabels(),
      },
      layers: [
        { id: 'bm-bg', type: 'background', paint: { 'background-color': '#04142b' } },
        {
          id: 'bm-orbit-raster',
          type: 'raster',
          source: 'nasa-blue-marble',
          paint: {
            'raster-saturation': 0.14,
            'raster-contrast': 0.08,
          },
        },
        {
          id: 'bm-hires-blend',
          type: 'raster',
          source: 'esri-world-imagery',
          minzoom: 5.5,
          paint: {
            'raster-opacity': ['interpolate', ['linear'], ['zoom'], 5.5, 0, 7.8, 1],
            'raster-saturation': 0.12,
            'raster-contrast': 0.06,
          },
        },
        {
          id: 'bm-labels',
          type: 'raster',
          source: 'esri-boundaries-labels',
          minzoom: 3.5,
          paint: {
            'raster-opacity': ['interpolate', ['linear'], ['zoom'], 3.5, 0, 6, 0.72],
          },
        },
      ],
    };
  }

  // Esri Realistic Ocean Bathymetry (safe global z0-10) crossfading into coastal Satellite + Labels (z9.2-17+)
  if (t.styleType === 'esri-ocean') {
    return {
      version: 8,
      projection: { type: 'globe' },
      sources: {
        'esri-ocean-base': {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
          maxzoom: 10, // Safe global bathymetry cap (avoids missing tiles at z11-13)
          attribution: 'Ocean Bathymetry © Esri, GEBCO, NOAA, Garmin',
        },
        'esri-ocean-ref': {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Reference/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
          maxzoom: 10,
        },
        'esri-world-imagery': RASTER_SOURCES.esriImagery(),
        'esri-boundaries-labels': RASTER_SOURCES.esriLabels(),
      },
      layers: [
        { id: 'ocean-bg', type: 'background', paint: { 'background-color': '#0b3558' } },
        {
          id: 'ocean-base-raster',
          type: 'raster',
          source: 'esri-ocean-base',
          paint: {
            'raster-saturation': 0.22,
            'raster-contrast': 0.1,
          },
        },
        {
          id: 'ocean-ref-raster',
          type: 'raster',
          source: 'esri-ocean-ref',
          paint: {
            'raster-opacity': ['interpolate', ['linear'], ['zoom'], 9.2, 0.72, 11.2, 0],
          },
        },
        {
          id: 'ocean-hires-sat',
          type: 'raster',
          source: 'esri-world-imagery',
          minzoom: 9.2,
          paint: {
            'raster-opacity': ['interpolate', ['linear'], ['zoom'], 9.2, 0, 11.2, 1],
            'raster-saturation': 0.14,
            'raster-contrast': 0.08,
          },
        },
        {
          id: 'ocean-hires-labels',
          type: 'raster',
          source: 'esri-boundaries-labels',
          minzoom: 9.5,
          paint: {
            'raster-opacity': ['interpolate', ['linear'], ['zoom'], 9.5, 0, 11.5, 0.82],
          },
        },
      ],
    };
  }

  // Emerald Physical Earth (z0-8) crossfading into Emerald-Graded Satellite (z5.8-17+)
  if (t.styleType === 'emerald-physical') {
    return {
      version: 8,
      projection: { type: 'globe' },
      sources: {
        'esri-world-physical': {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Physical_Map/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
          maxzoom: 8,
          attribution: 'Physical Relief © Esri, US National Park Service',
        },
        'esri-world-imagery': RASTER_SOURCES.esriImagery(),
        'esri-boundaries-labels': RASTER_SOURCES.esriLabels(),
      },
      layers: [
        { id: 'em-bg', type: 'background', paint: { 'background-color': '#09354d' } },
        {
          id: 'em-physical-raster',
          type: 'raster',
          source: 'esri-world-physical',
          paint: {
            'raster-saturation': 0.26,
            'raster-contrast': 0.08,
            'raster-brightness-max': 0.96,
          },
        },
        {
          id: 'em-satellite-blend',
          type: 'raster',
          source: 'esri-world-imagery',
          minzoom: 5.8,
          paint: {
            'raster-opacity': ['interpolate', ['linear'], ['zoom'], 5.8, 0, 8.0, 1],
            'raster-saturation': 0.24,
            'raster-contrast': 0.08,
          },
        },
        {
          id: 'em-labels',
          type: 'raster',
          source: 'esri-boundaries-labels',
          minzoom: 3.5,
          paint: {
            'raster-opacity': ['interpolate', ['linear'], ['zoom'], 3.5, 0, 6.2, 0.58],
          },
        },
      ],
    };
  }

  // Esri NatGeo Physical (safe global z0-11) -> seamlessly crossfades into Esri World Topo (z10.2-16+)
  if (t.styleType === 'esri-natgeo') {
    return {
      version: 8,
      projection: { type: 'globe' },
      sources: {
        'esri-natgeo': {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/NatGeo_World_Map/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
          maxzoom: 11, // Safe global NatGeo cap (avoids US-only z12-16 grey error tiles)
          attribution: 'National Geographic, Esri, Garmin, HERE, UNEP-WCMC',
        },
        'esri-world-topo': RASTER_SOURCES.esriTopo(),
      },
      layers: [
        { id: 'natgeo-bg', type: 'background', paint: { 'background-color': '#85b9d6' } },
        {
          id: 'natgeo-raster',
          type: 'raster',
          source: 'esri-natgeo',
          paint: {
            'raster-saturation': 0.14,
            'raster-contrast': 0.06,
          },
        },
        {
          id: 'natgeo-topo-fallback',
          type: 'raster',
          source: 'esri-world-topo',
          minzoom: 10.2,
          paint: {
            'raster-opacity': ['interpolate', ['linear'], ['zoom'], 10.2, 0, 12.0, 1],
            'raster-saturation': 0.1,
          },
        },
      ],
    };
  }

  // NASA Black Marble Night Lights (z0-8) seamlessly crossfading into Midnight Satellite + Road Grid (z7-17+)
  if (t.styleType === 'nasa-black-marble') {
    return {
      version: 8,
      projection: { type: 'globe' },
      sources: {
        'nasa-black-marble': {
          type: 'raster',
          tiles: [
            'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png',
          ],
          tileSize: 256,
          maxzoom: 8,
          attribution: 'NASA EOSDIS GIBS Black Marble · Esri Imagery',
        },
        'esri-world-imagery': RASTER_SOURCES.esriImagery(),
        'esri-roads': RASTER_SOURCES.esriRoads(),
        'esri-boundaries-labels': RASTER_SOURCES.esriLabels(),
      },
      layers: [
        { id: 'night-bg', type: 'background', paint: { 'background-color': '#02040a' } },
        {
          id: 'night-lights-raster',
          type: 'raster',
          source: 'nasa-black-marble',
          paint: { 'raster-contrast': 0.14, 'raster-saturation': 0.18 },
        },
        {
          id: 'night-hires-sat',
          type: 'raster',
          source: 'esri-world-imagery',
          minzoom: 7.0,
          paint: {
            'raster-opacity': ['interpolate', ['linear'], ['zoom'], 7.0, 0, 9.4, 1],
            'raster-brightness-max': 0.36,
            'raster-contrast': 0.24,
            'raster-saturation': -0.22,
          },
        },
        {
          id: 'night-roads',
          type: 'raster',
          source: 'esri-roads',
          minzoom: 8.5,
          paint: {
            'raster-opacity': ['interpolate', ['linear'], ['zoom'], 8.5, 0, 11.0, 0.72],
          },
        },
        {
          id: 'night-labels',
          type: 'raster',
          source: 'esri-boundaries-labels',
          paint: {
            'raster-opacity': ['interpolate', ['linear'], ['zoom'], 4, 0.45, 10, 0.85],
          },
        },
      ],
    };
  }

  // Esri Topo Relief (safe global z0-16) seamlessly crossfading into Esri World Streets at extreme zoom
  if (t.styleType === 'topo-raster') {
    return {
      version: 8,
      projection: { type: 'globe' },
      sources: {
        'esri-world-topo': RASTER_SOURCES.esriTopo(),
        'esri-world-streets': RASTER_SOURCES.esriStreets(),
      },
      layers: [
        { id: 'topo-bg', type: 'background', paint: { 'background-color': '#d8e8f5' } },
        { id: 'topo-raster', type: 'raster', source: 'esri-world-topo' },
        {
          id: 'topo-street-fallback',
          type: 'raster',
          source: 'esri-world-streets',
          minzoom: 15.2,
          paint: {
            'raster-opacity': ['interpolate', ['linear'], ['zoom'], 15.2, 0, 16.5, 0.85],
          },
        },
      ],
    };
  }

  // NASA JPL Solar System Treks (Moon LRO/LOLA & Mars Viking/MOLA via `nasa-trek://` Mercator reprojection)
  if (t.styleType === 'nasa-trek' && t.trek) {
    const tr = t.trek;
    return {
      version: 8,
      projection: { type: 'globe' },
      glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
      sources: {
        'nasa-trek-surface': {
          type: 'raster',
          tiles: [`nasa-trek://${tr.body}/${tr.layer}/${tr.ext}/{z}/{x}/{y}`],
          tileSize: 256,
          maxzoom: tr.maxzoom,
          attribution: tr.attribution,
        },
      },
      layers: [
        { id: 'planet-bg', type: 'background', paint: { 'background-color': tr.bg } },
        {
          id: 'planet-raster',
          type: 'raster',
          source: 'nasa-trek-surface',
          paint: {
            'raster-contrast': tr.contrast ?? 0.08,
            'raster-saturation': tr.saturation ?? 0,
          },
        },
      ],
    };
  }

  return t.styleUrl || 'https://tiles.openfreemap.org/styles/dark';
}

export function buildFallbackStyle() {
  return {
    version: 8,
    projection: { type: 'globe' },
    sources: {},
    layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#060d1c' } }],
  };
}

/**
 * Applies ONLY map/globe visual styling (sky atmosphere, custom thematic vector recoloring,
 * and 3D buildings). Never mutates the website UI chrome palette!
 */
export function applyThemeToMap(map, themeId = 'google-earth', options = {}) {
  const t = THEMES[themeId] || THEMES['google-earth'];
  if (!map || !map.getStyle()) return;

  if (typeof map.setSky === 'function' && t.sky) {
    try {
      map.setSky(t.sky);
    } catch {
      // Safe fallback
    }
  }

  const layers = map.getStyle()?.layers || [];

  // Dark tactical vector themes (Obsidian)
  if (t.vectorRecolor) {
    for (const layer of layers) {
      const id = layer.id.toLowerCase();
      try {
        if (layer.type === 'background') {
          map.setPaintProperty(layer.id, 'background-color', t.vectorRecolor.land);
        } else if (layer.type === 'fill' && id.includes('water')) {
          map.setPaintProperty(layer.id, 'fill-color', t.vectorRecolor.water);
        } else if (layer.type === 'line' && (id.includes('boundary') || id.includes('border') || id.includes('admin'))) {
          map.setPaintProperty(layer.id, 'line-color', t.vectorRecolor.border);
        } else if (layer.type === 'fill-extrusion' && id.includes('building')) {
          map.setPaintProperty(layer.id, 'fill-extrusion-color', t.vectorRecolor.building);
          map.setLayoutProperty(layer.id, 'visibility', options.buildings === false ? 'none' : 'visible');
        }
      } catch {
        // Ignore incompatible layers
      }
    }
  }

  // Expressive full-palette vector themes (Emerald Abyss, Nordic Fjord, Blueprint, Cartoon, Vintage Atlas, Cyberpunk)
  if (t.customRecolor) {
    const c = t.customRecolor;
    const [bwLow, bwHigh] = c.borderWidth || [1.2, 2.2];
    for (const layer of layers) {
      const id = layer.id.toLowerCase();
      try {
        if (layer.type === 'background') {
          map.setPaintProperty(layer.id, 'background-color', c.land);
        } else if (layer.type === 'fill') {
          if (id.includes('water')) {
            map.setPaintProperty(layer.id, 'fill-color', c.water);
            map.setPaintProperty(layer.id, 'fill-outline-color', c.waterway);
          } else if (id.includes('ice') || id.includes('glacier')) {
            map.setPaintProperty(layer.id, 'fill-color', c.ice);
          } else if (id.includes('sand') || id.includes('desert')) {
            map.setPaintProperty(layer.id, 'fill-color', c.sand);
          } else if (id.includes('park') || id.includes('wood') || id.includes('forest') || id.includes('grass')) {
            map.setPaintProperty(layer.id, 'fill-color', c.park);
          } else if (id.includes('land')) {
            map.setPaintProperty(layer.id, 'fill-color', c.landcover);
          } else if (id.includes('building')) {
            map.setPaintProperty(layer.id, 'fill-color', c.building);
            map.setPaintProperty(layer.id, 'fill-outline-color', c.border);
          }
        } else if (layer.type === 'line') {
          if (id.includes('water')) {
            map.setPaintProperty(layer.id, 'line-color', c.waterway);
          } else if (id.includes('boundary') || id.includes('border') || id.includes('admin')) {
            map.setPaintProperty(layer.id, 'line-color', c.border);
            map.setPaintProperty(layer.id, 'line-width', ['interpolate', ['linear'], ['zoom'], 1, bwLow, 6, bwHigh]);
          } else if (id.includes('casing')) {
            map.setPaintProperty(layer.id, 'line-color', c.roadCasing);
          } else if (id.includes('motorway') || id.includes('trunk') || id.includes('primary')) {
            map.setPaintProperty(layer.id, 'line-color', c.roadMajor);
          } else if (id.includes('road') || id.includes('street') || id.includes('highway') || id.includes('secondary')) {
            map.setPaintProperty(layer.id, 'line-color', c.roadMinor);
          }
        } else if (layer.type === 'symbol') {
          map.setPaintProperty(layer.id, 'text-color', c.labelColor);
          map.setPaintProperty(layer.id, 'text-halo-color', c.labelHalo);
          map.setPaintProperty(layer.id, 'text-halo-width', 1.9);
        } else if (layer.type === 'fill-extrusion' && id.includes('building')) {
          const ramp = c.buildingRamp
            ? ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], ['get', 'height'], 16], ...c.buildingRamp]
            : c.building;
          map.setPaintProperty(layer.id, 'fill-extrusion-color', ramp);
          map.setLayoutProperty(layer.id, 'visibility', options.buildings === false ? 'none' : 'visible');
        }
      } catch {
        // Ignore incompatible layers
      }
    }
  }

  ensure3DBuildingsLayer(map, t, options.buildings !== false);
}

function ensure3DBuildingsLayer(map, theme, visible) {
  const buildingColor = theme.customRecolor?.buildingRamp
    ? [
        'interpolate',
        ['linear'],
        ['coalesce', ['get', 'render_height'], ['get', 'height'], 16],
        ...theme.customRecolor.buildingRamp,
      ]
    : theme.customRecolor?.building || theme.vectorRecolor?.building || '#cbd5e1';

  const existing = map.getLayer('panoglobe-3d-buildings');
  if (existing) {
    map.setPaintProperty('panoglobe-3d-buildings', 'fill-extrusion-color', buildingColor);
    map.setLayoutProperty('panoglobe-3d-buildings', 'visibility', visible ? 'visible' : 'none');
    return;
  }

  const style = map.getStyle();
  if (!style?.sources) return;
  const vectorSource = Object.keys(style.sources).find(
    (k) => style.sources[k]?.type === 'vector'
  );
  if (!vectorSource) return;

  const buildingRef = (style.layers || []).find(
    (l) => l.source === vectorSource && l['source-layer'] === 'building'
  );
  if (!buildingRef) return;

  const firstSymbol = (style.layers || []).find((l) => l.type === 'symbol')?.id;
  try {
    map.addLayer(
      {
        id: 'panoglobe-3d-buildings',
        source: vectorSource,
        'source-layer': 'building',
        type: 'fill-extrusion',
        minzoom: 13.5,
        layout: { visibility: visible ? 'visible' : 'none' },
        paint: {
          'fill-extrusion-color': buildingColor,
          'fill-extrusion-height': ['coalesce', ['get', 'render_height'], ['get', 'height'], 18],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], ['get', 'min_height'], 0],
          'fill-extrusion-opacity': theme.customRecolor ? 0.94 : 0.84,
        },
      },
      firstSymbol
    );
  } catch {
    // Skip safely
  }
}
