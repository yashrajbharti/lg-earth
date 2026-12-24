/**
 * Zero-dependency browser-native KML 2.2 (+ Google `gx:` extensions), KMZ, and GeoJSON parser.
 *
 * Supports:
 * - KML Placemarks: Point, LineString, Polygon (incl. inner rings & `<extrude>1</extrude>`), MultiGeometry
 * - KML Time & Timeline: `<TimeStamp>`, `<TimeSpan>`, `<gx:Track>`, `<gx:MultiTrack>` (incl. animated models on tracks)
 * - KML Tours & Playlists: `<gx:Tour>`, `<gx:Playlist>`, `<gx:FlyTo>` (bounce/smooth + `<LookAt>`/`<Camera>`),
 *   `<gx:Wait>`, `<gx:AnimatedUpdate>` (3D model/placemark motion & `<gx:balloonVisibility>`), `<gx:SoundCue>`
 * - 3D COLLADA Models: `<Model>` (`<Location>`, `<Orientation>`, `<Scale>`, `<Link>`, `<ResourceMap>`, `<altitudeMode>`)
 * - `<GroundOverlay>` (`<Icon>`, `<LatLonBox>`)
 * - Full multi-file KMZ ZIP extraction using native Web `DecompressionStream('deflate-raw')` (`.kml`, `.dae`, textures, audio)
 * - GeoJSON passthrough + KML serializer
 */

