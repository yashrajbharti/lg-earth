/**
 * Zero-dependency browser-native COLLADA 1.4 / 1.5 (`.dae`) XML parser & animation evaluator.
 *
 * Supports:
 * - `<asset>` (`up_axis`: `Z_UP`, `Y_UP`, `X_UP` + `<unit meter="..."/>`)
 * - `<library_geometries>` (`<triangles>`, `<polylist>`, `<polygons>` with fan triangulation,
 *   `<vertices>`, multi-offset `VERTEX` / `NORMAL` / `TEXCOORD`, auto flat normals if omitted)
 * - `<library_materials>`, `<library_effects>` (`phong`/`lambert`/`blinn`/`constant` diffuse,
 *   emission, transparency), `<library_images>` (KMZ bundled textures & ResourceMap aliases)
 * - `<library_visual_scenes>` & `<library_nodes>` nested node transforms (`matrix`, `translate`,
 *   `rotate`, `scale`, `instance_geometry`, `instance_node`, `bind_material`)
 * - `<library_animations>` keyframe channels targeting node `translate`, `rotate`, `scale`,
 *   or `matrix` transforms for live 60 FPS animated 3D models!
 */

// ---- Column-Major 4x4 Matrix Math (WebGL / MapLibre Standard) ----

export function mat4Identity() {
  const m = new Float32Array(16);
  m[0] = 1;
  m[5] = 1;
  m[10] = 1;
  m[15] = 1;
  return m;
}

export function mat4Multiply(a, b) {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col++) {
    const b0 = b[col * 4];
    const b1 = b[col * 4 + 1];
    const b2 = b[col * 4 + 2];
    const b3 = b[col * 4 + 3];
    out[col * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

export function mat4Translate(x, y, z) {
  const m = mat4Identity();
  m[12] = x;
  m[13] = y;
  m[14] = z;
  return m;
}

export function mat4Scale(x, y, z) {
  const m = mat4Identity();
  m[0] = x;
  m[5] = y;
  m[10] = z;
  return m;
}

export function mat4RotateX(rad) {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const m = mat4Identity();
  m[5] = c;
  m[6] = s;
  m[9] = -s;
  m[10] = c;
  return m;
}

export function mat4RotateY(rad) {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const m = mat4Identity();
  m[0] = c;
  m[2] = -s;
  m[8] = s;
  m[10] = c;
  return m;
}

export function mat4RotateZ(rad) {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const m = mat4Identity();
  m[0] = c;
  m[1] = s;
  m[4] = -s;
  m[5] = c;
  return m;
}

export function mat4RotateAxis(ax, ay, az, deg) {
  const len = Math.hypot(ax, ay, az);
  if (len < 1e-8) return mat4Identity();
  const x = ax / len;
  const y = ay / len;
  const z = az / len;
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const t = 1 - c;

  const m = new Float32Array(16);
  m[0] = t * x * x + c;
  m[1] = t * x * y + s * z;
  m[2] = t * x * z - s * y;
  m[3] = 0;

  m[4] = t * x * y - s * z;
  m[5] = t * y * y + c;
  m[6] = t * y * z + s * x;
  m[7] = 0;

  m[8] = t * x * z + s * y;
  m[9] = t * y * z - s * x;
  m[10] = t * z * z + c;
  m[11] = 0;

  m[12] = 0;
  m[13] = 0;
  m[14] = 0;
  m[15] = 1;
  return m;
}

function mat4FromRowMajor(vals) {
  const m = new Float32Array(16);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      m[c * 4 + r] = Number(vals[r * 4 + c]) || 0;
    }
  }
  return m;
}

// ---- XML Helpers ----

function parseFloatList(str) {
  if (!str) return [];
  const trimmed = str.trim();
  if (!trimmed) return [];
  return trimmed.split(/\s+/).map(Number);
}

function directChildren(el, localName) {
  const out = [];
  if (!el) return out;
  for (const ch of el.children) {
    if (!localName || ch.localName === localName) out.push(ch);
  }
  return out;
}

function firstChild(el, localName) {
  if (!el) return null;
  for (const ch of el.children) {
    if (ch.localName === localName) return ch;
  }
  return null;
}

