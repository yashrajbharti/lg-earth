/**
 * Zero-dependency browser-native KML, KMZ, and GeoJSON parser + KML serializer.
 *
 * Supports:
 * - KML Placemarks (Point, LineString, Polygon w/ inner rings, MultiGeometry)
 * - KML Style & StyleMap (aabbggrr -> CSS hex + opacity, LineStyle width, PolyStyle)
 * - KML LookAt / Camera viewpoints for smooth panoramic FlyTo
 * - KMZ ZIP extraction using native Web `DecompressionStream('deflate-raw')`
 * - GeoJSON passthrough + KML export for pushing to Liquid Galaxy (`lg-server`)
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

function childText(node, localName) {
  for (const el of node.children) {
    if (el.localName === localName) return el.textContent?.trim() || '';
  }
  return '';
}

function findDirectChild(node, localName) {
  for (const el of node.children) {
    if (el.localName === localName) return el;
  }
  return null;
}

function parseLookAt(node) {
  const lookAt = findDirectChild(node, 'LookAt') || findDirectChild(node, 'Camera');
  if (!lookAt) return null;
  const lng = Number(childText(lookAt, 'longitude'));
  const lat = Number(childText(lookAt, 'latitude'));
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
  const range = Number(childText(lookAt, 'range') || childText(lookAt, 'altitude')) || 250000;
  const tilt = Number(childText(lookAt, 'tilt')) || 45;
  const heading = Number(childText(lookAt, 'heading')) || 0;
  return {
    center: [lng, lat],
    zoom: rangeToMapLibreZoom(range, lat),
    pitch: Math.max(0, Math.min(80, tilt)),
    bearing: heading,
    range,
  };
}

export function rangeToMapLibreZoom(rangeMeters, lat = 0) {
  const r = Math.max(120, Number(rangeMeters) || 500000);
  const cosLat = Math.max(0.25, Math.cos((lat * Math.PI) / 180));
  const z = Math.log2((59165755 * cosLat) / r);
  return Math.max(1.2, Math.min(18, z));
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
      out.fillOpacity = Math.min(0.65, parsed.opacity);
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

function extractGeometries(node) {
  const geoms = [];
  for (const el of node.children) {
    const tag = el.localName;
    if (tag === 'Point') {
      const coords = parseCoordsString(childText(el, 'coordinates'));
      if (coords[0]) geoms.push({ type: 'Point', coordinates: coords[0] });
    } else if (tag === 'LineString') {
      const coords = parseCoordsString(childText(el, 'coordinates'));
      if (coords.length >= 2) geoms.push({ type: 'LineString', coordinates: coords });
    } else if (tag === 'Polygon') {
      const rings = [];
      const outer = findDirectChild(el, 'outerBoundaryIs');
      const outerRing = outer && findDirectChild(outer, 'LinearRing');
      if (outerRing) {
        const coords = parseCoordsString(childText(outerRing, 'coordinates'));
        if (coords.length >= 3) {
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
      if (rings.length) geoms.push({ type: 'Polygon', coordinates: rings });
    } else if (tag === 'MultiGeometry') {
      geoms.push(...extractGeometries(el));
    }
  }
  return geoms;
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

export function computeGeoJsonBoundsCenter(features) {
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

  if (!Number.isFinite(minLng)) return null;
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
  else zoom = 14.5;

  return { center, zoom, pitch: 48, bearing: 0 };
}

/**
 * Parse KML XML string into a structured PanoGlobe KML document object.
 */
