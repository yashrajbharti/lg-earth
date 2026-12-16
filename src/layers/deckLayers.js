import { ScatterplotLayer, LineLayer } from '@deck.gl/layers';
import { THEMES } from '../map/mapStyle.js';

/**
 * Builds the GPU-accelerated deck.gl layers synced with live feeds,
 * active theme tokens, glow intensity, and animated pulse phase.
 */
export function buildDeckLayers({
  feeds,
  layersState,
  themeId,
  glow = 1.0,
  pulsePhase = 0,
  onPick,
}) {
  const theme = THEMES[themeId] || THEMES['google-earth'];
  const g = Math.max(0.3, Math.min(2.0, glow));
  const layers = [];

  // Note: Submarine cables are rendered natively on MapLibre's 3D Globe
  // GeoJSON glow layers for crisp curvature & zero clipping across all zooms.

  // 1. Live Global Flights (subtle vector wake + bright aircraft beacons)
  if (layersState.flights && feeds.flights.length > 0) {
    const [fr, fg, fb] = theme.flightColor;
    layers.push(
      new LineLayer({
        id: 'flights-trails',
        data: feeds.flights,
        getSourcePosition: (d) => d.tailPosition,
        getTargetPosition: (d) => d.position,
        getColor: [fr, fg, fb, Math.round(115 * g)],
        getWidth: 1.6,
        widthUnits: 'pixels',
        pickable: false,
      }),
      new ScatterplotLayer({
        id: 'flights-points',
        data: feeds.flights,
        getPosition: (d) => d.position,
        getFillColor: [fr, fg, fb, 245],
        getRadius: 3.3,
        radiusUnits: 'pixels',
        radiusMinPixels: 2.2,
        radiusMaxPixels: 6.5,
        pickable: true,
        autoHighlight: true,
        highlightColor: [255, 255, 255, 255],
        onClick: (info) => info.object && onPick?.(info.object),
      })
    );
  }

  // 2. Live Orbital Satellites (elevated in 3D space above the globe limb!)
  if (layersState.satellites && feeds.satellites.length > 0) {
    const [sr, sg, sb] = theme.satColor;
    const [tr, tg, tb] = theme.satStationColor;
    layers.push(
      new ScatterplotLayer({
        id: 'satellites-halo',
        data: feeds.satellites,
        getPosition: (d) => d.position,
        getFillColor: (d) =>
          d.category === 'station'
            ? [tr, tg, tb, Math.round(110 * g)]
            : [sr, sg, sb, Math.round(62 * g)],
        getRadius: (d) => (d.category === 'station' ? 12 : 6.2),
        radiusUnits: 'pixels',
        pickable: false,
      }),
      new ScatterplotLayer({
        id: 'satellites-core',
        data: feeds.satellites,
        getPosition: (d) => d.position,
        getFillColor: (d) =>
          d.category === 'station' ? [tr, tg, tb, 255] : [sr, sg, sb, 235],
        getRadius: (d) => (d.category === 'station' ? 5.2 : 2.6),
        radiusUnits: 'pixels',
        radiusMinPixels: 2.0,
        radiusMaxPixels: 7.5,
        pickable: true,
        autoHighlight: true,
        highlightColor: [255, 255, 255, 255],
        onClick: (info) => info.object && onPick?.(info.object),
      })
    );
  }

  // 4. Live USGS Earthquakes (animated expanding seismic ring + glowing epicenter)
  if (layersState.earthquakes && feeds.earthquakes.length > 0) {
    const [qr, qg, qb] = theme.quakeColor;
    const pulse = 0.5 + 0.5 * Math.sin(pulsePhase * Math.PI * 2);
    layers.push(
      new ScatterplotLayer({
        id: 'quakes-pulse',
        data: feeds.earthquakes,
        getPosition: (d) => [d.lng, d.lat, 2000],
        stroked: true,
        filled: true,
        getFillColor: [qr, qg, qb, Math.round((28 + 30 * (1 - pulse)) * g)],
        getLineColor: [qr, qg, qb, Math.round((180 * (1 - pulse * 0.65)) * g)],
        lineWidthMinPixels: 1.2,
        getRadius: (d) => Math.max(4, Math.pow(Math.max(1, d.mag), 1.65) * (1.2 + pulse * 1.15)),
        radiusUnits: 'pixels',
        updateTriggers: {
          getRadius: [pulsePhase],
          getFillColor: [pulsePhase, themeId, g],
          getLineColor: [pulsePhase, themeId, g],
        },
        pickable: false,
      }),
      new ScatterplotLayer({
        id: 'quakes-core',
        data: feeds.earthquakes,
        getPosition: (d) => [d.lng, d.lat, 4000],
        getFillColor: (d) =>
          d.mag >= 5.0 ? [255, 235, 130, 255] : [qr, qg, qb, 240],
        getRadius: (d) => Math.max(3, Math.pow(Math.max(1, d.mag), 1.28)),
        radiusUnits: 'pixels',
        radiusMinPixels: 2.5,
        radiusMaxPixels: 14,
        pickable: true,
        autoHighlight: true,
        highlightColor: [255, 255, 255, 255],
        onClick: (info) => info.object && onPick?.(info.object),
      })
    );
  }

  return layers;
}