function stripHash(url) {
  return String(url || '').trim().replace(/^#/, '');
}

// ---- Geometry Parsing ----

function parseSources(parentEl) {
  const map = new Map();
  for (const src of directChildren(parentEl, 'source')) {
    const id = src.getAttribute('id');
    if (!id) continue;
    const floatArr = firstChild(src, 'float_array');
    const nameArr = firstChild(src, 'Name_array') || firstChild(src, 'IDREF_array');
    const tech = firstChild(src, 'technique_common');
    const acc = tech && firstChild(tech, 'accessor');
    const stride = Math.max(1, Number(acc?.getAttribute('stride')) || 1);

    if (floatArr) {
      map.set(id, { values: parseFloatList(floatArr.textContent), stride, kind: 'float' });
    } else if (nameArr) {
      map.set(id, {
        values: (nameArr.textContent || '').trim().split(/\s+/).filter(Boolean),
        stride,
        kind: 'name',
      });
    }
  }
  return map;
}

function buildPrimitiveMesh(primEl, sources, verticesMap) {
  const tag = primEl.localName;
  const inputs = directChildren(primEl, 'input').map((inp) => ({
    semantic: inp.getAttribute('semantic') || '',
    source: stripHash(inp.getAttribute('source')),
    offset: Number(inp.getAttribute('offset')) || 0,
    set: Number(inp.getAttribute('set')) || 0,
  }));
  if (!inputs.length) return null;

  let stride = 1;
  for (const inp of inputs) {
    if (inp.offset + 1 > stride) stride = inp.offset + 1;
  }

  const vertInput = inputs.find((i) => i.semantic === 'VERTEX');
  if (!vertInput) return null;
  const vInfo = verticesMap.get(vertInput.source);
  const posSource = sources.get(vInfo?.positionSource || vertInput.source);
  if (!posSource) return null;

  const normInput = inputs.find((i) => i.semantic === 'NORMAL');
  const normSource = normInput
    ? sources.get(normInput.source)
    : vInfo?.normalSource
    ? sources.get(vInfo.normalSource)
    : null;
  const normOffset = normInput ? normInput.offset : vertInput.offset;

  const uvInput = inputs.find((i) => i.semantic === 'TEXCOORD');
  const uvSource = uvInput ? sources.get(uvInput.source) : null;

  // Collect triangulated index tuples `[i0, i1, i2]` where each `i` is the start index in `indices`
  const positions = [];
  const normals = [];
  const uvs = [];

  const pushTri = (pArr, aStart, bStart, cStart) => {
    const verts = [aStart, bStart, cStart];
    const p = [];
    for (let k = 0; k < 3; k++) {
      const pi = pArr[verts[k] + vertInput.offset] * posSource.stride;
      p.push([
        posSource.values[pi] || 0,
        posSource.values[pi + 1] || 0,
        posSource.values[pi + 2] || 0,
      ]);
    }

    // Flat normal fallback when NORMAL source isn't provided
    let fnx = 0;
    let fny = 1;
    let fnz = 0;
    if (!normSource) {
      const ux = p[1][0] - p[0][0];
      const uy = p[1][1] - p[0][1];
      const uz = p[1][2] - p[0][2];
      const vx = p[2][0] - p[0][0];
      const vy = p[2][1] - p[0][1];
      const vz = p[2][2] - p[0][2];
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      const nLen = Math.hypot(nx, ny, nz);
      if (nLen > 1e-8) {
        fnx = nx / nLen;
        fny = ny / nLen;
        fnz = nz / nLen;
      }
    }

    for (let k = 0; k < 3; k++) {
      positions.push(p[k][0], p[k][1], p[k][2]);
      if (normSource) {
        const ni = pArr[verts[k] + normOffset] * normSource.stride;
        normals.push(
          normSource.values[ni] || 0,
          normSource.values[ni + 1] || 0,
          normSource.values[ni + 2] || 0
        );
      } else {
        normals.push(fnx, fny, fnz);
      }
      if (uvSource && uvInput) {
        const ti = pArr[verts[k] + uvInput.offset] * uvSource.stride;
        uvs.push(uvSource.values[ti] || 0, 1 - (uvSource.values[ti + 1] || 0));
      } else {
        uvs.push(0, 0);
      }
    }
  };

  if (tag === 'triangles') {
    const pEl = firstChild(primEl, 'p');
    const pArr = parseFloatList(pEl?.textContent);
    const triStride = stride * 3;
    for (let i = 0; i + triStride <= pArr.length; i += triStride) {
      pushTri(pArr, i, i + stride, i + stride * 2);
    }
  } else if (tag === 'polylist') {
    const vcount = parseFloatList(firstChild(primEl, 'vcount')?.textContent);
    const pArr = parseFloatList(firstChild(primEl, 'p')?.textContent);
    let cursor = 0;
    for (const vc of vcount) {
      if (vc >= 3 && cursor + vc * stride <= pArr.length) {
        for (let k = 1; k + 1 < vc; k++) {
          pushTri(pArr, cursor, cursor + k * stride, cursor + (k + 1) * stride);
        }
      }
      cursor += vc * stride;
    }
  } else if (tag === 'polygons') {
    for (const pEl of directChildren(primEl, 'p')) {
      const pArr = parseFloatList(pEl.textContent);
      const vc = Math.floor(pArr.length / stride);
      if (vc >= 3) {
        for (let k = 1; k + 1 < vc; k++) {
          pushTri(pArr, 0, k * stride, (k + 1) * stride);
        }
      }
    }
  }

  if (!positions.length) return null;

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    vertexCount: positions.length / 3,
    materialSymbol: primEl.getAttribute('material') || '',
  };
}

