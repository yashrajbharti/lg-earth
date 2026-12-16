/**
 * Google Earth–style Material 3 Expressive Knowledge Card / Telemetry Inspector.
 * Supports KML Placemarks, USGS Earthquakes, CelesTrak Satellites, Flights, and Submarine Cables,
 * plus one-click "Pin to Right Screen (+1)" to display as a Liquid Galaxy slave balloon!
 */
export function renderInspector(container, feature, { onClose, onFlyTo, onPinToRightScreen }) {
  if (!feature) {
    container.classList.remove('visible');
    container.innerHTML = '';
    return;
  }

  let badge = 'TELEMETRY';
  let title = feature.name || feature.place || feature.callsign || 'Location';
  let description = '';
  let rows = [];
  let coords = null;
  let flyTarget = null;

  if (feature.type === 'kml') {
    badge = `KML ${String(feature.geomType || 'PLACEMARK').toUpperCase()}`;
    title = feature.name || 'KML Placemark';
    description = stripUnsafeHtml(feature.description || '');
    coords = feature.lookAt?.center || null;
    flyTarget = feature.lookAt || (coords ? { center: coords, zoom: 12.5, pitch: 52, bearing: 0 } : null);
    if (coords) {
      rows = [
        ['LATITUDE', `${coords[1].toFixed(4)}°`],
        ['LONGITUDE', `${coords[0].toFixed(4)}°`],
      ];
    }
  } else if (feature.type === 'earthquake') {
    badge = 'USGS SEISMIC EVENT';
    title = `M${feature.mag} — ${feature.place}`;
    description = `Detected by USGS real-time seismic network at ${feature.depthKm} km depth.`;
    coords = [feature.lng, feature.lat];
    flyTarget = { center: coords, zoom: 6.2, pitch: 45, bearing: 0 };
    rows = [
      ['MAGNITUDE', `M ${feature.mag}`],
      ['DEPTH', `${feature.depthKm} km`],
      ['COORDS', `${feature.lat.toFixed(2)}°, ${feature.lng.toFixed(2)}°`],
      ['UTC TIME', new Date(feature.time).toISOString().slice(11, 19) + 'Z'],
    ];
  } else if (feature.type === 'satellite') {
    badge = `ORBITAL OBJECT · ${String(feature.category || 'LEO').toUpperCase()}`;
    title = feature.name;
    description = `Live orbital tracking propagated via SGP4 at ${feature.altKm} km altitude.`;
    coords = [feature.lng, feature.lat];
    flyTarget = { center: coords, zoom: 3.8, pitch: 40, bearing: 0 };
    rows = [
      ['ALTITUDE', `${feature.altKm} km`],
      ['COORDS', `${feature.lat.toFixed(2)}°, ${feature.lng.toFixed(2)}°`],
      ['CLASS', feature.altKm > 1000 ? 'MEO / HIGH' : 'LEO'],
      ['ENGINE', 'SGP4 LIVE'],
    ];
  } else if (feature.type === 'flight') {
    badge = 'ADS-B AIRCRAFT';
    title = feature.callsign || feature.id;
    coords = [feature.lng, feature.lat];
    flyTarget = { center: coords, zoom: 7.5, pitch: 48, bearing: feature.heading || 0 };
    const knots = Math.round((feature.velocityMs || 0) * 1.94384);
    const fl = Math.round(((feature.altM || 0) * 3.28084) / 100);
    description = `Airborne track (${feature.country || 'International'}) cruising at FL${fl}.`;
    rows = [
      ['ROUTE / TYPE', feature.country || 'INTL'],
      ['ALTITUDE', `FL${fl}`],
      ['SPEED', `${knots} kts`],
      ['HEADING', `${Math.round(feature.heading || 0)}°`],
    ];
  } else if (feature.type === 'planetary') {
    const bodyLabel = (feature.planet || 'MOON').toUpperCase();
    badge = `${bodyLabel} · ${String(feature.category || 'LANDMARK').toUpperCase()}`;
    title = feature.name || 'Planetary Landmark';
    description = feature.description || '';
    coords = [feature.lng, feature.lat];
    flyTarget = { center: coords, zoom: 6.2, pitch: 44, bearing: 12, projection: 'globe' };
    rows = Object.entries(feature.stats || {}).map(([k, v]) => [k.toUpperCase(), String(v)]);
    if (!rows.length) {
      rows = [
        ['LATITUDE', `${feature.lat.toFixed(3)}°`],
        ['LONGITUDE', `${feature.lng.toFixed(3)}°`],
      ];
    }
  } else if (feature.type === 'cable') {
    badge = 'SUBMARINE FIBER BACKBONE';
    title = feature.name;
    description = 'Undersea optical telecommunications trunk cable.';
    const mid = feature.path?.[Math.floor(feature.path.length / 2)];
    if (mid) {
      coords = [mid[0], mid[1]];
      flyTarget = { center: coords, zoom: 4.2, pitch: 34, bearing: 0 };
    }
    rows = [
      ['VERTICES', `${feature.path?.length || 0} pts`],
      ['MEDIUM', 'FIBER OPTIC'],
    ];
  }

  container.classList.add('visible');
  container.innerHTML = `
    <div class="inspector-header">
      <span class="inspector-type">${escapeHtml(badge)}</span>
      <button class="icon-btn" id="btn-close-inspector" title="Close">
        <span class="ms ms-sm">close</span>
      </button>
    </div>
    <div class="inspector-title">${escapeHtml(title)}</div>
    ${description ? `<div class="inspector-desc">${escapeHtml(description)}</div>` : ''}
    ${
      rows.length
        ? `<div class="inspector-grid">
            ${rows
              .map(
                ([k, v]) => `
              <div class="inspector-kv">
                <span>${escapeHtml(k)}</span>
                <strong>${escapeHtml(String(v))}</strong>
              </div>`
              )
              .join('')}
          </div>`
        : ''
    }
    <div class="inspector-actions">
      <button class="m3-chip-btn" id="btn-pin-balloon" title="Display this HTML balloon on the rightmost LG Web panoramic screen (+1)">
        <span class="ms ms-sm">push_pin</span> Pin Right Screen
      </button>
      ${
        flyTarget
          ? `<button class="m3-pill-btn tonal" id="btn-fly-inspector" style="height:34px; padding:0 14px;">
               <span class="ms ms-sm">flight_takeoff</span> Fly Here
             </button>`
          : ''
      }
    </div>
  `;

  container.querySelector('#btn-close-inspector')?.addEventListener('click', () => onClose?.());
  container.querySelector('#btn-fly-inspector')?.addEventListener('click', () => {
    if (flyTarget) onFlyTo?.(flyTarget);
  });
  container.querySelector('#btn-pin-balloon')?.addEventListener('click', () => {
    const htmlSummary = [
      description,
      ...rows.map(([k, v]) => `<b>${k}:</b> ${v}`),
    ]
      .filter(Boolean)
      .join('<br/>');
    onPinToRightScreen?.(title, htmlSummary);
  });
}

function stripUnsafeHtml(str) {
  return String(str).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