function kmlColorToCss(kmlHex) {
  if (!kmlHex) return { color: '#4fc3f7', opacity: 0.9 };
  const clean = kmlHex.trim().replace(/^#/, '');
  if (clean.length !== 8) return { color: '#4fc3f7', opacity: 0.9 };
  const aa = parseInt(clean.slice(0, 2), 16);
  const bb = clean.slice(2, 4);
  const gg = clean.slice(4, 6);
  const rr = clean.slice(6, 8);
  return {
    color: `#${rr}${gg}${bb}`,
    opacity: Number.isFinite(aa) ? +(aa / 255).toFixed(2) : 0.9,
  };
}

function parseCoordsString(str) {
  if (!str) return [];
  return str
    .trim()
    .split(/\s+/)
    .map((tuple) => {
      const parts = tuple.split(',').map(Number);
      if (parts.length < 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) {
        return null;
      }
      return parts.length >= 3 && Number.isFinite(parts[2])
        ? [parts[0], parts[1], parts[2]]
        : [parts[0], parts[1]];
    })
    .filter(Boolean);
}

function parseSpaceTuple(str) {
  if (!str) return null;
  const parts = str.trim().split(/\s+/).map(Number);
  if (parts.length < 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) return null;
  return [parts[0], parts[1], Number.isFinite(parts[2]) ? parts[2] : 0];
}

function childText(node, localName) {
  if (!node) return '';
  for (const el of node.children) {
    if (el.localName === localName) return el.textContent?.trim() || '';
  }
  return '';
}

function findDirectChild(node, localName) {
  if (!node) return null;
  for (const el of node.children) {
    if (el.localName === localName) return el;
  }
  return null;
}

function directChildren(node, localName) {
  const out = [];
  if (!node) return out;
  for (const el of node.children) {
    if (!localName || el.localName === localName) out.push(el);
  }
  return out;
}

/**
 * Parses Google KML ISO-8601 date strings including partial dates (`YYYY`, `YYYY-MM`, `YYYY-MM-DD`).
 */
export function parseKmlDateMs(raw, isEnd = false) {
  if (!raw) return null;
  const s = String(raw).trim();
  if (!s) return null;

  if (/^\d{4}$/.test(s)) {
    return Date.parse(isEnd ? `${s}-12-31T23:59:59.999Z` : `${s}-01-01T00:00:00.000Z`);
  }
  if (/^\d{4}-\d{2}$/.test(s)) {
    const [y, m] = s.split('-').map(Number);
    if (isEnd) {
      return Date.UTC(y, m, 0, 23, 59, 59, 999);
    }
    return Date.UTC(y, m - 1, 1, 0, 0, 0, 0);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return Date.parse(isEnd ? `${s}T23:59:59.999Z` : `${s}T00:00:00.000Z`);
  }

  const normalized =
    s.includes('T') && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(s) ? `${s}Z` : s;
  const ms = Date.parse(normalized);
  return Number.isFinite(ms) ? ms : null;
}

function parseTimePrimitive(node) {
  if (!node) return null;
  const ts = findDirectChild(node, 'TimeStamp');
  if (ts) {
    const ms = parseKmlDateMs(childText(ts, 'when'), false);
    if (ms !== null) return { kind: 'timestamp', startMs: ms, endMs: ms };
  }
  const span = findDirectChild(node, 'TimeSpan');
  if (span) {
    const startMs = parseKmlDateMs(childText(span, 'begin'), false);
    const endMs = parseKmlDateMs(childText(span, 'end'), true);
    if (startMs !== null || endMs !== null) {
      return { kind: 'timespan', startMs, endMs };
    }
  }
  return null;
}

function resolveInheritedTime(node) {
  let cur = node;
  while (cur && cur.nodeType === 1) {
    const t = parseTimePrimitive(cur);
    if (t) return t;
    cur = cur.parentElement;
  }
  return null;
}

function parseLookAt(node) {
  const lookAt = findDirectChild(node, 'LookAt') || findDirectChild(node, 'Camera');
  if (!lookAt) return null;
  const isCamera = lookAt.localName === 'Camera';
  const lng = Number(childText(lookAt, 'longitude'));
  const lat = Number(childText(lookAt, 'latitude'));
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;

  const rangeVal = Number(childText(lookAt, 'range'));
  const altVal = Number(childText(lookAt, 'altitude'));
  const range =
    Number.isFinite(rangeVal) && rangeVal > 0
      ? rangeVal
      : Number.isFinite(altVal) && altVal > 0
      ? isCamera
        ? altVal * 1.15
        : altVal
      : 250000;
  const tilt = Number(childText(lookAt, 'tilt'));
  const heading = Number(childText(lookAt, 'heading'));
  const roll = Number(childText(lookAt, 'roll'));
  const time = parseTimePrimitive(lookAt);

  return {
    center: [lng, lat],
    zoom: rangeToMapLibreZoom(range, lat),
    pitch: Math.max(0, Math.min(82, Number.isFinite(tilt) ? tilt : 45)),
    bearing: Number.isFinite(heading) ? heading : 0,
    roll: Number.isFinite(roll) ? roll : 0,
    range,
    time,
  };
}

export function rangeToMapLibreZoom(rangeMeters, lat = 0) {
  const r = Math.max(80, Number(rangeMeters) || 500000);
  const cosLat = Math.max(0.25, Math.cos((lat * Math.PI) / 180));
  const z = Math.log2((59165755 * cosLat) / r);
  return Math.max(1.2, Math.min(18.5, z));
}

export function mapLibreZoomToRange(zoom, lat = 0) {
  const cosLat = Math.max(0.25, Math.cos((lat * Math.PI) / 180));
  return Math.round((59165755 * cosLat) / Math.pow(2, zoom));
}

function extractStyles(xmlDoc) {
  const styles = new Map();
  const styleNodes = xmlDoc.getElementsByTagNameNS('*', 'Style');
  for (const s of styleNodes) {
    const id = s.getAttribute('id');
    const style = parseStyleNode(s);
    if (id) styles.set(`#${id}`, style);
  }

  const styleMaps = xmlDoc.getElementsByTagNameNS('*', 'StyleMap');
  for (const sm of styleMaps) {
    const id = sm.getAttribute('id');
    if (!id) continue;
    const pairs = sm.getElementsByTagNameNS('*', 'Pair');
    for (const pair of pairs) {
      if (childText(pair, 'key') === 'normal') {
        const ref = childText(pair, 'styleUrl');
        if (ref && styles.has(ref)) {
          styles.set(`#${id}`, styles.get(ref));
        }
      }
    }
  }
  return styles;
}

function parseStyleNode(styleEl) {
  const out = {
    stroke: '#38bdf8',
    strokeOpacity: 0.92,
    strokeWidth: 2.5,
    fill: '#38bdf8',
    fillOpacity: 0.28,
    pointColor: '#fbbc04',
  };

  const lineStyle = findDirectChild(styleEl, 'LineStyle');
  if (lineStyle) {
    const c = childText(lineStyle, 'color');
    if (c) {
      const parsed = kmlColorToCss(c);
      out.stroke = parsed.color;
      out.strokeOpacity = parsed.opacity;
    }
    const w = Number(childText(lineStyle, 'width'));
    if (Number.isFinite(w) && w > 0) out.strokeWidth = Math.min(12, w);
  }

  const polyStyle = findDirectChild(styleEl, 'PolyStyle');
  if (polyStyle) {
    const c = childText(polyStyle, 'color');
    if (c) {
      const parsed = kmlColorToCss(c);
      out.fill = parsed.color;
      out.fillOpacity = Math.min(0.75, parsed.opacity);
    }
    if (childText(polyStyle, 'fill') === '0') out.fillOpacity = 0;
  }

  const iconStyle = findDirectChild(styleEl, 'IconStyle');
  if (iconStyle) {
    const c = childText(iconStyle, 'color');
    if (c) {
      out.pointColor = kmlColorToCss(c).color;
    }
  }
  return out;
}

function parseModelElement(modelEl, fallbackId, meta = {}) {
  const locEl = findDirectChild(modelEl, 'Location');
  const oriEl = findDirectChild(modelEl, 'Orientation');
  const scaleEl = findDirectChild(modelEl, 'Scale');
  const linkEl = findDirectChild(modelEl, 'Link');
  const resMapEl = findDirectChild(modelEl, 'ResourceMap');

  const lng = Number(childText(locEl, 'longitude'));
  const lat = Number(childText(locEl, 'latitude'));
  const altitude = Number(childText(locEl, 'altitude')) || 0;

  const heading = Number(childText(oriEl, 'heading')) || 0;
  const tilt = Number(childText(oriEl, 'tilt')) || 0;
  const roll = Number(childText(oriEl, 'roll')) || 0;

  const sx = Number(childText(scaleEl, 'x'));
  const sy = Number(childText(scaleEl, 'y'));
  const sz = Number(childText(scaleEl, 'z'));

  const href = childText(linkEl, 'href');
  const altitudeMode = childText(modelEl, 'altitudeMode') || 'clampToGround';

  const resourceMap = {};
  if (resMapEl) {
    for (const alias of directChildren(resMapEl, 'Alias')) {
      const src = childText(alias, 'sourceHref');
      const tgt = childText(alias, 'targetHref');
      if (src && tgt) resourceMap[src] = tgt;
    }
  }

  return {
    id: modelEl.getAttribute('id') || fallbackId,
    kmlId: modelEl.getAttribute('id') || null,
    locationId: locEl?.getAttribute('id') || null,
    orientationId: oriEl?.getAttribute('id') || null,
    scaleId: scaleEl?.getAttribute('id') || null,
    placemarkId: meta.placemarkId || null,
    name: meta.name || '3D Model',
    description: meta.description || '',
    lng: Number.isFinite(lng) ? lng : null,
    lat: Number.isFinite(lat) ? lat : null,
    altitude,
    altitudeMode,
    heading,
    tilt,
    roll,
    scaleX: Number.isFinite(sx) && sx > 0 ? sx : 1,
    scaleY: Number.isFinite(sy) && sy > 0 ? sy : 1,
    scaleZ: Number.isFinite(sz) && sz > 0 ? sz : 1,
    href,
    resourceMap,
    startMs: meta.time?.startMs ?? null,
    endMs: meta.time?.endMs ?? null,
  };
}

function parseTrackElement(trackEl, trackId, meta = {}) {
  const whens = directChildren(trackEl, 'when').map((el) => parseKmlDateMs(el.textContent, false));
  const coords = directChildren(trackEl, 'coord').map((el) => parseSpaceTuple(el.textContent));
  const angles = directChildren(trackEl, 'angles').map((el) => parseSpaceTuple(el.textContent));
  const modelEl = findDirectChild(trackEl, 'Model');

  const count = Math.min(whens.length, coords.length);
  const points = [];
  for (let i = 0; i < count; i++) {
    const t = whens[i];
    const c = coords[i];
    if (t === null || !c) continue;
    const a = angles[i];
    points.push({
      t,
      lng: c[0],
      lat: c[1],
      alt: c[2] || 0,
      heading: a ? a[0] : null,
      tilt: a ? a[1] : null,
      roll: a ? a[2] : null,
    });
  }

  // Fallback if <gx:coord> exists without <when> timestamps
  if (!points.length && coords.length >= 2) {
    const base = Date.now();
    coords.forEach((c, i) => {
      if (!c) return;
      const a = angles[i];
      points.push({
        t: base + i * 5000,
        lng: c[0],
        lat: c[1],
        alt: c[2] || 0,
        heading: a ? a[0] : null,
        tilt: a ? a[1] : null,
        roll: a ? a[2] : null,
      });
    });
  }

  points.sort((a, b) => a.t - b.t);
  if (!points.length) return null;

  const model = modelEl
    ? parseModelElement(modelEl, `${trackId}-model`, {
        name: meta.name,
        description: meta.description,
        placemarkId: meta.placemarkId,
        time: { startMs: points[0].t, endMs: points[points.length - 1].t },
      })
    : null;

  if (model && (model.lng === null || model.lat === null)) {
    model.lng = points[0].lng;
    model.lat = points[0].lat;
    model.altitude = points[0].alt;
  }

  return {
    id: trackId,
    kmlId: trackEl.getAttribute('id') || meta.placemarkKmlId || null,
    placemarkId: meta.placemarkId || null,
    name: meta.name || 'Animated Track',
    description: meta.description || '',
    color: meta.style?.stroke || '#38bdf8',
    strokeWidth: meta.style?.strokeWidth || 3.2,
    startMs: points[0].t,
    endMs: points[points.length - 1].t,
    points,
    model,
  };
}

function extractGeometries(node, collectors) {
  const geoms = [];
  for (const el of node.children) {
    const tag = el.localName;
    if (tag === 'Point') {
      const coords = parseCoordsString(childText(el, 'coordinates'));
      if (coords[0]) {
        geoms.push({
          type: 'Point',
          coordinates: coords[0],
          kmlId: el.getAttribute('id') || null,
        });
      }
    } else if (tag === 'LineString') {
      const coords = parseCoordsString(childText(el, 'coordinates'));
      if (coords.length >= 2) geoms.push({ type: 'LineString', coordinates: coords });
    } else if (tag === 'Polygon') {
      const rings = [];
      let maxAlt = 0;
      const extrude = childText(el, 'extrude') === '1';
      const outer = findDirectChild(el, 'outerBoundaryIs');
      const outerRing = outer && findDirectChild(outer, 'LinearRing');
      if (outerRing) {
        const coords = parseCoordsString(childText(outerRing, 'coordinates'));
        if (coords.length >= 3) {
          for (const c of coords) {
            if (Number.isFinite(c[2]) && c[2] > maxAlt) maxAlt = c[2];
          }
          if (
            coords[0][0] !== coords[coords.length - 1][0] ||
            coords[0][1] !== coords[coords.length - 1][1]
          ) {
            coords.push(coords[0]);
          }
          rings.push(coords);
        }
      }
      for (const child of el.children) {
        if (child.localName === 'innerBoundaryIs') {
          const innerRing = findDirectChild(child, 'LinearRing');
          if (innerRing) {
            const coords = parseCoordsString(childText(innerRing, 'coordinates'));
            if (coords.length >= 3) rings.push(coords);
          }
        }
      }
      if (rings.length) {
        geoms.push({
          type: 'Polygon',
          coordinates: rings,
          extrude,
          extrudeHeight: extrude ? maxAlt : 0,
        });
      }
    } else if (tag === 'Model' && collectors?.models) {
      collectors.models.push(el);
    } else if (tag === 'Track' && collectors?.tracks) {
      collectors.tracks.push({ el, parentModelEl: null });
    } else if (tag === 'MultiTrack' && collectors?.tracks) {
      const parentModelEl = findDirectChild(el, 'Model');
      for (const sub of directChildren(el, 'Track')) {
        collectors.tracks.push({ el: sub, parentModelEl });
      }
    } else if (tag === 'MultiGeometry') {
      geoms.push(...extractGeometries(el, collectors));
    }
  }
  return geoms;
}

// ---- `<gx:Tour>` & `<gx:Playlist>` Parser ----

function parseAnimatedUpdateChanges(updateEl) {
  const changes = [];
  if (!updateEl) return changes;

  for (const chBlock of directChildren(updateEl, 'Change')) {
    for (const node of chBlock.children) {
      const tag = node.localName;
      const targetId = node.getAttribute('targetId') || '';

      if (tag === 'Placemark' && targetId) {
        const bVis = childText(node, 'balloonVisibility');
        const vis = childText(node, 'visibility');
        const name = childText(node, 'name');
        const desc = childText(node, 'description');
        const ptEl = findDirectChild(node, 'Point');
        const coords = ptEl ? parseCoordsString(childText(ptEl, 'coordinates'))[0] : null;
        changes.push({
          kind: 'placemark',
          targetId,
          balloonVisibility: bVis === '' ? null : bVis === '1' || bVis.toLowerCase() === 'true',
          visibility: vis === '' ? null : vis === '1' || vis.toLowerCase() === 'true',
          name: name || null,
          description: desc || null,
          coordinates: coords,
        });
      } else if (tag === 'Model' && targetId) {
        const locEl = findDirectChild(node, 'Location');
        const oriEl = findDirectChild(node, 'Orientation');
        const scaleEl = findDirectChild(node, 'Scale');
        const patch = {};
        if (locEl) {
          const lng = Number(childText(locEl, 'longitude'));
          const lat = Number(childText(locEl, 'latitude'));
          const alt = Number(childText(locEl, 'altitude'));
          if (Number.isFinite(lng)) patch.lng = lng;
          if (Number.isFinite(lat)) patch.lat = lat;
          if (Number.isFinite(alt)) patch.altitude = alt;
        }
        if (oriEl) {
          const heading = Number(childText(oriEl, 'heading'));
          const tilt = Number(childText(oriEl, 'tilt'));
          const roll = Number(childText(oriEl, 'roll'));
          if (Number.isFinite(heading)) patch.heading = heading;
          if (Number.isFinite(tilt)) patch.tilt = tilt;
          if (Number.isFinite(roll)) patch.roll = roll;
        }
        if (scaleEl) {
          const x = Number(childText(scaleEl, 'x'));
          const y = Number(childText(scaleEl, 'y'));
          const z = Number(childText(scaleEl, 'z'));
          if (Number.isFinite(x)) patch.scaleX = x;
          if (Number.isFinite(y)) patch.scaleY = y;
          if (Number.isFinite(z)) patch.scaleZ = z;
        }
        changes.push({ kind: 'model', targetId, patch });
      } else if (tag === 'Location' && targetId) {
        const patch = {};
        const lng = Number(childText(node, 'longitude'));
        const lat = Number(childText(node, 'latitude'));
        const alt = Number(childText(node, 'altitude'));
        if (Number.isFinite(lng)) patch.lng = lng;
        if (Number.isFinite(lat)) patch.lat = lat;
        if (Number.isFinite(alt)) patch.altitude = alt;
        changes.push({ kind: 'model', targetId, patch });
      } else if (tag === 'Orientation' && targetId) {
        const patch = {};
        const heading = Number(childText(node, 'heading'));
        const tilt = Number(childText(node, 'tilt'));
        const roll = Number(childText(node, 'roll'));
        if (Number.isFinite(heading)) patch.heading = heading;
        if (Number.isFinite(tilt)) patch.tilt = tilt;
        if (Number.isFinite(roll)) patch.roll = roll;
        changes.push({ kind: 'model', targetId, patch });
      } else if (tag === 'Scale' && targetId) {
        const patch = {};
        const x = Number(childText(node, 'x'));
        const y = Number(childText(node, 'y'));
        const z = Number(childText(node, 'z'));
        if (Number.isFinite(x)) patch.scaleX = x;
        if (Number.isFinite(y)) patch.scaleY = y;
        if (Number.isFinite(z)) patch.scaleZ = z;
        changes.push({ kind: 'model', targetId, patch });
      } else if (tag === 'Point' && targetId) {
        const coords = parseCoordsString(childText(node, 'coordinates'))[0];
        if (coords) changes.push({ kind: 'point', targetId, coordinates: coords });
      }
    }
  }
  return changes;
}

function extractTours(xml, docId) {
  const tours = [];
  const tourNodes = xml.getElementsByTagNameNS('*', 'Tour');
  let tIdx = 0;

  for (const tourEl of tourNodes) {
    const name = childText(tourEl, 'name') || `KML Tour ${tIdx + 1}`;
    const description = childText(tourEl, 'description') || '';
    const playlistEl = findDirectChild(tourEl, 'Playlist');
    if (!playlistEl) continue;

    const steps = [];
    let totalDurationSec = 0;

    for (const stepEl of playlistEl.children) {
      const tag = stepEl.localName;
      if (tag === 'FlyTo') {
        const duration = Math.max(0.2, Number(childText(stepEl, 'duration')) || 2.5);
        const flyToMode = (childText(stepEl, 'flyToMode') || 'bounce').toLowerCase();
        const lookAt = parseLookAt(stepEl);
        if (lookAt) {
          steps.push({ type: 'FlyTo', duration, flyToMode, lookAt, time: lookAt.time || null });
          totalDurationSec += duration;
        }
      } else if (tag === 'Wait') {
        const duration = Math.max(0.1, Number(childText(stepEl, 'duration')) || 1.0);
        steps.push({ type: 'Wait', duration });
        totalDurationSec += duration;
      } else if (tag === 'AnimatedUpdate') {
        const duration = Math.max(0, Number(childText(stepEl, 'duration')) || 0);
        const delayedStart = Math.max(0, Number(childText(stepEl, 'delayedStart')) || 0);
        const updateEl = findDirectChild(stepEl, 'Update');
        const changes = parseAnimatedUpdateChanges(updateEl);
        if (changes.length) {
          steps.push({ type: 'AnimatedUpdate', duration, delayedStart, changes });
        }
      } else if (tag === 'SoundCue') {
        const href = childText(stepEl, 'href');
        const delayedStart = Math.max(0, Number(childText(stepEl, 'delayedStart')) || 0);
        if (href) steps.push({ type: 'SoundCue', href, delayedStart });
      }
    }

    if (steps.length) {
      tours.push({
        id: `${docId}:tour:${tIdx}`,
        kmlId: tourEl.getAttribute('id') || null,
        name,
        description,
        steps,
        totalDurationSec: +totalDurationSec.toFixed(1),
      });
      tIdx++;
    }
  }
  return tours;
}

function extractGroundOverlays(xml, docId) {
  const overlays = [];
  const nodes = xml.getElementsByTagNameNS('*', 'GroundOverlay');
  let i = 0;
  for (const el of nodes) {
    const iconEl = findDirectChild(el, 'Icon');
    const href = childText(iconEl, 'href');
    const box = findDirectChild(el, 'LatLonBox');
    if (!href || !box) continue;
    const north = Number(childText(box, 'north'));
    const south = Number(childText(box, 'south'));
    const east = Number(childText(box, 'east'));
    const west = Number(childText(box, 'west'));
    if (![north, south, east, west].every(Number.isFinite)) continue;

    const colorStr = childText(el, 'color');
    const opacity = colorStr ? kmlColorToCss(colorStr).opacity : 0.85;
    const time = resolveInheritedTime(el);

    overlays.push({
      id: `${docId}:overlay:${i++}`,
      name: childText(el, 'name') || `Ground Overlay ${i}`,
      href,
      coordinates: [
        [west, north],
        [east, north],
        [east, south],
        [west, south],
      ],
      opacity,
      startMs: time?.startMs ?? null,
      endMs: time?.endMs ?? null,
    });
  }
  return overlays;
}

function computeFeatureCenter(geom) {
  if (!geom) return null;
  if (geom.type === 'Point') return [geom.coordinates[0], geom.coordinates[1]];
  if (geom.type === 'LineString' && geom.coordinates.length) {
    const mid = geom.coordinates[Math.floor(geom.coordinates.length / 2)];
    return [mid[0], mid[1]];
  }
  if (geom.type === 'Polygon' && geom.coordinates[0]?.length) {
    const ring = geom.coordinates[0];
    let sx = 0;
    let sy = 0;
    for (const pt of ring) {
      sx += pt[0];
      sy += pt[1];
    }
    return [sx / ring.length, sy / ring.length];
  }
  return null;
}

export function computeGeoJsonBoundsCenter(features, models = [], tracks = [], tours = []) {
  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  const visit = (pt) => {
    if (!Array.isArray(pt) || pt.length < 2) return;
    if (pt[0] < minLng) minLng = pt[0];
    if (pt[0] > maxLng) maxLng = pt[0];
    if (pt[1] < minLat) minLat = pt[1];
    if (pt[1] > maxLat) maxLat = pt[1];
  };

  for (const f of features) {
    const g = f.geometry;
    if (!g) continue;
    if (g.type === 'Point') visit(g.coordinates);
    else if (g.type === 'LineString') g.coordinates.forEach(visit);
    else if (g.type === 'Polygon') g.coordinates.forEach((r) => r.forEach(visit));
    else if (g.type === 'MultiLineString') g.coordinates.forEach((l) => l.forEach(visit));
    else if (g.type === 'MultiPolygon') g.coordinates.forEach((p) => p.forEach((r) => r.forEach(visit)));
  }

  for (const m of models) {
    if (Number.isFinite(m.lng) && Number.isFinite(m.lat)) visit([m.lng, m.lat]);
  }
  for (const tr of tracks) {
    for (const pt of tr.points || []) visit([pt.lng, pt.lat]);
  }

  if (!Number.isFinite(minLng)) {
    const firstFly = tours?.[0]?.steps?.find((s) => s.type === 'FlyTo' && s.lookAt)?.lookAt;
    return firstFly || null;
  }

  const center = [(minLng + maxLng) / 2, (minLat + maxLat) / 2];
  const span = Math.max(maxLng - minLng, maxLat - minLat);
  let zoom = 11.5;
  if (span > 120) zoom = 2.4;
  else if (span > 60) zoom = 3.2;
  else if (span > 25) zoom = 4.4;
  else if (span > 10) zoom = 5.6;
  else if (span > 3) zoom = 7.2;
  else if (span > 0.8) zoom = 9.2;
  else if (span > 0.15) zoom = 11.4;
  else if (span > 0.02) zoom = 13.4;
  else if (span > 0.002) zoom = 15.2;
  else zoom = 16.0;

  return { center, zoom, pitch: 54, bearing: 0 };
}

/**
 * Parse KML XML string into a structured LG Earth KML document object
 * supporting placemarks, timelines, `<gx:Track>`, `<gx:Tour>` playlists,
 * 3D COLLADA `<Model>`s, `<GroundOverlay>`s, and extruded 3D polygons.
 */
export function parseKmlString(kmlText, fileName = 'overlay.kml', { assets = {} } = {}) {
  const parser = new DOMParser();
  const xml = parser.parseFromString(kmlText, 'text/xml');
  if (xml.querySelector('parsererror')) {
    throw new Error('Invalid KML XML syntax');
  }

  const docId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const docNode = xml.getElementsByTagNameNS('*', 'Document')[0] || xml.documentElement;
  const docName = childText(docNode, 'name') || fileName.replace(/\.(kml|kmz)$/i, '');
  const docLookAt = parseLookAt(docNode);
  const styles = extractStyles(xml);

  const placemarks = xml.getElementsByTagNameNS('*', 'Placemark');
  const features = [];
  const items = [];
  const models = [];
  const tracks = [];
  let idx = 0;

  let minMs = Infinity;
  let maxMs = -Infinity;
  const registerTime = (startMs, endMs) => {
    if (Number.isFinite(startMs)) {
      if (startMs < minMs) minMs = startMs;
      if (startMs > maxMs) maxMs = startMs;
    }
    if (Number.isFinite(endMs)) {
      if (endMs < minMs) minMs = endMs;
      if (endMs > maxMs) maxMs = endMs;
    }
  };

  for (const pm of placemarks) {
    const pmKmlId = pm.getAttribute('id') || null;
    const name = childText(pm, 'name') || `Placemark ${idx + 1}`;
    const description = childText(pm, 'description') || '';
    const styleUrl = childText(pm, 'styleUrl');
    const inlineStyleEl = findDirectChild(pm, 'Style');
    const style = inlineStyleEl
      ? parseStyleNode(inlineStyleEl)
      : styles.get(styleUrl) || {
          stroke: '#38bdf8',
          strokeOpacity: 0.92,
          strokeWidth: 2.8,
          fill: '#38bdf8',
          fillOpacity: 0.28,
          pointColor: '#fbbc04',
        };
    const lookAt = parseLookAt(pm);
    const time = resolveInheritedTime(pm);
    if (time) registerTime(time.startMs, time.endMs);

    const collectors = { models: [], tracks: [] };
    const geoms = extractGeometries(pm, collectors);
    const baseFid = `${docId}:pm:${idx}`;

    // 1. Standard Point / LineString / Polygon (including 3D extruded polygons)
    geoms.forEach((geom, gIdx) => {
      const fid = gIdx === 0 ? baseFid : `${baseFid}:${gIdx}`;
      const center = lookAt?.center || computeFeatureCenter(geom);
      const feature = {
        type: 'Feature',
        id: fid,
        properties: {
          id: fid,
          kmlId: pmKmlId,
          pointKmlId: geom.kmlId || null,
          name,
          description,
          geomType: geom.type,
          stroke: style.stroke,
          strokeOpacity: style.strokeOpacity,
          strokeWidth: style.strokeWidth,
          fill: style.fill,
          fillOpacity: style.fillOpacity,
          pointColor: style.pointColor,
          extrude: Boolean(geom.extrude && geom.extrudeHeight > 0),
          extrudeHeight: geom.extrudeHeight || 0,
          startMs: time?.startMs ?? null,
          endMs: time?.endMs ?? null,
        },
        geometry: { type: geom.type, coordinates: geom.coordinates },
      };
      features.push(feature);

      if (gIdx === 0) {
        items.push({
          id: fid,
          kmlId: pmKmlId,
          name,
          description,
          geomType: geom.extrude ? '3D Polygon' : geom.type,
          color: geom.type === 'Point' ? style.pointColor : style.stroke,
          startMs: time?.startMs ?? null,
          endMs: time?.endMs ?? null,
          lookAt:
            lookAt ||
            (center
              ? {
                  center,
                  zoom: geom.type === 'Point' ? 12.5 : 8.5,
                  pitch: 50,
                  bearing: 0,
                }
              : null),
        });
      }
    });

    // 2. 3D COLLADA `<Model>` elements inside this Placemark
    collectors.models.forEach((modelEl, mIdx) => {
      const mid = `${baseFid}:model:${mIdx}`;
      const parsedModel = parseModelElement(modelEl, mid, {
        name,
        description,
        placemarkId: pmKmlId || baseFid,
        time,
      });
      if (parsedModel.lng === null || parsedModel.lat === null) return;
      parsedModel.docId = docId;
      models.push(parsedModel);

      // Add a subtle anchor point feature (pickable & selectable!) if no other geometry existed
      if (geoms.length === 0 && mIdx === 0) {
        const modelLookAt = lookAt || {
          center: [parsedModel.lng, parsedModel.lat],
          zoom: 16.2,
          pitch: 62,
          bearing: parsedModel.heading || 25,
        };
        items.push({
          id: baseFid,
          kmlId: pmKmlId,
          modelId: parsedModel.id,
          name,
          description,
          geomType: '3D Model',
          color: '#a8c7fa',
          startMs: time?.startMs ?? null,
          endMs: time?.endMs ?? null,
          lookAt: modelLookAt,
        });
      }
    });

    // 3. Animated `<gx:Track>` / `<gx:MultiTrack>` elements (optionally with an animated 3D `<Model>`)
    collectors.tracks.forEach(({ el: trackEl, parentModelEl }, tIdx) => {
      const tid = `${baseFid}:track:${tIdx}`;
      const parsedTrack = parseTrackElement(trackEl, tid, {
        name,
        description,
        placemarkId: pmKmlId || baseFid,
        placemarkKmlId: pmKmlId,
        style,
      });
      if (!parsedTrack) return;

      if (!parsedTrack.model && parentModelEl) {
        parsedTrack.model = parseModelElement(parentModelEl, `${tid}-model`, {
          name,
          description,
          placemarkId: pmKmlId || baseFid,
          time: { startMs: parsedTrack.startMs, endMs: parsedTrack.endMs },
        });
      }
      if (parsedTrack.model) {
        parsedTrack.model.docId = docId;
      }

      parsedTrack.docId = docId;
      tracks.push(parsedTrack);
      registerTime(parsedTrack.startMs, parsedTrack.endMs);

      if (geoms.length === 0 && collectors.models.length === 0 && tIdx === 0) {
        const midPt = parsedTrack.points[Math.floor(parsedTrack.points.length / 2)];
        items.push({
          id: baseFid,
          kmlId: pmKmlId,
          trackId: tid,
          name,
          description,
          geomType: parsedTrack.model ? '3D Track' : 'Track',
          color: style.stroke,
          startMs: parsedTrack.startMs,
          endMs: parsedTrack.endMs,
          lookAt: lookAt || {
            center: [midPt.lng, midPt.lat],
            zoom: 13.0,
            pitch: 60,
            bearing: 20,
          },
        });
      }
    });

    idx++;
  }

  const tours = extractTours(xml, docId);
  for (const tour of tours) {
    for (const s of tour.steps) {
      if (s.time) registerTime(s.time.startMs, s.time.endMs);
    }
  }

  const groundOverlays = extractGroundOverlays(xml, docId);
  for (const ov of groundOverlays) {
    registerTime(ov.startMs, ov.endMs);
  }

  const hasTime = Number.isFinite(minMs) && Number.isFinite(maxMs) && maxMs >= minMs;
  const timeRange = hasTime ? { minMs, maxMs: maxMs === minMs ? minMs + 60_000 : maxMs } : null;

  return {
    id: docId,
    name: docName,
    fileName,
    visible: true,
    rawKml: kmlText,
    assets,
    geojson: { type: 'FeatureCollection', features },
    placemarks: items,
    models,
    tracks,
    tours,
    groundOverlays,
    timeRange,
    lookAt: docLookAt || computeGeoJsonBoundsCenter(features, models, tracks, tours),
  };
}

function uint8ToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function guessMimeForAsset(name) {
  const l = name.toLowerCase();
  if (l.endsWith('.png')) return 'image/png';
  if (l.endsWith('.jpg') || l.endsWith('.jpeg')) return 'image/jpeg';
  if (l.endsWith('.webp')) return 'image/webp';
  if (l.endsWith('.gif')) return 'image/gif';
  if (l.endsWith('.svg')) return 'image/svg+xml';
  if (l.endsWith('.mp3')) return 'audio/mpeg';
  if (l.endsWith('.ogg')) return 'audio/ogg';
  if (l.endsWith('.wav')) return 'audio/wav';
  return 'application/octet-stream';
}

/**
 * Extracts ALL files from a `.kmz` ZIP ArrayBuffer using native `DecompressionStream('deflate-raw')`
 * (supports Store=0 and Deflate=8): returns `{ kmlText, assets }` where `.dae` files are UTF-8
 * strings and images/audio are ready-to-use `data:` URIs.
 */
export async function extractKmzArchive(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);

  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) throw new Error('Invalid KMZ archive (missing ZIP EOCD)');

  const cdCount = view.getUint16(eocdOffset + 10, true);
  let cdOffset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder('utf-8');

  let kmlText = null;
  const assets = {};

  for (let i = 0; i < cdCount; i++) {
    if (view.getUint32(cdOffset, true) !== 0x02014b50) break;
    const method = view.getUint16(cdOffset + 10, true);
    const compSize = view.getUint32(cdOffset + 20, true);
    const nameLen = view.getUint16(cdOffset + 28, true);
    const extraLen = view.getUint16(cdOffset + 30, true);
    const commentLen = view.getUint16(cdOffset + 32, true);
    const localHeaderOffset = view.getUint32(cdOffset + 42, true);
    const entryName = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));

    cdOffset += 46 + nameLen + extraLen + commentLen;
    if (entryName.endsWith('/') || compSize === 0) continue;

    const lNameLen = view.getUint16(localHeaderOffset + 26, true);
    const lExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
    const compressed = bytes.subarray(dataStart, dataStart + compSize);

    let entryBytes = null;
    if (method === 0) {
      entryBytes = compressed;
    } else if (method === 8 && typeof DecompressionStream !== 'undefined') {
      const ds = new DecompressionStream('deflate-raw');
      const stream = new Blob([compressed]).stream().pipeThrough(ds);
      entryBytes = new Uint8Array(await new Response(stream).arrayBuffer());
    } else {
      continue;
    }

    const normName = entryName.replace(/^\.\//, '').replace(/\\/g, '/');
    const lower = normName.toLowerCase();

    if (lower.endsWith('.kml') && kmlText === null) {
      kmlText = decoder.decode(entryBytes);
    } else if (lower.endsWith('.dae') || lower.endsWith('.xml')) {
      assets[normName] = decoder.decode(entryBytes);
    } else if (/\.(png|jpe?g|webp|gif|svg|mp3|ogg|wav)$/.test(lower)) {
      assets[normName] = `data:${guessMimeForAsset(lower)};base64,${uint8ToBase64(entryBytes)}`;
    }
  }

  if (!kmlText) throw new Error('No .kml file found inside KMZ archive');
  return { kmlText, assets };
}