function parseGeometries(xml) {
  const geomMap = new Map();
  const lib = xml.getElementsByTagNameNS('*', 'library_geometries')[0];
  if (!lib) return geomMap;

  for (const geomEl of directChildren(lib, 'geometry')) {
    const id = geomEl.getAttribute('id');
    const meshEl = firstChild(geomEl, 'mesh');
    if (!id || !meshEl) continue;

    const sources = parseSources(meshEl);
    const verticesMap = new Map();
    for (const vEl of directChildren(meshEl, 'vertices')) {
      const vid = vEl.getAttribute('id');
      if (!vid) continue;
      let positionSource = '';
      let normalSource = '';
      for (const inp of directChildren(vEl, 'input')) {
        const sem = inp.getAttribute('semantic');
        if (sem === 'POSITION') positionSource = stripHash(inp.getAttribute('source'));
        if (sem === 'NORMAL') normalSource = stripHash(inp.getAttribute('source'));
      }
      verticesMap.set(vid, { positionSource, normalSource });
    }

    const primitives = [];
    for (const ch of meshEl.children) {
      if (ch.localName === 'triangles' || ch.localName === 'polylist' || ch.localName === 'polygons') {
        const prim = buildPrimitiveMesh(ch, sources, verticesMap);
        if (prim) primitives.push(prim);
      }
    }
    if (primitives.length) {
      geomMap.set(id, { id, primitives });
    }
  }
  return geomMap;
}

// ---- Materials, Effects & Images ----

function parseImages(xml) {
  const map = new Map();
  const lib = xml.getElementsByTagNameNS('*', 'library_images')[0];
  if (!lib) return map;
  for (const imgEl of directChildren(lib, 'image')) {
    const id = imgEl.getAttribute('id');
    const initFrom = firstChild(imgEl, 'init_from');
    const href = initFrom?.textContent?.trim();
    if (id && href) map.set(id, href);
  }
  return map;
}

function parseColorChannel(el) {
  if (!el) return null;
  const col = firstChild(el, 'color');
  if (!col) return null;
  const vals = parseFloatList(col.textContent);
  if (vals.length >= 3) {
    return [vals[0], vals[1], vals[2], vals.length >= 4 ? vals[3] : 1];
  }
  return null;
}