export function parseKmlString(kmlText, fileName = 'overlay.kml') {
  const parser = new DOMParser();
  const xml = parser.parseFromString(kmlText, 'text/xml');
  if (xml.querySelector('parsererror')) {
    throw new Error('Invalid KML XML syntax');
  }

  const docNode = xml.getElementsByTagNameNS('*', 'Document')[0] || xml.documentElement;
  const docName = childText(docNode, 'name') || fileName.replace(/\.(kml|kmz)$/i, '');
  const docLookAt = parseLookAt(docNode);
  const styles = extractStyles(xml);

  const placemarks = xml.getElementsByTagNameNS('*', 'Placemark');
  const features = [];
  const items = [];
  let idx = 0;

  for (const pm of placemarks) {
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
    const geoms = extractGeometries(pm);

    geoms.forEach((geom, gIdx) => {
      const fid = `kml-${Date.now()}-${idx}-${gIdx}`;
      const center = lookAt?.center || computeFeatureCenter(geom);
      const feature = {
        type: 'Feature',
        id: fid,
        properties: {
          id: fid,
          name,
          description,
          geomType: geom.type,
          stroke: style.stroke,
          strokeOpacity: style.strokeOpacity,
          strokeWidth: style.strokeWidth,
          fill: style.fill,
          fillOpacity: style.fillOpacity,
          pointColor: style.pointColor,
        },
        geometry: geom,
      };
      features.push(feature);

      if (gIdx === 0) {
        items.push({
          id: fid,
          name,
          description,
          geomType: geom.type,
          color: geom.type === 'Point' ? style.pointColor : style.stroke,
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
    idx++;
  }

  return {
    id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: docName,
    fileName,
    visible: true,
    rawKml: kmlText,
    geojson: { type: 'FeatureCollection', features },
    placemarks: items,
    lookAt: docLookAt || computeGeoJsonBoundsCenter(features),
  };
}

/**
 * Extract the first `.kml` entry from a `.kmz` ZIP ArrayBuffer using native
 * `DecompressionStream('deflate-raw')` (supports Store=0 and Deflate=8).
 */
export async function extractKmlFromKmz(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);

  // Locate End of Central Directory (EOCD) signature 0x06054b50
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

    if (!entryName.toLowerCase().endsWith('.kml')) continue;

    const lNameLen = view.getUint16(localHeaderOffset + 26, true);
    const lExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
    const compressed = bytes.subarray(dataStart, dataStart + compSize);

    if (method === 0) {
      return decoder.decode(compressed);
    }
    if (method === 8 && typeof DecompressionStream !== 'undefined') {
      const ds = new DecompressionStream('deflate-raw');
      const stream = new Blob([compressed]).stream().pipeThrough(ds);
      return await new Response(stream).text();
    }
    throw new Error(`Unsupported KMZ compression method: ${method}`);
  }

  throw new Error('No .kml file found inside KMZ archive');
}

/**
 * Parse an uploaded File (`.kml`, `.kmz`, `.geojson`, or `.json`) into a PanoGlobe document.
 */
export async function parseUploadedGeoFile(file) {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.kmz')) {
    const buf = await file.arrayBuffer();
    const kmlText = await extractKmlFromKmz(buf);
    return parseKmlString(kmlText, file.name);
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
      geojson: { type: 'FeatureCollection', features: normalized },
      placemarks,
      lookAt: computeGeoJsonBoundsCenter(normalized),
    };
  }

  throw new Error('Unsupported file type. Upload .kml, .kmz, or .geojson');
}

/**
 * Convert GeoJSON FeatureCollection into valid Google Earth / Liquid Galaxy KML XML.
 */
export function geojsonToKml(geojson, docName = 'LGWeb Export') {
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
        const [lng, lat, alt = 0] = g.coordinates;
        geomXml = `<Point><coordinates>${lng},${lat},${alt}</coordinates></Point>`;
      } else if (g.type === 'LineString') {
        const str = g.coordinates.map((c) => `${c[0]},${c[1]},${c[2] || 0}`).join(' ');
        geomXml = `<LineString><tessellate>1</tessellate><coordinates>${str}</coordinates></LineString>`;
      } else if (g.type === 'Polygon' && g.coordinates[0]) {
        const str = g.coordinates[0].map((c) => `${c[0]},${c[1]},${c[2] || 0}`).join(' ');
        geomXml = `<Polygon><tessellate>1</tessellate><outerBoundaryIs><LinearRing><coordinates>${str}</coordinates></LinearRing></outerBoundaryIs></Polygon>`;
      }
      if (!geomXml) return '';
      return `  <Placemark>\n    <name>${name}</name>\n    ${desc}\n    ${geomXml}\n  </Placemark>`;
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