/**
 * Backwards-compatible wrapper returning just the `.kml` text from a `.kmz` ArrayBuffer.
 */
export async function extractKmlFromKmz(arrayBuffer) {
  const { kmlText } = await extractKmzArchive(arrayBuffer);
  return kmlText;
}

/**
 * Parse an uploaded File (`.kml`, `.kmz`, `.geojson`, or `.json`) into a LG Earth document.
 */
export async function parseUploadedGeoFile(file) {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.kmz')) {
    const buf = await file.arrayBuffer();
    const { kmlText, assets } = await extractKmzArchive(buf);
    return parseKmlString(kmlText, file.name, { assets });
  }

  if (lower.endsWith('.kml') || lower.endsWith('.xml')) {
    const text = await file.text();
    return parseKmlString(text, file.name);
  }

  if (lower.endsWith('.geojson') || lower.endsWith('.json')) {
    const text = await file.text();
    const json = JSON.parse(text);
    const features =
      json.type === 'FeatureCollection'
        ? json.features || []
        : json.type === 'Feature'
        ? [json]
        : Array.isArray(json)
        ? json
            .filter((d) => Number.isFinite(d.lng ?? d.lon ?? d.x) && Number.isFinite(d.lat ?? d.y))
            .slice(0, 5000)
            .map((d, i) => ({
              type: 'Feature',
              id: `pt-${i}`,
              properties: {
                id: `pt-${i}`,
                name: d.name || `Point ${d.id ?? i}`,
                description: JSON.stringify(d),
                pointColor: '#a8c7fa',
              },
              geometry: {
                type: 'Point',
                coordinates: [d.lng ?? d.lon ?? d.x, d.lat ?? d.y],
              },
            }))
        : [];

    const normalized = features.map((f, i) => ({
      ...f,
      id: f.id || `gj-${i}`,
      properties: {
        stroke: '#60a5fa',
        strokeOpacity: 0.9,
        strokeWidth: 2.5,
        fill: '#60a5fa',
        fillOpacity: 0.25,
        pointColor: '#fbbc04',
        ...f.properties,
        id: f.properties?.id || f.id || `gj-${i}`,
        name: f.properties?.name || f.properties?.title || `Feature ${i + 1}`,
      },
    }));

    const placemarks = normalized.slice(0, 150).map((f) => {
      const center = computeFeatureCenter(f.geometry);
      return {
        id: f.properties.id,
        name: f.properties.name,
        description: f.properties.description || '',
        geomType: f.geometry?.type || 'Point',
        color: f.properties.pointColor || f.properties.stroke,
        lookAt: center ? { center, zoom: 11, pitch: 45, bearing: 0 } : null,
      };
    });

    const docName = file.name.replace(/\.(geo)?json$/i, '');
    const rawKml = geojsonToKml({ type: 'FeatureCollection', features: normalized }, docName);

    return {
      id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: docName,
      fileName: file.name,
      visible: true,
      rawKml,
      assets: {},
      geojson: { type: 'FeatureCollection', features: normalized },
      placemarks,
      models: [],
      tracks: [],
      tours: [],
      groundOverlays: [],
      timeRange: null,
      lookAt: computeGeoJsonBoundsCenter(normalized),
    };
  }

  throw new Error('Unsupported file type. Upload .kml, .kmz, or .geojson');
}