function parseEffects(xml, imagesMap) {
  const map = new Map();
  const lib = xml.getElementsByTagNameNS('*', 'library_effects')[0];
  if (!lib) return map;

  for (const eff of directChildren(lib, 'effect')) {
    const id = eff.getAttribute('id');
    if (!id) continue;
    const profile = firstChild(eff, 'profile_COMMON');
    if (!profile) continue;

    // Resolve <newparam> surface -> image & sampler2D -> surface
    const surfaceToImage = new Map();
    const samplerToSurface = new Map();
    for (const np of directChildren(profile, 'newparam')) {
      const sid = np.getAttribute('sid');
      if (!sid) continue;
      const surf = firstChild(np, 'surface');
      if (surf) {
        const initFrom = firstChild(surf, 'init_from')?.textContent?.trim();
        if (initFrom) surfaceToImage.set(sid, initFrom);
      }
      const samp = firstChild(np, 'sampler2D');
      if (samp) {
        const src = firstChild(samp, 'source')?.textContent?.trim();
        if (src) samplerToSurface.set(sid, src);
      }
    }

    const tech = firstChild(profile, 'technique');
    const shader =
      tech &&
      (firstChild(tech, 'phong') ||
        firstChild(tech, 'lambert') ||
        firstChild(tech, 'blinn') ||
        firstChild(tech, 'constant'));

    const diffuseEl = firstChild(shader, 'diffuse');
    const emissionEl = firstChild(shader, 'emission');
    const transpEl = firstChild(shader, 'transparency');

    let color = parseColorChannel(diffuseEl) || [0.78, 0.84, 0.92, 1];
    const emission = parseColorChannel(emissionEl) || [0, 0, 0, 1];
    const transparencyFloat = firstChild(transpEl, 'float');
    if (transparencyFloat) {
      const tVal = Number(transparencyFloat.textContent?.trim());
      if (Number.isFinite(tVal) && tVal >= 0 && tVal <= 1) {
        color = [color[0], color[1], color[2], Math.min(color[3], tVal)];
      }
    }

    let textureHref = null;
    const texEl = firstChild(diffuseEl, 'texture');
    if (texEl) {
      const texKey = texEl.getAttribute('texture');
      const surfSid = samplerToSurface.get(texKey) || texKey;
      const imgId = surfaceToImage.get(surfSid) || surfSid;
      textureHref = imagesMap.get(imgId) || null;
      if (textureHref) color = [1, 1, 1, color[3]];
    }

    map.set(id, {
      color,
      emissive: [emission[0], emission[1], emission[2]],
      textureHref,
    });
  }
  return map;
}

function parseMaterials(xml, effectsMap) {
  const map = new Map();
  const lib = xml.getElementsByTagNameNS('*', 'library_materials')[0];
  if (!lib) return map;

  for (const mat of directChildren(lib, 'material')) {
    const id = mat.getAttribute('id');
    const inst = firstChild(mat, 'instance_effect');
    const effId = stripHash(inst?.getAttribute('url'));
    if (id) {
      map.set(
        id,
        effectsMap.get(effId) || {
          color: [0.78, 0.84, 0.92, 1],
          emissive: [0, 0, 0],
          textureHref: null,
        }
      );
    }
  }
  return map;
}

// ---- Scene Graph Nodes ----

function parseNode(nodeEl) {
  const id = nodeEl.getAttribute('id') || '';
  const sid = nodeEl.getAttribute('sid') || '';
  const transforms = [];
  const geometries = [];
  const instanceNodes = [];
  const children = [];

  for (const ch of nodeEl.children) {
    const tag = ch.localName;
    if (tag === 'matrix' || tag === 'translate' || tag === 'rotate' || tag === 'scale') {
      transforms.push({
        type: tag,
        sid: ch.getAttribute('sid') || tag,
        values: parseFloatList(ch.textContent),
      });
    } else if (tag === 'instance_geometry') {
      const url = stripHash(ch.getAttribute('url'));
      const bindings = new Map();
      const bindMat = firstChild(ch, 'bind_material');
      const tech = bindMat && firstChild(bindMat, 'technique_common');
      if (tech) {
        for (const im of directChildren(tech, 'instance_material')) {
          const sym = im.getAttribute('symbol');
          const tgt = stripHash(im.getAttribute('target'));
          if (sym && tgt) bindings.set(sym, tgt);
        }
      }
      if (url) geometries.push({ geometryId: url, materialBindings: bindings });
    } else if (tag === 'instance_node') {
      const url = stripHash(ch.getAttribute('url'));
      if (url) instanceNodes.push(url);
    } else if (tag === 'node') {
      children.push(parseNode(ch));
    }
  }

  return { id, sid, transforms, geometries, instanceNodes, children };
}

// ---- COLLADA `<library_animations>` Keyframe Channels ----

