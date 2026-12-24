import {
  parseColladaXml,
  evaluateColladaScene,
  createFallbackBeaconScene,
  mat4Multiply,
  mat4RotateX,
  mat4RotateY,
  mat4RotateZ,
  mat4Scale,
} from './colladaParser.js';

const VERT_SRC = `
  precision highp float;
  attribute vec3 a_pos;
  attribute vec3 a_normal;
  attribute vec2 a_uv;

  uniform mat4 u_mvp;
  uniform mat4 u_fallbackMvp;
  uniform float u_projTrans;
  uniform mat4 u_modelLocal;

  varying vec3 v_normal;
  varying vec2 v_uv;

  void main() {
    v_normal = normalize(mat3(u_modelLocal) * a_normal);
    v_uv = a_uv;
    vec4 posMain = u_mvp * vec4(a_pos, 1.0);
    if (u_projTrans > 0.001 && u_projTrans < 0.999) {
      vec4 posFallback = u_fallbackMvp * vec4(a_pos, 1.0);
      gl_Position = mix(posFallback, posMain, u_projTrans);
    } else {
      gl_Position = posMain;
    }
  }
`;

const FRAG_SRC = `
  precision highp float;
  uniform vec4 u_color;
  uniform vec3 u_emissive;
  uniform float u_hasTex;
  uniform sampler2D u_tex;

  varying vec3 v_normal;
  varying vec2 v_uv;

  void main() {
    vec3 n = normalize(gl_FrontFacing ? v_normal : -v_normal);
    // Crisp 3-point sunlit + sky hemisphere + subtle cool rim lighting
    vec3 sunDir = normalize(vec3(0.55, 0.78, 0.30));
    vec3 fillDir = normalize(vec3(-0.62, 0.35, -0.58));
    float diffSun = max(dot(n, sunDir), 0.0);
    float diffFill = max(dot(n, fillDir), 0.0) * 0.34;
    float hemi = 0.5 + 0.5 * n.y;
    vec3 ambient = mix(vec3(0.24, 0.28, 0.36), vec3(0.42, 0.48, 0.58), hemi);

    vec4 base = u_color;
    if (u_hasTex > 0.5) {
      vec4 tex = texture2D(u_tex, v_uv);
      base = vec4(base.rgb * tex.rgb, base.a * tex.a);
    }
    if (base.a < 0.02) discard;

    vec3 lit = base.rgb * (ambient + vec3(0.95, 0.94, 0.90) * diffSun * 0.78 + vec3(0.65, 0.80, 1.0) * diffFill) + u_emissive;
    gl_FragColor = vec4(clamp(lit, 0.0, 1.0), base.a);
  }
`;

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(sh);
    gl.deleteShader(sh);
    throw new Error(`KML 3D shader error: ${info}`);
  }
  return sh;
}

function decodeDataUriText(uri) {
  const comma = uri.indexOf(',');
  if (comma === -1) return '';
  const meta = uri.slice(0, comma).toLowerCase();
  const body = uri.slice(comma + 1);
  if (meta.includes(';base64')) {
    const bin = atob(body);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8').decode(bytes);
  }
  return decodeURIComponent(body);
}