/**
 * Convert GeoJSON FeatureCollection into valid Google Earth / Liquid Galaxy KML XML.
 */
export function geojsonToKml(geojson, docName = 'LG Earth Export') {
  const esc = (s) =>
    String(s || '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;');

  const placemarksXml = (geojson.features || [])
    .map((f) => {
      const name = esc(f.properties?.name || 'Placemark');
      const desc = f.properties?.description
        ? `<description><![CDATA[${f.properties.description}]]></description>`
        : '';
      const g = f.geometry;
      if (!g) return '';
      let geomXml = '';
      if (g.type === 'Point') {
        const [x, y, z = 0] = g.coordinates;
        geomXml = `<Point><coordinates>${x},${y},${z}</coordinates></Point>`;
      } else if (g.type === 'LineString') {
        const pts = g.coordinates.map(([x, y, z = 0]) => `${x},${y},${z}`).join(' ');
        geomXml = `<LineString><tessellate>1</tessellate><coordinates>${pts}</coordinates></LineString>`;
      } else if (g.type === 'Polygon' && g.coordinates[0]) {
        const pts = g.coordinates[0].map(([x, y, z = 0]) => `${x},${y},${z}`).join(' ');
        geomXml = `<Polygon><outerBoundaryIs><LinearRing><coordinates>${pts}</coordinates></LinearRing></outerBoundaryIs></Polygon>`;
      }
      if (!geomXml) return '';
      return `  <Placemark><name>${name}</name>${desc}${geomXml}</Placemark>`;
    })
    .filter(Boolean)
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
  <name>${esc(docName)}</name>
${placemarksXml}
</Document>
</kml>`;
}
