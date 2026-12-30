/**
 * HM08 WebGL 3D Quad-Wireframe Human Body Renderer (CC0 MakeHuman HM08).
 * Loads ./hm08_body.bin once (100% offline, zero CDN) and renders real sculpted
 * female & male anatomical quad meshes with live morph targets for all 11 Body
 * Builder controls and smooth 360-degree rotation.
 */

let _hm08Promise = null;
let _hm08Data = null;

export function loadHM08() {
  if (_hm08Data) return Promise.resolve(_hm08Data);
  if (_hm08Promise) return _hm08Promise;

  const binUrl = new URL("./hm08_body.bin", import.meta.url);
  _hm08Promise = fetch(binUrl)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status} loading hm08_body.bin`);
      return r.arrayBuffer();
    })
    .then((buf) => {
      const dv = new DataView(buf);
      const hlen = dv.getUint32(0, true);
      const headerText = new TextDecoder("utf-8").decode(new Uint8Array(buf, 4, hlen));
      const hdr = JSON.parse(headerText);
      const { nv, ne, nt, scale, femaleH, maleH, anchors, morphs } = hdr;

      let off = 4 + hlen;
      const fI16 = new Int16Array(buf, off, nv * 3);
      off += nv * 3 * 2;
      const mI16 = new Int16Array(buf, off, nv * 3);
      off += nv * 3 * 2;
      const edges = new Uint16Array(buf, off, ne * 2);
      off += ne * 2 * 2;
      const tris = new Uint16Array(buf, off, nt * 3);
      off += nt * 3 * 2;

      const inv = 1.0 / scale;
      const femaleVerts = new Float32Array(nv * 3);
      const maleVerts = new Float32Array(nv * 3);
      for (let i = 0; i < nv * 3; i++) {
        femaleVerts[i] = fI16[i] * inv;
        maleVerts[i] = mI16[i] * inv;
      }

      const morphMap = {};
      for (const m of morphs) {
        const mOff = 4 + hlen + m.offset;
        const idxs = new Uint16Array(buf, mOff, m.count);
        const deltasRaw = new Int16Array(buf, mOff + m.count * 2, m.count * 3);
        const deltas = new Float32Array(m.count * 3);
        for (let i = 0; i < m.count * 3; i++) deltas[i] = deltasRaw[i] * inv;
        morphMap[m.name] = { count: m.count, idxs, deltas };
      }

      // Precompute nearest vertex index for each anatomical callout anchor
      // so dots ride directly on the moving morphed skin!
      const anchorVertIdx = { WOMAN: {}, MAN: {} };
      for (const g of ["WOMAN", "MAN"]) {
        const vs = g === "MAN" ? maleVerts : femaleVerts;
        for (const [k, pt] of Object.entries(anchors[g] || {})) {
          let bestI = 0;
          let bestD = Infinity;
          for (let i = 0; i < nv; i++) {
            const dx = vs[i * 3] - pt[0];
            const dy = vs[i * 3 + 1] - pt[1];
            const dz = vs[i * 3 + 2] - pt[2];
            const d = dx * dx + dy * dy + dz * dz;
            if (d < bestD) {
              bestD = d;
              bestI = i;
            }
          }
          anchorVertIdx[g][k] = bestI;
        }
      }

      _hm08Data = {
        nv,
        ne,
        nt,
        femaleH: femaleH || 1.0,
        maleH: maleH || 1.088,
        femaleVerts,
        maleVerts,
        edges,
        tris,
        morphMap,
        anchors,
        anchorVertIdx,
      };
      return _hm08Data;
    })
    .catch((err) => {
      console.error("[CharacterStudio] Failed to load HM08 human mesh:", err);
      _hm08Promise = null;
      return null;
    });

  return _hm08Promise;
}

export function computeMorphWeights(getVal, isMan) {
  const weights = {};
  const add = (name, w) => {
    if (!w) return;
    weights[name] = (weights[name] || 0) + w;
  };

  const pfx = isMan ? "m_" : "f_";
  const build = getVal("build_preset") || "Fit-curvy";
  if (build === "Slim") {
    add(pfx + "weight_dec", 0.95);
    add(pfx + "muscle_dec", 0.35);
  } else if (build === "Petite") {
    add(pfx + "weight_dec", 0.85);
    add(pfx + "muscle_dec", 0.45);
  } else if (build === "Tall & Slender") {
    add(pfx + "weight_dec", 0.85);
    add(pfx + "muscle_dec", 0.25);
  } else if (build === "Fit-curvy") {
    add(pfx + "muscle_inc", 0.35);
    if (!isMan) add("hourglass", 0.45);
  } else if (build === "Athletic / Fit") {
    add(pfx + "muscle_inc", 0.85);
    add(pfx + "weight_dec", 0.20);
  } else if (build === "Curvy / Hourglass") {
    if (!isMan) add("hourglass", 1.0);
    add(pfx + "weight_inc", 0.35);
    add("hips_inc", 0.45);
    add("waist_narrow", 0.35);
  } else if (build === "Soft / Average") {
    add(pfx + "weight_inc", 0.70);
    add(pfx + "muscle_dec", 0.35);
  } else if (build === "Muscular") {
    add(pfx + "muscle_inc", 1.40);
    add(pfx + "weight_dec", 0.15);
  }

  // Shoulders
  const sh = getVal("shoulders");
  if (sh === "Narrow") add("shoulders_dec", 0.95);
  else if (sh === "Balanced") add("shoulders_inc", 0.15);
  else if (sh === "Broad") add("shoulders_inc", 0.95);
  else if (sh === "Very broad") add("shoulders_inc", 1.50);

  // Waist (true radial cinch/expand strictly on torso)
  const wa = getVal("waist");
  if (wa === "Very slim") add("waist_narrow", 1.25);
  else if (wa === "Slim") add("waist_narrow", 0.75);
  else if (wa === "Defined") add("waist_narrow", 0.35);
  else if (wa === "Average") add("waist_wide", 0.55);
  else if (wa === "Soft") add("waist_wide", 1.15);

  // Hips
  const hi = getVal("hips");
  if (hi === "Narrow") add("hips_dec", 1.0);
  else if (hi === "Wide") add("hips_inc", 0.95);
  else if (hi === "Curvy") add("hips_inc", 1.45);

  // Thighs
  const th = getVal("thighs");
  if (th === "Slender") add("thighs_dec", 1.0);
  else if (th === "Toned") add("thighs_inc", 0.35);
  else if (th === "Athletic") add("thighs_inc", 0.70);
  else if (th === "Curvy") add("thighs_inc", 1.10);
  else if (th === "Thick") add("thighs_inc", 1.55);

  // Bust (WOMAN) / Chest (MAN)
  const bu = getVal("bust");
  if (isMan) {
    if (bu === "Small") add("pec_dec", 1.0);
    else if (bu === "Medium") add("pec_inc", 0.40);
    else if (bu === "Full") add("pec_inc", 1.05);
    else if (bu === "Very full") add("pec_inc", 1.60);
  } else {
    if (bu === "Small") add("bust_dec", 1.0);
    else if (bu === "Medium") add("bust_inc", 0.35);
    else if (bu === "Full") add("bust_inc", 0.95);
    else if (bu === "Very full") add("bust_inc", 1.45);
  }

  // Stomach
  const st = getVal("stomach");
  if (st === "Flat") add("stomach_tone", 0.85);
  else if (st === "Toned") add("stomach_tone", 0.65);
  else if (st === "Defined abs") add("stomach_tone", 1.25);
  else if (st === "Soft") add("stomach_soft", 0.95);

  // Glutes
  const gl = getVal("glutes");
  if (gl === "Slim") add("glutes_dec", 1.0);
  else if (gl === "Toned") add("glutes_inc", 0.45);
  else if (gl === "Sculpted") add("glutes_inc", 1.0);
  else if (gl === "Full") add("glutes_inc", 1.55);

  // Arms
  const ar = getVal("arms");
  if (ar === "Slender") add("arms_dec", 1.0);
  else if (ar === "Toned") add("arms_inc", 0.45);
  else if (ar === "Athletic") add("arms_inc", 1.0);
  else if (ar === "Muscular") add("arms_inc", 1.55);

  // Calves
  const ca = getVal("calves");
  if (ca === "Slim") add("calves_dec", 1.0);
  else if (ca === "Toned") add("calves_inc", 0.45);
  else if (ca === "Athletic") add("calves_inc", 1.0);
  else if (ca === "Muscular") add("calves_inc", 1.55);

  const heightMap = {
    Auto: 1.0,
    '5\'0" (152 cm)': 0.92,
    '5\'2" (157 cm)': 0.95,
    '5\'4" (163 cm)': 0.98,
    '5\'6" (168 cm)': 1.0,
    '5\'8" (173 cm)': 1.03,
    '5\'10" (178 cm)': 1.06,
    '6\'0" (183 cm)': 1.09,
  };
  const hScale = heightMap[getVal("height")] ?? 1.0;

  return { weights, hScale };
}

function buildMorphedVerts(data, isMan, weights, outBuf) {
  const src = isMan ? data.maleVerts : data.femaleVerts;
  outBuf.set(src);
  for (const [name, w] of Object.entries(weights)) {
    const m = data.morphMap[name];
    if (!m || !w) continue;
    const { count, idxs, deltas } = m;
    for (let i = 0; i < count; i++) {
      const vi = idxs[i] * 3;
      const di = i * 3;
      outBuf[vi] += deltas[di] * w;
      outBuf[vi + 1] += deltas[di + 1] * w;
      outBuf[vi + 2] += deltas[di + 2] * w;
    }
  }
}

export class HM08Viewport {
  constructor(canvas, onReady) {
    this.canvas = canvas;
    this.data = null;
    this.morphed = null;
    this.gl = null;
    this.progLine = null;
    this.progFill = null;
    this.vboPos = null;
    this.iboEdges = null;
    this.iboTris = null;
    this.lastKey = "";
    this.usingFallback = false;

    this._initGL();
    loadHM08().then((d) => {
      this.data = d;
      if (d) {
        this.morphed = new Float32Array(d.nv * 3);
        this._uploadStaticIndices();
      }
      onReady?.();
    });
  }

  _initGL() {
    let gl = null;
    try {
      gl = this.canvas.getContext("webgl", { alpha: true, antialias: true, depth: true, premultipliedAlpha: false });
    } catch (_) {}
    if (!gl) {
      this.usingFallback = true;
      return;
    }
    this.gl = gl;

    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.warn("[HM08] Shader error:", gl.getShaderInfoLog(s));
        return null;
      }
      return s;
    };
    const link = (vsSrc, fsSrc) => {
      const p = gl.createProgram();
      const vs = compile(gl.VERTEX_SHADER, vsSrc);
      const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
      if (!vs || !fs) return null;
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      return p;
    };

    const vsCommon = `
      attribute vec3 aPos;
      uniform mat4 uRot;
      uniform vec2 uScale;
      uniform float uCenterY;
      uniform float uFov;
      varying float vDepth;
      void main() {
        vec4 p = uRot * vec4(aPos.x, aPos.y - uCenterY, aPos.z, 1.0);
        float zDist = uFov - p.z;
        float k = uFov / zDist;
        gl_Position = vec4(p.x * uScale.x * k, p.y * uScale.y * k, -p.z * 0.8, 1.0);
        vDepth = p.z;
      }
    `;

    // Wireframe cyan shader: front edges bright electric cyan, back edges dimmer teal
    const fsLine = `
      precision mediump float;
      varying float vDepth;
      void main() {
        float t = clamp((vDepth + 0.14) / 0.28, 0.0, 1.0);
        vec3 backCol = vec3(0.06, 0.42, 0.62);
        vec3 frontCol = vec3(0.30, 0.89, 1.00);
        vec3 col = mix(backCol, frontCol, pow(t, 0.9));
        float alpha = mix(0.22, 0.88, t);
        gl_FragColor = vec4(col, alpha);
      }
    `;

    // Translucent dark-navy body core for clean X-ray holographic depth
    const fsFill = `
      precision mediump float;
      void main() {
        gl_FragColor = vec4(0.02, 0.09, 0.17, 0.42);
      }
    `;

    this.progLine = link(vsCommon, fsLine);
    this.progFill = link(vsCommon, fsFill);
    this.vboPos = gl.createBuffer();
    this.iboEdges = gl.createBuffer();
    this.iboTris = gl.createBuffer();
  }

  _uploadStaticIndices() {
    if (!this.gl || !this.data) return;
    const gl = this.gl;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.iboEdges);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.data.edges, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.iboTris);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.data.tris, gl.STATIC_DRAW);
  }

  render(getVal, isMan, yawDeg, pitchDeg) {
    const rect = this.canvas.getBoundingClientRect();
    const cw = Math.max(180, Math.round(rect.width || 260));
    const ch = Math.max(260, Math.round(rect.height || 360));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (this.canvas.width !== cw * dpr || this.canvas.height !== ch * dpr) {
      this.canvas.width = cw * dpr;
      this.canvas.height = ch * dpr;
    }

    if (!this.data || !this.morphed) {
      return {};
    }

    const { weights, hScale } = computeMorphWeights(getVal, isMan);
    const key = `${isMan ? "M" : "F"}|${JSON.stringify(weights)}`;
    if (key !== this.lastKey) {
      this.lastKey = key;
      buildMorphedVerts(this.data, isMan, weights, this.morphed);
      if (this.gl) {
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.vboPos);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, this.morphed, this.gl.DYNAMIC_DRAW);
      }
    }

    const baseH = isMan ? this.data.maleH : this.data.femaleH;
    const centerY = baseH * 0.5;
    const fov = 3.2;

    const yaw = (yawDeg * Math.PI) / 180;
    const pitch = (pitchDeg * Math.PI) / 180;
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch), sinP = Math.sin(pitch);

    // Rotation matrix matching exact JS projection for callout dots
    const uRot = new Float32Array([
      cosY,          -sinY * sinP,  -sinY * cosP, 0,
      0,              cosP,         -sinP,        0,
      sinY,           cosY * sinP,   cosY * cosP, 0,
      0,              0,             0,           1,
    ]);

    const aspect = cw / ch;
    const fitY = (1.76 / baseH) * hScale; // fits comfortably top-to-bottom in clip space [-1..1]
    const fitX = fitY / aspect;

    if (this.gl && this.progLine && this.progFill) {
      const gl = this.gl;
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.DEPTH_TEST);

      // Pass 1: Faint dark-navy body occlusion core (back edges remain faintly visible!)
      gl.useProgram(this.progFill);
      const pLocF = gl.getAttribLocation(this.progFill, "aPos");
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vboPos);
      gl.enableVertexAttribArray(pLocF);
      gl.vertexAttribPointer(pLocF, 3, gl.FLOAT, false, 0, 0);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.progFill, "uRot"), false, uRot);
      gl.uniform2f(gl.getUniformLocation(this.progFill, "uScale"), fitX, fitY);
      gl.uniform1f(gl.getUniformLocation(this.progFill, "uCenterY"), centerY);
      gl.uniform1f(gl.getUniformLocation(this.progFill, "uFov"), fov);
      gl.depthMask(false);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.iboTris);
      gl.drawElements(gl.TRIANGLES, this.data.nt * 3, gl.UNSIGNED_SHORT, 0);

      // Pass 2: Dense electric-cyan quad wireframe
      gl.useProgram(this.progLine);
      const pLocL = gl.getAttribLocation(this.progLine, "aPos");
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vboPos);
      gl.enableVertexAttribArray(pLocL);
      gl.vertexAttribPointer(pLocL, 3, gl.FLOAT, false, 0, 0);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.progLine, "uRot"), false, uRot);
      gl.uniform2f(gl.getUniformLocation(this.progLine, "uScale"), fitX, fitY);
      gl.uniform1f(gl.getUniformLocation(this.progLine, "uCenterY"), centerY);
      gl.uniform1f(gl.getUniformLocation(this.progLine, "uFov"), fov);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.iboEdges);
      gl.drawElements(gl.LINES, this.data.ne * 2, gl.UNSIGNED_SHORT, 0);
    }

    // Project live morphed anchor vertices into CSS pixel coordinates on canvas
    const out = {};
    const idxs = this.data.anchorVertIdx[isMan ? "MAN" : "WOMAN"] || {};
    for (const [k, vi] of Object.entries(idxs)) {
      const ax = this.morphed[vi * 3];
      const ay = this.morphed[vi * 3 + 1] - centerY;
      const az = this.morphed[vi * 3 + 2];

      const rx = ax * cosY + az * sinY;
      const rz0 = -ax * sinY + az * cosY;
      const ry = ay * cosP + rz0 * sinP;
      const rz = -ay * sinP + rz0 * cosP;

      const kk = fov / (fov - rz);
      const ndcX = rx * fitX * kk;
      const ndcY = ry * fitY * kk;
      out[k] = {
        x: (ndcX * 0.5 + 0.5) * cw,
        y: (0.5 - ndcY * 0.5) * ch,
        z: rz,
      };
    }
    return out;
  }
}
