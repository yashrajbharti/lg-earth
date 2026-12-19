/**
 * Unified Google Earth / Liquid Galaxy Feature Card & Rightmost-Screen Balloon.
 *
 * Automatically renders on the rightmost connected screen (`+1`, `+2`, `+3`, or `0` when solo)
 * for KML placemarks, USGS earthquakes, CelesTrak satellites, live flights, submarine cables,
 * and Moon/Mars landmarks — no manual "Pin Screen" action needed.
 */
export function renderInspector(
  container,
  feature,
  { onClose, onFlyTo, onOrbit, activeOrbit = null, screenBadge = '' } = {}
) {
  if (!feature) {
    container.classList.remove('visible', 'lg-balloon-feature');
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

  const isOrbiting = Boolean(
    activeOrbit?.active &&
      (activeOrbit.sourceId === `inspector:${title}` ||
        (activeOrbit.label && activeOrbit.label === title))
  );

  const badgeLabel = screenBadge ? `${badge} · ${screenBadge}` : badge;

  container.classList.add('visible', 'lg-balloon-feature');
  container.innerHTML = `
    <div class="inspector-header">
      <span class="inspector-type">${escapeHtml(badgeLabel)}</span>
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
    ${
      flyTarget
        ? `<div class="inspector-actions">
             <button class="m3-chip-btn${isOrbiting ? ' active' : ''}" id="btn-orbit-inspector" title="${isOrbiting ? 'Stop 360° Liquid Galaxy orbit' : 'Start 360° Liquid Galaxy orbit around this place'}">
               <span class="ms ms-sm">${isOrbiting ? 'stop_circle' : '360'}</span> ${isOrbiting ? 'Stop Orbit' : '360° Orbit'}
             </button>
             <button class="m3-pill-btn tonal" id="btn-fly-inspector">
               <span class="ms ms-sm">flight_takeoff</span> Fly Here
             </button>
           </div>`
        : ''
    }
  `;

  container.querySelector('#btn-close-inspector')?.addEventListener('click', () => onClose?.());
  container.querySelector('#btn-fly-inspector')?.addEventListener('click', () => {
    if (flyTarget) onFlyTo?.(flyTarget);
  });
  container.querySelector('#btn-orbit-inspector')?.addEventListener('click', () => {
    if (flyTarget) onOrbit?.({ label: title, sourceId: `inspector:${title}`, lookAt: flyTarget });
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