function parseAnimations(xml) {
  const channels = [];
  const lib = xml.getElementsByTagNameNS('*', 'library_animations')[0];
  if (!lib) return { channels, duration: 0 };

  let maxTime = 0;

  function visitAnim(animEl) {
    const sources = parseSources(animEl);
    const samplers = new Map();
    for (const samp of directChildren(animEl, 'sampler')) {
      const id = samp.getAttribute('id');
      if (!id) continue;
      let inputId = '';
      let outputId = '';
      for (const inp of directChildren(samp, 'input')) {
        const sem = inp.getAttribute('semantic');
        if (sem === 'INPUT') inputId = stripHash(inp.getAttribute('source'));
        if (sem === 'OUTPUT') outputId = stripHash(inp.getAttribute('source'));
      }
      const timeSrc = sources.get(inputId);
      const valSrc = sources.get(outputId);
      if (timeSrc?.values?.length && valSrc?.values?.length) {
        samplers.set(id, {
          times: timeSrc.values,
          values: valSrc.values,
          stride: Math.max(1, Math.round(valSrc.values.length / timeSrc.values.length)),
        });
      }
    }

    for (const ch of directChildren(animEl, 'channel')) {
      const srcId = stripHash(ch.getAttribute('source'));
      const target = (ch.getAttribute('target') || '').trim();
      const sampler = samplers.get(srcId);
      if (!sampler || !target) continue;

      // Target syntax: `nodeId/transformSid` or `nodeId/transformSid.ANGLE` or `nodeId/transformSid.X`
      const slash = target.indexOf('/');
      if (slash === -1) continue;
      const nodeId = target.slice(0, slash);
      const rest = target.slice(slash + 1);
      const dot = rest.indexOf('.');
      const transformSid = dot === -1 ? rest : rest.slice(0, dot);
      const component = dot === -1 ? null : rest.slice(dot + 1).toUpperCase();

      const lastT = sampler.times[sampler.times.length - 1] || 0;
      if (lastT > maxTime) maxTime = lastT;

      channels.push({ nodeId, transformSid, component, sampler });
    }

    for (const nested of directChildren(animEl, 'animation')) {
      visitAnim(nested);
    }
  }

  for (const a of directChildren(lib, 'animation')) {
    visitAnim(a);
  }

  return { channels, duration: maxTime };
}

function sampleTrack(sampler, tSec) {
  const { times, values, stride } = sampler;
  const n = times.length;
  if (n === 0) return null;
  if (n === 1 || tSec <= times[0]) {
    return values.slice(0, stride);
  }
  if (tSec >= times[n - 1]) {
    return values.slice((n - 1) * stride, n * stride);
  }

  // Binary search keyframe interval
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= tSec) lo = mid;
    else hi = mid;
  }

  const dt = times[hi] - times[lo];
  const f = dt > 1e-8 ? (tSec - times[lo]) / dt : 0;
  const out = new Array(stride);
  for (let k = 0; k < stride; k++) {
    const v0 = values[lo * stride + k];
    const v1 = values[hi * stride + k];
    out[k] = v0 + (v1 - v0) * f;
  }
  return out;
}

/**
 * Parse a COLLADA `.dae` XML string into a structured 3D scene ready for WebGL rendering
 * and 60 FPS keyframe animation evaluation.
 */