function resolveAssetHref(href, assets, resourceMap) {
  if (!href) return null;
  const clean = href.trim();
  if (clean.startsWith('data:')) return clean;

  const mapped = (resourceMap && resourceMap[clean]) || clean;
  if (!assets) return mapped;

  const norm = mapped.replace(/^\.\//, '').replace(/\\/g, '/');
  if (assets[norm]) return assets[norm];

  // Try case-insensitive or basename match inside KMZ bundle
  const lower = norm.toLowerCase();
  const base = lower.split('/').pop();
  for (const [k, v] of Object.entries(assets)) {
    const kl = k.replace(/^\.\//, '').toLowerCase();
    if (kl === lower || kl.endsWith(`/${base}`) || kl === base) {
      return v;
    }
  }
  return mapped;
}

/**
 * MapLibre GL JS v5 3D Custom Layer for rendering static & animated KML `<Model>`
 * (COLLADA `.dae`) assets across both 3D Globe and Mercator projections on all synced screens.
 */
export function createKmlModelLayer({ getActiveModels }) {
  let map = null;
  let gl = null;
  let program = null;
  let locs = null;
  let startTimeMs = performance.now();

  // Cache parsed COLLADA scenes by cacheKey (`href` or `docId::href`)
  const sceneCache = new Map();
  const pendingFetches = new Set();

  // Cache GPU buffers per primitive object
  const primGpuCache = new WeakMap();
  // Cache WebGL textures by resolved texture URL/dataURI
  const texCache = new Map();

  function getOrCreatePrimitiveGpu(prim) {
    if (!gl) return null;
    let entry = primGpuCache.get(prim);
    if (entry) return entry;

    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, prim.positions, gl.STATIC_DRAW);

    const normBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, prim.normals, gl.STATIC_DRAW);

    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, prim.uvs, gl.STATIC_DRAW);

    let vao = null;
    if (typeof gl.createVertexArray === 'function') {
      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);

      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.enableVertexAttribArray(locs.a_pos);
      gl.vertexAttribPointer(locs.a_pos, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
      gl.enableVertexAttribArray(locs.a_normal);
      gl.vertexAttribPointer(locs.a_normal, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
      gl.enableVertexAttribArray(locs.a_uv);
      gl.vertexAttribPointer(locs.a_uv, 2, gl.FLOAT, false, 0, 0);

      gl.bindVertexArray(null);
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    entry = { posBuf, normBuf, uvBuf, vao, count: prim.vertexCount };
    primGpuCache.set(prim, entry);
    return entry;
  }

  function getOrLoadTexture(resolvedHref) {
    if (!gl || !resolvedHref) return null;
    const cached = texCache.get(resolvedHref);
    if (cached) return cached.ready ? cached.tex : null;

    const entry = { tex: null, ready: false };
    texCache.set(resolvedHref, entry);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!gl) return;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.bindTexture(gl.TEXTURE_2D, null);
      entry.tex = tex;
      entry.ready = true;
      map?.triggerRepaint();
    };
    img.onerror = () => {
      entry.ready = false;
    };
    img.src = resolvedHref;
    return null;
  }

  function resolveScene(modelInst) {
    const key = `${modelInst.docId || ''}::${modelInst.href || modelInst.id}`;
    if (sceneCache.has(key)) return sceneCache.get(key);

    // 1. Check inline `daeXml` or bundled KMZ asset or `data:` URI immediately (synchronous!)
    let inlineXml = modelInst.daeXml || null;
    if (!inlineXml && modelInst.href) {
      const resolved = resolveAssetHref(modelInst.href, modelInst.assets, modelInst.resourceMap);
      if (typeof resolved === 'string') {
        if (resolved.trim().startsWith('<')) {
          inlineXml = resolved;
        } else if (resolved.startsWith('data:')) {
          try {
            inlineXml = decodeDataUriText(resolved);
          } catch {
            inlineXml = null;
          }
        } else if (/^https?:\/\//i.test(resolved) && !pendingFetches.has(key)) {
          pendingFetches.add(key);
          // Show sleek beacon while fetching remote .dae
          sceneCache.set(key, createFallbackBeaconScene());
          fetch(resolved)
            .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))))
            .then((xmlText) => {
              const parsed = parseColladaXml(xmlText);
              sceneCache.set(key, parsed);
              map?.triggerRepaint();
            })
            .catch(() => {
              // Keep graceful fallback beacon if remote .dae is offline or CORS-blocked
            })
            .finally(() => pendingFetches.delete(key));
          return sceneCache.get(key);
        }
      }
    }

    if (inlineXml) {
      try {
        const parsed = parseColladaXml(inlineXml);
        sceneCache.set(key, parsed);
        return parsed;
      } catch (err) {
        console.warn('[LG Earth 3D Model] COLLADA parse failed:', err.message);
      }
    }

    const fallback = createFallbackBeaconScene();
    sceneCache.set(key, fallback);
    return fallback;
  }

  return {
    id: 'lgearth-kml-models',
    type: 'custom',
    renderingMode: '3d',

    onAdd(mapInstance, glCtx) {
      map = mapInstance;
      gl = glCtx;
      startTimeMs = performance.now();

      const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
      program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);

      locs = {
        a_pos: gl.getAttribLocation(program, 'a_pos'),
        a_normal: gl.getAttribLocation(program, 'a_normal'),
        a_uv: gl.getAttribLocation(program, 'a_uv'),
        u_mvp: gl.getUniformLocation(program, 'u_mvp'),
        u_fallbackMvp: gl.getUniformLocation(program, 'u_fallbackMvp'),
        u_projTrans: gl.getUniformLocation(program, 'u_projTrans'),
        u_modelLocal: gl.getUniformLocation(program, 'u_modelLocal'),
        u_color: gl.getUniformLocation(program, 'u_color'),
        u_emissive: gl.getUniformLocation(program, 'u_emissive'),
        u_hasTex: gl.getUniformLocation(program, 'u_hasTex'),
        u_tex: gl.getUniformLocation(program, 'u_tex'),
      };
    },

    onRemove() {
      if (gl && program) {
        gl.deleteProgram(program);
      }
      for (const entry of texCache.values()) {
        if (gl && entry.tex) gl.deleteTexture(entry.tex);
      }
      texCache.clear();
      sceneCache.clear();
      program = null;
      gl = null;
      map = null;
    },

    render(glCtx, options) {
      if (!program || !map) return;
      const models = getActiveModels?.() || [];
      if (!models.length) return;

      const projData = options?.defaultProjectionData;
      const mainMatrix = projData?.mainMatrix;
      if (!mainMatrix) return;
      const fallbackMatrix = projData?.fallbackMatrix || mainMatrix;
      const rawTrans = projData?.projectionTransition ?? 0;
      const isTransitioning =
        rawTrans > 0.001 &&
        rawTrans < 0.999 &&
        Boolean(map.transform?._mercatorTransform?.getMatrixForModel) &&
        Boolean(map.transform?._verticalPerspectiveTransform?.getMatrixForModel);

      const animTimeSec = (performance.now() - startTimeMs) / 1000;
      let needsNextFrame = false;

      glCtx.useProgram(program);
      glCtx.uniform1f(locs.u_projTrans, isTransitioning ? rawTrans : 1.0);
      glCtx.enable(glCtx.DEPTH_TEST);
      glCtx.depthMask(true);
      glCtx.depthFunc(glCtx.LEQUAL);
      glCtx.enable(glCtx.BLEND);
      glCtx.blendFunc(glCtx.SRC_ALPHA, glCtx.ONE_MINUS_SRC_ALPHA);
      glCtx.disable(glCtx.CULL_FACE);

      for (const m of models) {
        if (!Number.isFinite(m.lng) || !Number.isFinite(m.lat)) continue;
        const scene = resolveScene(m);
        if (!scene) continue;
        if (scene.hasAnimation) needsNextFrame = true;

        const alt = Number.isFinite(m.altitude) ? m.altitude : 0;
        const baseModelMat = isTransitioning
          ? map.transform._verticalPerspectiveTransform.getMatrixForModel([m.lng, m.lat], alt)
          : map.transform.getMatrixForModel([m.lng, m.lat], alt);
        if (!baseModelMat) continue;
        const fallbackBaseMat = isTransitioning
          ? map.transform._mercatorTransform.getMatrixForModel([m.lng, m.lat], alt)
          : null;

        // Apply KML <Orientation> (heading clockwise around +Y up, tilt around +X east, roll around -Z north)
        // and KML <Scale> (x, y, z) in local East-Up-North meter frame!
        const headingRad = -((Number(m.heading) || 0) * Math.PI) / 180;
        const tiltRad = ((Number(m.tilt) || 0) * Math.PI) / 180;
        const rollRad = -((Number(m.roll) || 0) * Math.PI) / 180;
        const sx = Number.isFinite(m.scaleX) && m.scaleX > 0 ? m.scaleX : 1;
        const sy = Number.isFinite(m.scaleY) && m.scaleY > 0 ? m.scaleY : 1;
        const sz = Number.isFinite(m.scaleZ) && m.scaleZ > 0 ? m.scaleZ : 1;

        let orientMat = mat4RotateY(headingRad);
        if (Math.abs(tiltRad) > 1e-5) orientMat = mat4Multiply(orientMat, mat4RotateX(tiltRad));
        if (Math.abs(rollRad) > 1e-5) orientMat = mat4Multiply(orientMat, mat4RotateZ(rollRad));
        // Note KML <Scale> is in model space (X=east, Y=north, Z=up for Z_UP); map into our Y-up frame cleanly:
        const scaleMat = scene.upAxis === 'Z_UP' ? mat4Scale(sx, sz, sy) : mat4Scale(sx, sy, sz);
        const instLocal = mat4Multiply(orientMat, scaleMat);

        const draws = evaluateColladaScene(scene, m.animTimeSec ?? animTimeSec);
        for (const d of draws) {
          const gpu = getOrCreatePrimitiveGpu(d.primitive);
          if (!gpu || gpu.count <= 0) continue;

          const modelLocal = mat4Multiply(instLocal, d.worldMatrix);
          const worldMat = mat4Multiply(baseModelMat, modelLocal);
          const mvp = mat4Multiply(mainMatrix, worldMat);

          glCtx.uniformMatrix4fv(locs.u_mvp, false, mvp);
          if (fallbackBaseMat) {
            const fbMvp = mat4Multiply(fallbackMatrix, mat4Multiply(fallbackBaseMat, modelLocal));
            glCtx.uniformMatrix4fv(locs.u_fallbackMvp, false, fbMvp);
          } else {
            glCtx.uniformMatrix4fv(locs.u_fallbackMvp, false, mvp);
          }
          glCtx.uniformMatrix4fv(locs.u_modelLocal, false, modelLocal);

          const col = d.material?.color || [0.75, 0.85, 1.0, 1.0];
          const emi = d.material?.emissive || [0, 0, 0];
          glCtx.uniform4f(locs.u_color, col[0], col[1], col[2], col[3] ?? 1);
          glCtx.uniform3f(locs.u_emissive, emi[0], emi[1], emi[2]);

          let boundTex = null;
          if (d.material?.textureHref) {
            const resolvedTex = resolveAssetHref(d.material.textureHref, m.assets, m.resourceMap);
            boundTex = getOrLoadTexture(resolvedTex);
          }
          if (boundTex) {
            glCtx.activeTexture(glCtx.TEXTURE0);
            glCtx.bindTexture(glCtx.TEXTURE_2D, boundTex);
            glCtx.uniform1i(locs.u_tex, 0);
            glCtx.uniform1f(locs.u_hasTex, 1.0);
          } else {
            glCtx.uniform1f(locs.u_hasTex, 0.0);
          }

          if (gpu.vao) {
            glCtx.bindVertexArray(gpu.vao);
            glCtx.drawArrays(glCtx.TRIANGLES, 0, gpu.count);
            glCtx.bindVertexArray(null);
          } else {
            glCtx.bindBuffer(glCtx.ARRAY_BUFFER, gpu.posBuf);
            glCtx.enableVertexAttribArray(locs.a_pos);
            glCtx.vertexAttribPointer(locs.a_pos, 3, glCtx.FLOAT, false, 0, 0);

            glCtx.bindBuffer(glCtx.ARRAY_BUFFER, gpu.normBuf);
            glCtx.enableVertexAttribArray(locs.a_normal);
            glCtx.vertexAttribPointer(locs.a_normal, 3, glCtx.FLOAT, false, 0, 0);

            glCtx.bindBuffer(glCtx.ARRAY_BUFFER, gpu.uvBuf);
            glCtx.enableVertexAttribArray(locs.a_uv);
            glCtx.vertexAttribPointer(locs.a_uv, 2, glCtx.FLOAT, false, 0, 0);

            glCtx.drawArrays(glCtx.TRIANGLES, 0, gpu.count);
          }
        }
      }

      if (needsNextFrame) {
        map.triggerRepaint();
      }
    },
  };
}
