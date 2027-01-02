/**
 * HM08 WebGL 3D Human Body Renderer (CC0 MakeHuman HM08).
 * Loads ./hm08_body.bin once (100% offline, zero CDN) and renders real sculpted
 * female & male anatomical quad meshes in either:
 *  - "wire": dense electric-cyan quad wireframe (matching blueprint reference)
 *  - "skin": realistic studio-lit human skin shading with smooth vertex normals
 * Supports live morph targets for all 11 Body Builder controls & 360° rotation.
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

function sliderToSigned(s) {
  // Smooth bounded curve keeping MakeHuman HM08 linear morphs clean (ZERO spikes/flaps!)
  // 0 -> -1.15, 100 -> 0.0, 200 -> +1.35 (realistic obese/heavy), 1000 -> +2.15 (smooth max morph)
  const v = Number.isFinite(s) ? Math.max(0, Math.min(1000, s)) : 100;
  if (Math.abs(v - 100) < 0.5) return 0;
  if (v < 100) return -((100 - v) / 100.0) * 1.15;
  if (v <= 200) return ((v - 100) / 100.0) * 1.35;
  return 1.35 + Math.tanh((v - 200) / 360.0) * 0.80;
}

function sliderExcessVolume(s) {
  // Extra smooth radial volume expansion strictly for values > 200 (200 -> 0, 1000 -> 1.0)
  const v = Number.isFinite(s) ? Math.max(0, Math.min(1000, s)) : 100;
  if (v <= 200) return 0;
  return Math.min(1.0, (v - 200) / 800.0);
}

export function computeMorphWeights(getVal, isMan, getSlider = null) {
  const weights = {};
  const add = (name, w) => {
    if (!w) return;
    weights[name] = (weights[name] || 0) + w;
  };
  const sv = (k) => (getSlider ? getSlider(k) : null);
  const pfx = isMan ? "m_" : "f_";

  const addSliderPair = (val, negMorph, posMorph, negScale = 1.0, posScale = 1.0) => {
    const s = sliderToSigned(val);
    if (s < 0) add(negMorph, -s * negScale);
    else if (s > 0) add(posMorph, s * posScale);
  };

  // BUILD (slider 0..1000: 100 neutral, 200 obese/heavy, up to 1000 extreme)
  const buildS = sv("build_preset");
  const build = getVal("build_preset") || "Fit-curvy";
  if (build === "Muscular" && (buildS == null || buildS <= 200)) {
    const w = buildS != null ? Math.max(0.2, sliderToSigned(buildS)) : 1.4;
    add(pfx + "muscle_inc", w);
    add(pfx + "weight_dec", 0.12);
  } else if (build === "Athletic / Fit" && buildS != null && buildS >= 100 && buildS <= 145) {
    add(pfx + "muscle_inc", 0.75 + (buildS - 100) * 0.015);
    add(pfx + "weight_dec", 0.18);
  } else if (build === "Curvy / Hourglass" && buildS != null && buildS >= 120 && buildS <= 165) {
    if (!isMan) add("hourglass", 0.95);
    add(pfx + "weight_inc", (buildS - 100) / 80);
    add("hips_inc", 0.45);
    add("waist_narrow", 0.25);
  } else if (buildS != null) {
    const s = sliderToSigned(buildS);
    if (s < 0) {
      add(pfx + "weight_dec", -s * 0.95);
      add(pfx + "muscle_dec", -s * 0.45);
    } else if (s > 0) {
      // Smooth heavy/obese body mass expansion (strong at 200, dramatic up to 1000!)
      add(pfx + "weight_inc", s * 1.15);
      add("stomach_soft", Math.min(4.0, s * 0.55));
      add("hips_inc", s * 0.35);
      add("thighs_inc", s * 0.38);
      add("waist_wide", s * 0.42);
      if (!isMan) add("bust_inc", s * 0.22);
    }
  } else if (build === "Fit-curvy") {
    add(pfx + "muscle_inc", 0.35);
    if (!isMan) add("hourglass", 0.45);
  }

  // Shoulders
  const shS = sv("shoulders");
  if (shS != null) addSliderPair(shS, "shoulders_dec", "shoulders_inc", 0.95, 0.95);
  else {
    const sh = getVal("shoulders");
    if (sh === "Narrow") add("shoulders_dec", 0.95);
    else if (sh === "Balanced") add("shoulders_inc", 0.15);
    else if (sh === "Athletic") add("shoulders_inc", 0.65);
    else if (sh === "Broad") add("shoulders_inc", 0.95);
    else if (sh === "Very broad") add("shoulders_inc", 1.50);
  }

  // Waist (true radial cinch/expand strictly on torso)
  const waS = sv("waist");
  if (waS != null) addSliderPair(waS, "waist_narrow", "waist_wide", 0.90, 0.95);
  else {
    const wa = getVal("waist");
    if (wa === "Very slim") add("waist_narrow", 1.25);
    else if (wa === "Slim") add("waist_narrow", 0.75);
    else if (wa === "Defined") add("waist_narrow", 0.35);
    else if (wa === "Average") add("waist_wide", 0.55);
    else if (wa === "Soft") add("waist_wide", 1.15);
    else if (wa === "Thick / Heavy") add("waist_wide", 1.65);
  }

  // Hips
  const hiS = sv("hips");
  if (hiS != null) addSliderPair(hiS, "hips_dec", "hips_inc", 1.0, 1.0);
  else {
    const hi = getVal("hips");
    if (hi === "Narrow") add("hips_dec", 1.0);
    else if (hi === "Wide") add("hips_inc", 0.95);
    else if (hi === "Curvy") add("hips_inc", 1.45);
    else if (hi === "Very wide / Heavy") add("hips_inc", 1.75);
  }

  // Thighs
  const thS = sv("thighs");
  if (thS != null) addSliderPair(thS, "thighs_dec", "thighs_inc", 1.0, 1.0);
  else {
    const th = getVal("thighs");
    if (th === "Slender") add("thighs_dec", 1.0);
    else if (th === "Toned") add("thighs_inc", 0.35);
    else if (th === "Athletic") add("thighs_inc", 0.70);
    else if (th === "Curvy") add("thighs_inc", 1.10);
    else if (th === "Thick") add("thighs_inc", 1.55);
    else if (th === "Heavy / Very thick") add("thighs_inc", 1.80);
  }

  // Bust (WOMAN) / Chest (MAN)
  const buS = sv("bust");
  if (buS != null) {
    if (isMan) addSliderPair(buS, "pec_dec", "pec_inc", 1.0, 1.05);
    else addSliderPair(buS, "bust_dec", "bust_inc", 1.0, 0.95);
  } else {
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
  }

  // Stomach
  const stS = sv("stomach");
  if (stS != null) addSliderPair(stS, "stomach_tone", "stomach_soft", 0.95, 0.95);
  else {
    const st = getVal("stomach");
    if (st === "Flat") add("stomach_tone", 0.85);
    else if (st === "Toned") add("stomach_tone", 0.65);
    else if (st === "Defined abs") add("stomach_tone", 1.25);
    else if (st === "Soft") add("stomach_soft", 0.95);
    else if (st === "Heavy / Prominent") add("stomach_soft", 1.65);
  }

  // Glutes
  const glS = sv("glutes");
  if (glS != null) addSliderPair(glS, "glutes_dec", "glutes_inc", 1.0, 1.05);
  else {
    const gl = getVal("glutes");
    if (gl === "Slim") add("glutes_dec", 1.0);
    else if (gl === "Toned") add("glutes_inc", 0.45);
    else if (gl === "Sculpted") add("glutes_inc", 1.0);
    else if (gl === "Full") add("glutes_inc", 1.55);
  }

  // Arms
  const arS = sv("arms");
  if (arS != null) addSliderPair(arS, "arms_dec", "arms_inc", 1.0, 1.05);
  else {
    const ar = getVal("arms");
    if (ar === "Slender") add("arms_dec", 1.0);
    else if (ar === "Toned") add("arms_inc", 0.45);
    else if (ar === "Athletic") add("arms_inc", 1.0);
    else if (ar === "Muscular") add("arms_inc", 1.55);
    else if (ar === "Soft") add("arms_dec", 0.35);
  }

  // Calves
  const caS = sv("calves");
  if (caS != null) addSliderPair(caS, "calves_dec", "calves_inc", 1.0, 1.05);
  else {
    const ca = getVal("calves");
    if (ca === "Slim" || ca === "Slender") add("calves_dec", 1.0);
    else if (ca === "Toned") add("calves_inc", 0.45);
    else if (ca === "Athletic") add("calves_inc", 1.0);
    else if (ca === "Full") add("calves_inc", 1.25);
    else if (ca === "Muscular") add("calves_inc", 1.55);
  }

  // Height slider 0..1000: 100 -> 1.0x, 200 -> 1.18x, 1000 -> 1.85x (auto-zoomed in render!)
  const hS = sv("height");
  let hScale = 1.0;
  if (hS != null) {
    if (hS <= 100) hScale = 0.80 + (hS / 100) * 0.20;
    else if (hS <= 200) hScale = 1.0 + ((hS - 100) / 100) * 0.18;
    else hScale = 1.18 + ((hS - 200) / 800) * 0.67;
  } else {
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
    hScale = heightMap[getVal("height")] ?? 1.0;
  }

  // Excess smooth radial volume boost strictly above slider 200 (zero flapping spikes!)
  const excess = {
    build: sliderExcessVolume(sv("build_preset")),
    waist: sliderExcessVolume(sv("waist")),
    hips: sliderExcessVolume(sv("hips")),
    stomach: sliderExcessVolume(sv("stomach")),
    bust: sliderExcessVolume(sv("bust")),
  };
  return { weights, hScale, excess };
}

function buildMorphedVerts(data, isMan, weights, outBuf, excess = null) {
  const src = isMan ? data.maleVerts : data.femaleVerts;
  outBuf.set(src);
  for (const [name, w] of Object.entries(weights)) {
    const m = data.morphMap[name];
    if (!m || !w) continue;
    // Clamp linear MakeHuman morphs to their clean anatomical envelope
    const safeW = name === "bust_inc" ? Math.min(w, 1.75) : (name === "stomach_soft" ? Math.min(w, 1.45) : Math.min(w, 2.3));
    const { count, idxs, deltas } = m;
    const isBustInc = name === "bust_inc";
    for (let i = 0; i < count; i++) {
      const vi = idxs[i] * 3;
      const di = i * 3;
      outBuf[vi] += deltas[di] * safeW;
      // MakeHuman's breast-volume-inc bakes in heavy downward sag (dy ≈ -1.15*dz),
      // dragging high sliders far down toward the waist. Dampen downward Y-droop
      // so larger busts stay naturally lifted on the pectoral line.
      const dyRaw = deltas[di + 1];
      const dy = isBustInc && dyRaw < 0 ? dyRaw * 0.18 : dyRaw;
      outBuf[vi + 1] += dy * safeW;
      outBuf[vi + 2] += deltas[di + 2] * safeW;
    }
  }
  if (!excess) return;
  const { build = 0, waist = 0, hips = 0, stomach = 0, bust = 0 } = excess;
  if (build <= 0 && waist <= 0 && hips <= 0 && stomach <= 0 && bust <= 0) return;

  const hNorm = isMan ? data.maleH : data.femaleH;
  const gauss = (v, c, s) => Math.exp(-Math.pow((v - c) / s, 2));
  for (let i = 0; i < data.nv; i++) {
    const k = i * 3;
    let x = outBuf[k];
    const y = outBuf[k + 1];
    let z = outBuf[k + 2];
    const yn = y / hNorm;
    // Keep head (yn > 0.87) and feet (yn < 0.08) untouched
    if (yn > 0.87 || yn < 0.08) continue;

    // Torso/belly/hip radial expansion (never sharp flaps!)
    const inTorso = Math.abs(x) < 0.16;
    if (build > 0 && inTorso) {
      const wTorso = gauss(yn, 0.56, 0.19);
      const sx = 1.0 + build * 0.42 * wTorso;
      const sz = 1.0 + build * 0.48 * wTorso;
      x *= sx;
      z *= sz;
    }
    if (waist > 0 && inTorso) {
      const wWaist = gauss(yn, 0.62, 0.08);
      x *= 1.0 + waist * 0.35 * wWaist;
      z *= 1.0 + waist * 0.32 * wWaist;
    }
    if (hips > 0 && inTorso) {
      const wHip = gauss(yn, 0.51, 0.09);
      x *= 1.0 + hips * 0.38 * wHip;
      z *= 1.0 + hips * 0.28 * wHip;
    }
    if (stomach > 0 && inTorso && z > 0) {
      const wSt = gauss(yn, 0.58, 0.085);
      z += stomach * 0.09 * wSt * Math.min(1.0, z / 0.05);
    }
    if (bust > 0 && inTorso && z > -0.02) {
      // Smooth spherical 3D volume expansion in X, Y, and Z (avoids flat cone shelves in depth maps!)
      const cx = x >= 0 ? 0.056 : -0.056;
      const cy = 0.728 * hNorm;
      const cz = 0.050;
      const dx = x - cx;
      const dy = y - cy;
      const dz = z - cz;
      const r = Math.hypot(dx / 0.058, dy / 0.068, dz / 0.065);
      const wBu = Math.exp(-r * r * 1.15);
      const grow = bust * 0.044 * wBu;
      const nr = Math.hypot(dx, dy, dz) || 1.0;
      x += (dx / nr) * grow * 0.60;
      outBuf[k + 1] = y + (dy / nr) * grow * 0.35;
      z += (dz / nr) * grow * 0.85 + grow * 0.42;
    }
    outBuf[k] = x;
    outBuf[k + 2] = z;
  }
}

function computeSmoothNormals(verts, tris, nt, nv, outNorm) {
  outNorm.fill(0);
  for (let t = 0; t < nt; t++) {
    const i0 = tris[t * 3] * 3;
    const i1 = tris[t * 3 + 1] * 3;
    const i2 = tris[t * 3 + 2] * 3;
    const ax = verts[i1] - verts[i0];
    const ay = verts[i1 + 1] - verts[i0 + 1];
    const az = verts[i1 + 2] - verts[i0 + 2];
    const bx = verts[i2] - verts[i0];
    const by = verts[i2 + 1] - verts[i0 + 1];
    const bz = verts[i2 + 2] - verts[i0 + 2];
    const nx = ay * bz - az * by;
    const ny = az * bx - ax * bz;
    const nz = ax * by - ay * bx;
    outNorm[i0] += nx; outNorm[i0 + 1] += ny; outNorm[i0 + 2] += nz;
    outNorm[i1] += nx; outNorm[i1 + 1] += ny; outNorm[i1 + 2] += nz;
    outNorm[i2] += nx; outNorm[i2 + 1] += ny; outNorm[i2 + 2] += nz;
  }
  for (let i = 0; i < nv; i++) {
    const k = i * 3;
    const len = Math.hypot(outNorm[k], outNorm[k + 1], outNorm[k + 2]) || 1.0;
    outNorm[k] /= len;
    outNorm[k + 1] /= len;
    outNorm[k + 2] /= len;
  }
}

export class HM08Viewport {
  constructor(canvas, onReady) {
    this.canvas = canvas;
    this.data = null;
    this.morphed = null;
    this.normals = null;
    this.gl = null;
    this.progLine = null;
    this.progFill = null;
    this.progSkin = null;
    this.vboPos = null;
    this.vboNorm = null;
    this.iboEdges = null;
    this.iboTris = null;
    this.lastKey = "";
    this.usingFallback = false;

    this._initGL();
    loadHM08().then((d) => {
      this.data = d;
      if (d) {
        this.morphed = new Float32Array(d.nv * 3);
        this.normals = new Float32Array(d.nv * 3);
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

    const vsWire = `
      attribute vec3 aPos;
      uniform mat4 uRot;
      uniform vec2 uScale;
      uniform float uCenterY;
      uniform float uFov;
      varying float vDepth;
      void main() {
        vec4 p = uRot * vec4(aPos.x, aPos.y - uCenterY, aPos.z, 1.0);
        float k = uFov / (uFov - p.z);
        gl_Position = vec4(p.x * uScale.x * k, p.y * uScale.y * k, -p.z * 0.8, 1.0);
        vDepth = p.z;
      }
    `;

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

    const fsFill = `
      precision mediump float;
      void main() {
        gl_FragColor = vec4(0.02, 0.09, 0.17, 0.42);
      }
    `;

    const vsSkin = `
      attribute vec3 aPos;
      attribute vec3 aNorm;
      uniform mat4 uRot;
      uniform vec2 uScale;
      uniform float uCenterY;
      uniform float uFov;
      uniform float uHeadFadeY;
      varying vec3 vNormal;
      varying float vHeight;
      varying float vViewZ;
      varying float vHeadMask;
      void main() {
        vec4 p = uRot * vec4(aPos.x, aPos.y - uCenterY, aPos.z, 1.0);
        float k = uFov / (uFov - p.z);
        gl_Position = vec4(p.x * uScale.x * k, p.y * uScale.y * k, -p.z * 0.8, 1.0);
        vNormal = (uRot * vec4(aNorm, 0.0)).xyz;
        vHeight = clamp(aPos.y, 0.0, 1.0);
        vViewZ = p.z;
        vHeadMask = 1.0 - smoothstep(uHeadFadeY - 0.025, uHeadFadeY + 0.015, aPos.y);
      }
    `;

    // Studio-lit human skin shader: uClay=0 skin, uClay=1 clay shape ref, uClay=2 ControlNet depth map
    const fsSkin = `
      precision mediump float;
      uniform float uClay;
      uniform float uZMin;
      uniform float uZMax;
      varying vec3 vNormal;
      varying float vHeight;
      varying float vViewZ;
      varying float vHeadMask;
      void main() {
        if (uClay > 1.5) {
          // Fade out MakeHuman's generic bald head above the neck so <image1>
          // has uncontested control over exact face shape, jaw, eyes, nose, lips & hair!
          float d = clamp((vViewZ - uZMin) / max(0.001, uZMax - uZMin), 0.0, 1.0);
          float v = (0.25 + d * 0.75) * vHeadMask;
          gl_FragColor = vec4(v, v, v, 1.0);
          return;
        }
        vec3 N = normalize(vNormal);
        if (!gl_FrontFacing) N = -N;
        vec3 V = vec3(0.0, 0.0, 1.0);

        // Warm natural human skin base with subtle height tone variation
        vec3 baseSkin = mix(vec3(0.76, 0.56, 0.46), vec3(0.86, 0.67, 0.56), smoothstep(0.0, 0.85, vHeight));
        vec3 baseCol = mix(baseSkin, vec3(0.62, 0.63, 0.66), uClay);
        vec3 sssTint = vec3(0.92, 0.48, 0.36);

        // 3-point soft studio lighting
        vec3 Lkey = normalize(vec3(0.45, 0.55, 0.72));
        vec3 Lfill = normalize(vec3(-0.65, 0.15, 0.60));
        vec3 Lrim = normalize(vec3(0.05, 0.42, -0.88));

        float ndl = dot(N, Lkey);
        float wrap = clamp((ndl + 0.38) / 1.38, 0.0, 1.0);
        float sssBand = smoothstep(-0.30, 0.25, ndl) * (1.0 - smoothstep(0.08, 0.55, ndl));

        float fill = clamp((dot(N, Lfill) + 0.30) / 1.30, 0.0, 1.0);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.8);
        float rim = fresnel * (0.45 + 0.55 * max(dot(N, Lrim), 0.0));

        // Soft skin oil specular sheen (disabled in clay shape-ref mode)
        vec3 H = normalize(Lkey + V);
        float spec = pow(max(dot(N, H), 0.0), 26.0) * 0.13 * (1.0 - uClay);

        vec3 col = baseCol * (0.16 + 0.74 * wrap + 0.22 * fill * vec3(0.88, 0.93, 1.02));
        col += sssTint * sssBand * 0.11 * (1.0 - uClay);
        col += vec3(0.98, 0.84, 0.74) * spec;
        col += mix(vec3(0.70, 0.84, 0.98), vec3(0.85, 0.87, 0.90), uClay) * rim * 0.26;

        // Subtle studio grounding shadow near feet
        col *= mix(0.82, 1.0, smoothstep(0.0, 0.16, vHeight));
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `;

    this.progLine = link(vsWire, fsLine);
    this.progFill = link(vsWire, fsFill);
    this.progSkin = link(vsSkin, fsSkin);
    this.vboPos = gl.createBuffer();
    this.vboNorm = gl.createBuffer();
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

  render(getVal, isMan, yawDeg, pitchDeg, showSkin = false, getSlider = null) {
    const rect = this.canvas.getBoundingClientRect();
    const cw = Math.max(180, Math.round(rect.width || 260));
    const ch = Math.max(260, Math.round(rect.height || 360));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (this.canvas.width !== cw * dpr || this.canvas.height !== ch * dpr) {
      this.canvas.width = cw * dpr;
      this.canvas.height = ch * dpr;
    }

    if (!this.data || !this.morphed || !this.normals) {
      return {};
    }

    const { weights, hScale, excess } = computeMorphWeights(getVal, isMan, getSlider);
    const key = `${isMan ? "M" : "F"}|${JSON.stringify(weights)}|${JSON.stringify(excess)}`;
    if (key !== this.lastKey) {
      this.lastKey = key;
      buildMorphedVerts(this.data, isMan, weights, this.morphed, excess);
      computeSmoothNormals(this.morphed, this.data.tris, this.data.nt, this.data.nv, this.normals);
      // Recompute live extents so extreme values up to 1000 stay cleanly framed
      let maxAbsX = 0.25, maxAbsZ = 0.16, minY = 0.0, maxY = isMan ? this.data.maleH : this.data.femaleH;
      for (let i = 0; i < this.data.nv; i++) {
        const ax = Math.abs(this.morphed[i * 3]);
        const py = this.morphed[i * 3 + 1];
        const az = Math.abs(this.morphed[i * 3 + 2]);
        if (ax > maxAbsX) maxAbsX = ax;
        if (az > maxAbsZ) maxAbsZ = az;
        if (i === 0 || py < minY) minY = py;
        if (i === 0 || py > maxY) maxY = py;
      }
      this._bounds = { maxAbsX, maxAbsZ, minY, maxY };
      if (this.gl) {
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.vboPos);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, this.morphed, this.gl.DYNAMIC_DRAW);
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.vboNorm);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, this.normals, this.gl.DYNAMIC_DRAW);
      }
    }

    const b = this._bounds || { maxAbsX: 0.25, maxAbsZ: 0.16, minY: 0.0, maxY: isMan ? this.data.maleH : this.data.femaleH };
    const meshH = Math.max(0.5, b.maxY - b.minY);
    const centerY = (b.minY + b.maxY) * 0.5;
    const maxHoriz = Math.max(b.maxAbsX, b.maxAbsZ);
    const fov = Math.max(3.2, maxHoriz * 5.0 + 1.8);

    const yaw = (yawDeg * Math.PI) / 180;
    const pitch = (pitchDeg * Math.PI) / 180;
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch), sinP = Math.sin(pitch);

    const uRot = new Float32Array([
      cosY, -sinY * sinP, -sinY * cosP, 0,
      0,     cosP,        -sinP,        0,
      sinY,  cosY * sinP,  cosY * cosP, 0,
      0,     0,            0,           1,
    ]);

    const aspect = cw / ch;
    const fitByH = (1.76 / meshH) * Math.min(hScale, 1.15);
    const fitByW = (0.86 * aspect) / Math.max(0.18, maxHoriz);
    const fitY = Math.min(fitByH, fitByW);
    const fitX = fitY / aspect;

    if (this.gl) {
      const gl = this.gl;
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);

      if (showSkin && this.progSkin) {
        gl.disable(gl.BLEND);
        gl.depthMask(true);
        gl.useProgram(this.progSkin);
        const pLoc = gl.getAttribLocation(this.progSkin, "aPos");
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vboPos);
        gl.enableVertexAttribArray(pLoc);
        gl.vertexAttribPointer(pLoc, 3, gl.FLOAT, false, 0, 0);

        const nLoc = gl.getAttribLocation(this.progSkin, "aNorm");
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vboNorm);
        gl.enableVertexAttribArray(nLoc);
        gl.vertexAttribPointer(nLoc, 3, gl.FLOAT, false, 0, 0);

        gl.uniformMatrix4fv(gl.getUniformLocation(this.progSkin, "uRot"), false, uRot);
        gl.uniform2f(gl.getUniformLocation(this.progSkin, "uScale"), fitX, fitY);
        gl.uniform1f(gl.getUniformLocation(this.progSkin, "uCenterY"), centerY);
        gl.uniform1f(gl.getUniformLocation(this.progSkin, "uFov"), fov);
        gl.uniform1f(gl.getUniformLocation(this.progSkin, "uClay"), 0.0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.iboTris);
        gl.drawElements(gl.TRIANGLES, this.data.nt * 3, gl.UNSIGNED_SHORT, 0);
      } else if (this.progLine && this.progFill) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);

        gl.useProgram(this.progFill);
        const pLocF = gl.getAttribLocation(this.progFill, "aPos");
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vboPos);
        gl.enableVertexAttribArray(pLocF);
        gl.vertexAttribPointer(pLocF, 3, gl.FLOAT, false, 0, 0);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.progFill, "uRot"), false, uRot);
        gl.uniform2f(gl.getUniformLocation(this.progFill, "uScale"), fitX, fitY);
        gl.uniform1f(gl.getUniformLocation(this.progFill, "uCenterY"), centerY);
        gl.uniform1f(gl.getUniformLocation(this.progFill, "uFov"), fov);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.iboTris);
        gl.drawElements(gl.TRIANGLES, this.data.nt * 3, gl.UNSIGNED_SHORT, 0);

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
    }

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

  /**
   * Render a clean front-facing (0 deg) snapshot of the current morphed 3D
   * human body as a PNG Blob. mode="depth" outputs a textbook ControlNet Depth
   * map (white near, grey body, black bg); mode="clay" outputs a neutral grey clay ref.
   */
  renderShapeRefBlob(getVal, isMan, getSlider, restoreFn, mode = "depth") {
    if (!this.gl || !this.progSkin || !this.data || !this.morphed || !this.normals) {
      return Promise.resolve(null);
    }
    const { weights, hScale, excess } = computeMorphWeights(getVal, isMan, getSlider);
    const key = `${isMan ? "M" : "F"}|${JSON.stringify(weights)}|${JSON.stringify(excess)}`;
    if (key !== this.lastKey || !this._bounds) {
      this.lastKey = key;
      buildMorphedVerts(this.data, isMan, weights, this.morphed, excess);
      computeSmoothNormals(this.morphed, this.data.tris, this.data.nt, this.data.nv, this.normals);
      let maxAbsX = 0.25, maxAbsZ = 0.16, minY = 0.0, maxY = isMan ? this.data.maleH : this.data.femaleH;
      let minZ = 1e9, maxZ = -1e9;
      for (let i = 0; i < this.data.nv; i++) {
        const ax = Math.abs(this.morphed[i * 3]);
        const py = this.morphed[i * 3 + 1];
        const pz = this.morphed[i * 3 + 2];
        const az = Math.abs(pz);
        if (ax > maxAbsX) maxAbsX = ax;
        if (az > maxAbsZ) maxAbsZ = az;
        if (i === 0 || py < minY) minY = py;
        if (i === 0 || py > maxY) maxY = py;
        if (pz < minZ) minZ = pz;
        if (pz > maxZ) maxZ = pz;
      }
      this._bounds = { maxAbsX, maxAbsZ, minY, maxY, minZ, maxZ };
      this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.vboPos);
      this.gl.bufferData(this.gl.ARRAY_BUFFER, this.morphed, this.gl.DYNAMIC_DRAW);
      this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.vboNorm);
      this.gl.bufferData(this.gl.ARRAY_BUFFER, this.normals, this.gl.DYNAMIC_DRAW);
    }

    const prevW = this.canvas.width;
    const prevH = this.canvas.height;
    const rw = 512, rh = 768;
    this.canvas.width = rw;
    this.canvas.height = rh;

    const b = this._bounds;
    const meshH = Math.max(0.5, b.maxY - b.minY);
    const centerY = (b.minY + b.maxY) * 0.5;
    const maxHoriz = Math.max(b.maxAbsX, b.maxAbsZ);
    const fov = Math.max(3.2, maxHoriz * 5.0 + 1.8);
    const aspect = rw / rh;
    const fitByH = (1.72 / meshH) * Math.min(hScale, 1.15);
    const fitByW = (0.86 * aspect) / Math.max(0.18, maxHoriz);
    const fitY = Math.min(fitByH, fitByW);
    const fitX = fitY / aspect;
    const uRot = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

    const isDepth = mode === "depth";
    const gl = this.gl;
    gl.viewport(0, 0, rw, rh);
    if (isDepth) gl.clearColor(0.0, 0.0, 0.0, 1.0);
    else gl.clearColor(0.85, 0.86, 0.88, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.useProgram(this.progSkin);
    const pLoc = gl.getAttribLocation(this.progSkin, "aPos");
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vboPos);
    gl.enableVertexAttribArray(pLoc);
    gl.vertexAttribPointer(pLoc, 3, gl.FLOAT, false, 0, 0);
    const nLoc = gl.getAttribLocation(this.progSkin, "aNorm");
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vboNorm);
    gl.enableVertexAttribArray(nLoc);
    gl.vertexAttribPointer(nLoc, 3, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.progSkin, "uRot"), false, uRot);
    gl.uniform2f(gl.getUniformLocation(this.progSkin, "uScale"), fitX, fitY);
    gl.uniform1f(gl.getUniformLocation(this.progSkin, "uCenterY"), centerY);
    gl.uniform1f(gl.getUniformLocation(this.progSkin, "uFov"), fov);
    gl.uniform1f(gl.getUniformLocation(this.progSkin, "uClay"), isDepth ? 2.0 : 1.0);
    gl.uniform1f(gl.getUniformLocation(this.progSkin, "uZMin"), b.minZ ?? -0.10);
    gl.uniform1f(gl.getUniformLocation(this.progSkin, "uZMax"), b.maxZ ?? 0.14);
    gl.uniform1f(gl.getUniformLocation(this.progSkin, "uHeadFadeY"), b.minY + meshH * 0.855);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.iboTris);
    gl.drawElements(gl.TRIANGLES, this.data.nt * 3, gl.UNSIGNED_SHORT, 0);
    gl.finish();

    return new Promise((resolve) => {
      this.canvas.toBlob((blob) => {
        this.canvas.width = prevW;
        this.canvas.height = prevH;
        restoreFn?.();
        resolve(blob);
      }, "image/png");
    });
  }
}