export function parseColladaXml(daeXmlText) {
  const parser = new DOMParser();
  const xml = parser.parseFromString(daeXmlText, 'text/xml');
  if (xml.querySelector('parsererror')) {
    throw new Error('Invalid COLLADA (.dae) XML');
  }

  const assetEl = xml.getElementsByTagNameNS('*', 'asset')[0];
  const unitEl = firstChild(assetEl, 'unit');
  const unitMeter = Number(unitEl?.getAttribute('meter')) || 1.0;
  const upAxis = (firstChild(assetEl, 'up_axis')?.textContent?.trim() || 'Y_UP').toUpperCase();

  const images = parseImages(xml);
  const effects = parseEffects(xml, images);
  const materials = parseMaterials(xml, effects);
  const geometries = parseGeometries(xml);

  const nodeLib = new Map();
  const libNodesEl = xml.getElementsByTagNameNS('*', 'library_nodes')[0];
  if (libNodesEl) {
    for (const n of directChildren(libNodesEl, 'node')) {
      const parsed = parseNode(n);
      if (parsed.id) nodeLib.set(parsed.id, parsed);
    }
  }

  const libScenes = xml.getElementsByTagNameNS('*', 'library_visual_scenes')[0];
  const visualScene = libScenes && firstChild(libScenes, 'visual_scene');
  const rootNodes = visualScene ? directChildren(visualScene, 'node').map(parseNode) : [];

  // Fallback: if a minimal .dae omitted visual_scene, instantiate every geometry at origin
  if (!rootNodes.length && geometries.size > 0) {
    for (const [gid] of geometries) {
      rootNodes.push({
        id: gid,
        sid: gid,
        transforms: [],
        geometries: [{ geometryId: gid, materialBindings: new Map() }],
        instanceNodes: [],
        children: [],
      });
    }
  }

  const animations = parseAnimations(xml);

  // Compute root axis + unit conversion matrix into MapLibre's Y-up meter frame
  // (+X = East, +Y = Up, -Z = North).
  let rootMatrix = mat4Scale(unitMeter, unitMeter, unitMeter);
  if (upAxis === 'Z_UP') {
    // Rotate -90 deg around X: (x, y_north, z_up) -> (x, z_up, -y_north)
    rootMatrix = mat4Multiply(mat4RotateX(-Math.PI / 2), rootMatrix);
  } else if (upAxis === 'X_UP') {
    rootMatrix = mat4Multiply(mat4RotateZ(Math.PI / 2), rootMatrix);
  }

  return {
    upAxis,
    unitMeter,
    rootMatrix,
    geometries,
    materials,
    nodeLib,
    rootNodes,
    animations,
    hasAnimation: animations.channels.length > 0 && animations.duration > 0,
  };
}

const COMPONENT_INDEX = { X: 0, Y: 1, Z: 2, W: 3, ANGLE: 3 };

/**
 * Evaluates the COLLADA scene graph at `animTimeSec` (wrapping smoothly across animation duration)
 * and returns a flat list of `{ primitive, material, worldMatrix }` draw calls.
 */
export function evaluateColladaScene(scene, animTimeSec = 0) {
  if (!scene) return [];
  const draws = [];
  const { animations, geometries, materials, nodeLib, rootMatrix } = scene;
  const dur = animations?.duration || 0;
  const t = dur > 0 ? ((animTimeSec % dur) + dur) % dur : 0;

  // Pre-index active channel values by `nodeId/transformSid`
  let overrides = null;
  if (animations?.channels?.length) {
    overrides = new Map();
    for (const ch of animations.channels) {
      const key = `${ch.nodeId}/${ch.transformSid}`;
      let list = overrides.get(key);
      if (!list) {
        list = [];
        overrides.set(key, list);
      }
      const times = ch.sampler.times;
      const chDur = times.length ? times[times.length - 1] : dur;
      const chT = chDur > 0 ? ((animTimeSec % chDur) + chDur) % chDur : t;
      list.push({ component: ch.component, sample: sampleTrack(ch.sampler, chT) });
    }
  }

  function computeNodeLocal(node) {
    let local = mat4Identity();
    for (const tr of node.transforms) {
      const vals = tr.values.slice();
      if (overrides && node.id) {
        const hits = overrides.get(`${node.id}/${tr.sid}`);
        if (hits) {
          for (const h of hits) {
            if (!h.sample) continue;
            if (h.component && COMPONENT_INDEX[h.component] !== undefined) {
              vals[COMPONENT_INDEX[h.component]] = h.sample[0];
            } else {
              for (let i = 0; i < h.sample.length; i++) vals[i] = h.sample[i];
            }
          }
        }
      }

      let step = null;
      if (tr.type === 'matrix' && vals.length >= 16) {
        step = mat4FromRowMajor(vals);
      } else if (tr.type === 'translate' && vals.length >= 3) {
        step = mat4Translate(vals[0], vals[1], vals[2]);
      } else if (tr.type === 'rotate' && vals.length >= 4) {
        step = mat4RotateAxis(vals[0], vals[1], vals[2], vals[3]);
      } else if (tr.type === 'scale' && vals.length >= 3) {
        step = mat4Scale(vals[0], vals[1], vals[2]);
      }
      if (step) local = mat4Multiply(local, step);
    }
    return local;
  }

  function walk(node, parentMat, depth = 0) {
    if (depth > 32) return;
    const world = mat4Multiply(parentMat, computeNodeLocal(node));

    for (const inst of node.geometries) {
      const geom = geometries.get(inst.geometryId);
      if (!geom) continue;
      for (const prim of geom.primitives) {
        const matId = inst.materialBindings.get(prim.materialSymbol) || prim.materialSymbol;
        const material = materials.get(matId) || {
          color: [0.68, 0.8, 0.98, 1],
          emissive: [0.06, 0.1, 0.18],
          textureHref: null,
        };
        draws.push({ primitive: prim, material, worldMatrix: world });
      }
    }

    for (const refId of node.instanceNodes) {
      const refNode = nodeLib.get(refId);
      if (refNode) walk(refNode, world, depth + 1);
    }

    for (const child of node.children) {
      walk(child, world, depth + 1);
    }
  }

  for (const root of scene.rootNodes) {
    walk(root, rootMatrix, 0);
  }
  return draws;
}

/**
 * Generates a sleek procedural 3D beacon fallback model whenever an external `.dae` URL
 * cannot be fetched (e.g. offline or CORS-blocked remote server).
 */
export function createFallbackBeaconScene(accentRgba = [0.38, 0.68, 1.0, 1.0]) {
  const verts = [
    // Upper pyramid
    [0, 20, 0], [-9, 4, -9], [9, 4, -9],
    [0, 20, 0], [9, 4, -9], [9, 4, 9],
    [0, 20, 0], [9, 4, 9], [-9, 4, 9],
    [0, 20, 0], [-9, 4, 9], [-9, 4, -9],
    // Lower inverted pyramid
    [0, 0, 0], [9, 4, -9], [-9, 4, -9],
    [0, 0, 0], [9, 4, 9], [9, 4, -9],
    [0, 0, 0], [-9, 4, 9], [9, 4, 9],
    [0, 0, 0], [-9, 4, -9], [-9, 4, 9],
  ];
  const positions = new Float32Array(verts.length * 3);
  const normals = new Float32Array(verts.length * 3);
  const uvs = new Float32Array(verts.length * 2);

  for (let i = 0; i < verts.length; i += 3) {
    const a = verts[i];
    const b = verts[i + 1];
    const c = verts[i + 2];
    const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
    const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    const nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const nl = Math.hypot(nx, ny, nz) || 1;
    for (let k = 0; k < 3; k++) {
      const idx = (i + k) * 3;
      positions[idx] = verts[i + k][0];
      positions[idx + 1] = verts[i + k][1];
      positions[idx + 2] = verts[i + k][2];
      normals[idx] = nx / nl;
      normals[idx + 1] = ny / nl;
      normals[idx + 2] = nz / nl;
    }
  }

  const prim = {
    positions,
    normals,
    uvs,
    vertexCount: verts.length,
    materialSymbol: 'beacon',
  };
  const geometries = new Map([['fallback-beacon', { id: 'fallback-beacon', primitives: [prim] }]]);
  const materials = new Map([
    [
      'beacon',
      {
        color: accentRgba,
        emissive: [accentRgba[0] * 0.25, accentRgba[1] * 0.25, accentRgba[2] * 0.25],
        textureHref: null,
      },
    ],
  ]);

  return {
    upAxis: 'Y_UP',
    unitMeter: 1,
    rootMatrix: mat4Identity(),
    geometries,
    materials,
    nodeLib: new Map(),
    rootNodes: [
      {
        id: 'beacon-root',
        sid: 'beacon-root',
        transforms: [{ type: 'rotate', sid: 'spin', values: [0, 1, 0, 0] }],
        geometries: [{ geometryId: 'fallback-beacon', materialBindings: new Map() }],
        instanceNodes: [],
        children: [],
      },
    ],
    animations: {
      duration: 6,
      channels: [
        {
          nodeId: 'beacon-root',
          transformSid: 'spin',
          component: 'ANGLE',
          sampler: { times: [0, 6], values: [0, 360], stride: 1 },
        },
      ],
    },
    hasAnimation: true,
  };
}
