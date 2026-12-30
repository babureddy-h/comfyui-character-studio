import { app } from "../../../scripts/app.js";
import { api } from "../../../scripts/api.js";

const ATTRIBUTE_TAGS = [
  "Face",
  "Face shape",
  "Eyes",
  "Eye color",
  "Eye shape",
  "Eyebrows",
  "Nose",
  "Lips",
  "Lip size",
  "Cheekbones",
  "Jawline",
  "Hairstyle",
  "Hair color",
  "Hair texture",
  "Skin tone",
  "Skin texture",
  "Freckles & moles",
  "Expression",
  "Makeup",
];

const FRAME_PRESETS = [
  { label: "1:1", value: "1:1 Square (1024x1024)", w: 2048, h: 2048, ratio: [1, 1] },
  { label: "4:5", value: "4:5 Social (896x1120)", w: 1792, h: 2240, ratio: [4, 5] },
  { label: "3:4", value: "3:4 Portrait (896x1152)", w: 1792, h: 2304, ratio: [3, 4] },
  { label: "2:3", value: "2:3 Portrait (832x1248)", w: 1664, h: 2496, ratio: [2, 3] },
];

const MODEL_PRESETS = {
  "Qwen-Image 2.1 (Local)": {
    unet: "qwen-image-2.1-turbo-Q8_0.gguf",
    clip: "qwen3vl_8b_int8_convrot.safetensors",
    clipType: "qwen_image",
    vae: "qwen_image_2.1_vae_bf16.safetensors",
    steps: 8,
    cfg: 1.0,
    sampler: "euler",
    scheduler: "simple",
    latentChannels: "64 (Qwen-Image 2.1)",
    latentMode: "qwen_image21 (Vision Blend - New Face)",
  },
  "Z-Image Turbo (Local)": {
    unet: "z_image_turbo_bf16.safetensors",
    clip: "qwen_3_4b.safetensors",
    clipType: "lumina2",
    vae: "ae.safetensors",
    steps: 9,
    cfg: 1.0,
    sampler: "res_multistep",
    scheduler: "simple",
    latentChannels: "16 (SD3 / Flux / Z-Image)",
    latentMode: "empty_latent",
  },
  "Krea 2 Raw (Local)": {
    unet: "krea2_raw_fp8_scaled.safetensors",
    clip: "qwen3vl_4b_bf16.safetensors",
    clipType: "krea2",
    vae: "Wan2_1_VAE_fp32.safetensors",
    steps: 8,
    cfg: 1.0,
    sampler: "euler",
    scheduler: "simple",
    latentChannels: "16 (SD3 / Flux / Z-Image)",
    latentMode: "empty_latent",
  },
  "MiniMax H3": {
    unet: null,
    clip: null,
    clipType: "minimax",
    vae: null,
    steps: 20,
    cfg: 3.5,
    sampler: "euler",
    scheduler: "simple",
    latentChannels: "16 (SD3 / Flux / Z-Image)",
    latentMode: "reference_latents (Edit Models)",
  },
  "FLUX.1 Kontext": {
    unet: null,
    clip: null,
    clipType: "flux",
    vae: "ae.safetensors",
    steps: 20,
    cfg: 1.0,
    sampler: "euler",
    scheduler: "simple",
    latentChannels: "16 (SD3 / Flux / Z-Image)",
    latentMode: "reference_latents (Edit Models)",
  },
  "Qwen-Image-Edit": {
    unet: null,
    clip: "qwen_3_4b.safetensors",
    clipType: "qwen_image",
    vae: null,
    steps: 20,
    cfg: 2.5,
    sampler: "euler",
    scheduler: "simple",
    latentChannels: "16 (SD3 / Flux / Z-Image)",
    latentMode: "reference_latents (Edit Models)",
  },
};

function getWidgetValues(widget) {
  const raw = widget?.options?.values;
  if (typeof raw === "function") {
    try {
      return raw();
    } catch {
      return null;
    }
  }
  return Array.isArray(raw) ? raw : null;
}

function resolveOptionMatch(values, target) {
  if (!Array.isArray(values) || !values.length || target == null) return target;
  if (values.includes(target)) return target;
  const norm = String(target).toLowerCase();
  const base = norm.split(/[\\/]/).pop();
  return (
    values.find((v) => {
      const s = String(v).toLowerCase();
      return s === norm || s.split(/[\\/]/).pop() === base;
    }) ?? null
  );
}

function setWidgetValue(node, name, value, { matchOptions = false } = {}) {
  const w = findWidget(node, name);
  if (!w || value == null) return false;
  let next = value;
  if (matchOptions) {
    const vals = getWidgetValues(w);
    if (vals && vals.length) {
      const matched = resolveOptionMatch(vals, value);
      if (matched == null) return false;
      next = matched;
    }
  }
  const prev = w.value;
  w.value = next;
  if (prev !== next) {
    try {
      w.callback?.(next, app.canvas, node, [0, 0], null);
    } catch {}
    try {
      node.onWidgetChanged?.(w.name, next, prev, w);
    } catch {}
  }
  return true;
}

function syncClipTypeForGraph(presetName) {
  const nodes = app.graph?._nodes || app.graph?.nodes;
  if (!nodes) return;
  const resolvedPreset =
    presetName ||
    findWidget(
      nodes.find((n) => n.type === "CharacterStudioFaceBuilder"),
      "model_preset"
    )?.value;
  const cfg = MODEL_PRESETS[resolvedPreset];
  const hasKreaUnet = nodes.some(
    (n) => n.type === "UNETLoader" && /krea2/i.test(String(findWidget(n, "unet_name")?.value || ""))
  );
  const hasQwen21Unet = nodes.some(
    (n) => n.type === "UNETLoader" && /qwen_image_2\.1/i.test(String(findWidget(n, "unet_name")?.value || ""))
  );
  const targetClipType = hasKreaUnet ? "krea2" : hasQwen21Unet ? "qwen_image" : cfg?.clipType;
  if (!targetClipType) return;

  let changed = false;
  for (const n of nodes) {
    if (n.type === "CLIPLoader") {
      const tw = findWidget(n, "type");
      if (tw && tw.value !== targetClipType && (hasKreaUnet || hasQwen21Unet || resolvedPreset === "Krea 2 Raw (Local)" || resolvedPreset === "Qwen-Image 2.1 (Local)")) {
        if (setWidgetValue(n, "type", targetClipType, { matchOptions: true })) {
          n.setDirtyCanvas?.(true, true);
          changed = true;
        }
      }
    }
  }
  if (changed) {
    app.graph?.setDirtyCanvas?.(true, true);
    app.graph?.change?.();
  }
}

function applyModelPresetToGraph(presetName) {
  const cfg = MODEL_PRESETS[presetName];
  const nodes = app.graph?._nodes || app.graph?.nodes;
  if (!cfg || !nodes) return;
  for (const n of nodes) {
    if ((n.type === "UNETLoader" || n.type === "UnetLoaderGGUF") && cfg.unet) {
      setWidgetValue(n, "unet_name", cfg.unet, { matchOptions: true });
    } else if (n.type === "CLIPLoader") {
      if (cfg.clip) setWidgetValue(n, "clip_name", cfg.clip, { matchOptions: true });
      if (cfg.clipType) setWidgetValue(n, "type", cfg.clipType, { matchOptions: true });
    } else if (n.type === "VAELoader" && cfg.vae) {
      setWidgetValue(n, "vae_name", cfg.vae, { matchOptions: true });
    } else if (n.type === "KSampler") {
      setWidgetValue(n, "steps", cfg.steps);
      setWidgetValue(n, "cfg", cfg.cfg);
      setWidgetValue(n, "sampler_name", cfg.sampler, { matchOptions: true });
      setWidgetValue(n, "scheduler", cfg.scheduler, { matchOptions: true });
    } else if (n.type === "CharacterStudioConditioning") {
      if (cfg.latentChannels) setWidgetValue(n, "latent_channels", cfg.latentChannels, { matchOptions: true });
      if (cfg.latentMode) setWidgetValue(n, "latent_mode", cfg.latentMode, { matchOptions: true });
    }
    n.setDirtyCanvas?.(true, true);
  }
  app.graph.setDirtyCanvas?.(true, true);
  app.graph.change?.();
}

const GEN_CAPTIONS = {
  1: "ONE RENDER FROM THE PROMPT",
  2: "TWO RENDERS FROM THE PROMPT",
  3: "THREE RENDERS FROM THE PROMPT",
  4: "FOUR RENDERS FROM THE PROMPT",
};

const BODY_REGION_OPTIONS = {
  shoulders: ["narrow", "balanced", "broad", "athletic"],
  bust: ["small", "medium", "full", "very full"],
  waist: ["very slim", "slim", "defined", "average", "soft"],
  hips: ["narrow", "balanced", "wide", "curvy"],
  glutes: ["slim", "toned", "sculpted", "full"],
  legs: ["slender", "toned", "athletic", "curvy", "long & lean"],
};

const BUILD_PRESET_MAP = {
  Slim: { shoulders: "narrow", bust: "small", waist: "very slim", hips: "narrow", glutes: "slim", legs: "slender" },
  "Athletic / Fit": { shoulders: "athletic", bust: "medium", waist: "defined", hips: "balanced", glutes: "toned", legs: "athletic" },
  "Fit Curvy": { shoulders: "balanced", bust: "medium", waist: "slim", hips: "curvy", glutes: "sculpted", legs: "toned" },
  "Curvy / Hourglass": { shoulders: "balanced", bust: "full", waist: "very slim", hips: "curvy", glutes: "full", legs: "curvy" },
  "Soft / Average": { shoulders: "balanced", bust: "medium", waist: "average", hips: "balanced", glutes: "toned", legs: "curvy" },
  Muscular: { shoulders: "broad", bust: "medium", waist: "defined", hips: "balanced", glutes: "sculpted", legs: "athletic" },
  Petite: { shoulders: "narrow", bust: "small", waist: "slim", hips: "balanced", glutes: "toned", legs: "slender" },
  "Tall & Slender": { shoulders: "balanced", bust: "small", waist: "very slim", hips: "narrow", glutes: "slim", legs: "long & lean" },
};

const PROPORTION_SCALES = {
  shoulders: { narrow: 22, balanced: 27, broad: 33, athletic: 31 },
  bust: { small: 17, medium: 22, full: 27, "very full": 31 },
  waist: { "very slim": 13, slim: 16, defined: 18, average: 22, soft: 26 },
  hips: { narrow: 21, balanced: 27, wide: 33, curvy: 35 },
  glutes: { slim: 0, toned: 3, sculpted: 6, full: 9 },
  legs: { slender: 8.5, toned: 10.5, athletic: 12, curvy: 13.5, "long & lean": 9.5 },
};

const HEIGHT_SCALES = {
  '5\'0" (152 cm)': 0.9,
  '5\'2" (157 cm)': 0.93,
  '5\'4" (163 cm)': 0.96,
  '5\'6" (168 cm)': 1.0,
  '5\'8" (173 cm)': 1.04,
  '5\'10" (178 cm)': 1.08,
  '6\'0" (183 cm)': 1.12,
};

function findWidget(node, name) {
  return node.widgets?.find((w) => w.name === name);
}

function similarityLabel(val) {
  if (val < 40) return "NEW PERSON";
  if (val < 85) return "CLOSE • LIKE A SISTER";
  return "NEAR TWIN";
}

function hideRawWidgets(node, names) {
  names.forEach((n) => {
    const w = findWidget(node, n);
    if (!w) return;
    w.type = "hidden";
    w.computeSize = () => [0, -4];
  });
}

function buildMannequinPath(p) {
  const cx = 64;
  const sh = PROPORTION_SCALES.shoulders[p.shoulders] ?? 27;
  const bu = PROPORTION_SCALES.bust[p.bust] ?? 22;
  const wa = PROPORTION_SCALES.waist[p.waist] ?? 16;
  const hi = PROPORTION_SCALES.hips[p.hips] ?? 27;
  const gl = PROPORTION_SCALES.glutes[p.glutes] ?? 3;
  const lg = PROPORTION_SCALES.legs[p.legs] ?? 10.5;
  const hipHalf = hi + gl * 0.45;
  const ankle = Math.max(4.5, lg * 0.46);
  const thighGap = Math.max(2, 6 - (lg - 9) * 0.6);

  return [
    `M ${cx - 6} 40`,
    `L ${cx - sh} 47`,
    `C ${cx - sh - 3} 52, ${cx - bu - 2} 66, ${cx - bu} 74`,
    `C ${cx - bu + 2} 84, ${cx - wa} 94, ${cx - wa} 104`,
    `C ${cx - wa} 116, ${cx - hipHalf} 124, ${cx - hipHalf} 138`,
    `C ${cx - hipHalf} 152, ${cx - thighGap - lg * 1.45} 162, ${cx - thighGap - lg} 178`,
    `L ${cx - thighGap - ankle * 1.25} 214`,
    `C ${cx - thighGap - ankle * 1.2} 222, ${cx - thighGap - ankle * 0.15} 222, ${cx - thighGap} 214`,
    `L ${cx - thighGap * 0.65} 164`,
    `Q ${cx} 156, ${cx + thighGap * 0.65} 164`,
    `L ${cx + thighGap} 214`,
    `C ${cx + thighGap + ankle * 0.15} 222, ${cx + thighGap + ankle * 1.2} 222, ${cx + thighGap + ankle * 1.25} 214`,
    `L ${cx + thighGap + lg} 178`,
    `C ${cx + thighGap + lg * 1.45} 162, ${cx + hipHalf} 152, ${cx + hipHalf} 138`,
    `C ${cx + hipHalf} 124, ${cx + wa} 116, ${cx + wa} 104`,
    `C ${cx + wa} 94, ${cx + bu - 2} 84, ${cx + bu} 74`,
    `C ${cx + bu + 2} 66, ${cx + sh + 3} 52, ${cx + sh} 47`,
    `L ${cx + 6} 40`,
    "Z",
  ].join(" ");
}

function buildSideProfilePath(p) {
  const cx = 64;
  const bu = (PROPORTION_SCALES.bust[p.bust] ?? 22) * 0.52;
  const wa = (PROPORTION_SCALES.waist[p.waist] ?? 16) * 0.52;
  const gl = (PROPORTION_SCALES.glutes[p.glutes] ?? 3) * 1.35;
  const lg = (PROPORTION_SCALES.legs[p.legs] ?? 10.5) * 0.8;

  return [
    `M ${cx - 4} 40`,
    `C ${cx + 5} 44, ${cx + bu + 6} 62, ${cx + bu + 4} 75`,
    `C ${cx + bu} 86, ${cx + wa + 2} 96, ${cx + wa} 106`,
    `C ${cx + wa + 2} 120, ${cx + 12} 136, ${cx + lg + 2} 168`,
    `L ${cx + 7} 214`,
    `L ${cx - 6} 214`,
    `L ${cx - lg * 0.85} 168`,
    `C ${cx - 10 - gl} 146, ${cx - 12 - gl * 1.25} 124, ${cx - 8} 106`,
    `C ${cx - 6} 92, ${cx - 9} 72, ${cx - 10} 50`,
    `L ${cx - 4} 40`,
    "Z",
  ].join(" ");
}

function ensureStyles() {
  if (document.getElementById("cs-studio-styles")) return;
  const style = document.createElement("style");
  style.id = "cs-studio-styles";
  style.textContent = `
    .cs-root {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 14px;
      background: #0d0e13;
      border-radius: 10px;
      border: 1px solid #262934;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: #e5e7eb;
      box-sizing: border-box;
      width: 100%;
    }
    .cs-topbar {
      display: flex;
      align-items: center;
      gap: 10px;
      padding-bottom: 10px;
      border-bottom: 1px solid #1f222d;
    }
    .cs-name-wrap {
      flex: 1;
      display: flex;
      align-items: center;
      background: #14161e;
      border: 1px solid #2a2d3a;
      border-radius: 7px;
      padding: 6px 10px;
      gap: 6px;
    }
    .cs-name-input {
      background: transparent;
      border: none;
      color: #f4f4f5;
      font-size: 12px;
      width: 100%;
      outline: none;
    }
    .cs-mode-btn {
      padding: 6px 12px;
      border-radius: 6px;
      border: 1px solid #2f3342;
      background: #14161e;
      color: #9ca3af;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.06em;
      cursor: pointer;
    }
    .cs-mode-btn.active {
      background: #f4f4f5;
      color: #09090b;
      border-color: #f4f4f5;
    }
    .cs-main-grid {
      display: grid;
      grid-template-columns: 1.55fr 1fr;
      gap: 14px;
      align-items: start;
    }
    .cs-sec-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 6px;
    }
    .cs-sec-label {
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.09em;
      color: #8b92a5;
      text-transform: uppercase;
    }
    .cs-clear-all {
      background: transparent;
      border: 1px solid #2a2d3a;
      color: #9ca3af;
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.05em;
      padding: 3px 8px;
      border-radius: 4px;
      cursor: pointer;
    }
    .cs-clear-all:hover { color: #fff; border-color: #52586c; }
    .cs-ref-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
    }
    .cs-ref-card {
      background: #13151c;
      border: 1px solid #242733;
      border-radius: 8px;
      padding: 6px;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .cs-ref-thumb {
      position: relative;
      width: 100%;
      aspect-ratio: 3 / 4;
      border-radius: 6px;
      background: #0f1016;
      border: 1px dashed #2e3240;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      color: #6b7280;
      font-size: 9px;
      letter-spacing: 0.06em;
    }
    .cs-ref-thumb img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .cs-ref-idx {
      position: absolute;
      top: 4px;
      left: 5px;
      font-size: 9px;
      font-weight: 700;
      color: #e5e7eb;
      background: rgba(9, 9, 11, 0.72);
      padding: 1px 4px;
      border-radius: 3px;
    }
    .cs-card-btns {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 4px;
    }
    .cs-btn-dark {
      background: #1b1e28;
      border: 1px solid #2c3040;
      color: #d1d5db;
      font-size: 8.5px;
      font-weight: 700;
      letter-spacing: 0.04em;
      padding: 4px 2px;
      border-radius: 4px;
      cursor: pointer;
      text-align: center;
      width: 100%;
    }
    .cs-btn-dark:hover { background: #262a38; color: #fff; }
    .cs-tag-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 3px;
      min-height: 18px;
    }
    .cs-tag-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: #f4f4f5;
      color: #09090b;
      font-size: 9px;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 999px;
    }
    .cs-tag-chip button {
      background: none;
      border: none;
      color: #52525b;
      font-size: 10px;
      cursor: pointer;
      padding: 0;
      line-height: 1;
    }
    .cs-tag-hint {
      font-size: 8px;
      color: #6b7280;
      line-height: 1.25;
      min-height: 20px;
    }
    .cs-tag-popover {
      background: #10121a;
      border: 1px solid #6366f1;
      border-radius: 6px;
      padding: 6px;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .cs-tag-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 3px;
      max-height: 112px;
      overflow-y: auto;
    }
    .cs-tag-opt {
      padding: 2px 6px;
      border-radius: 999px;
      border: 1px solid #2e3240;
      background: #1a1d27;
      color: #cbd5e1;
      font-size: 8.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .cs-tag-opt.selected {
      background: #f4f4f5;
      color: #09090b;
      border-color: #f4f4f5;
      font-weight: 800;
    }
    .cs-tag-menu {
      width: 100%;
      background: #181b24;
      color: #f4f4f5;
      border: 1px solid #6366f1;
      border-radius: 4px;
      padding: 3px;
      font-size: 9.5px;
    }
    .cs-frame-btns {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 5px;
      margin-bottom: 8px;
    }
    .cs-frame-btn {
      background: #14161e;
      border: 1px solid #2a2d3a;
      color: #9ca3af;
      border-radius: 5px;
      padding: 5px 2px;
      font-size: 9.5px;
      font-weight: 700;
      cursor: pointer;
    }
    .cs-frame-btn.active {
      border-color: #e5e7eb;
      color: #fff;
      background: #1f222e;
    }
    .cs-frame-canvas {
      height: 165px;
      background: radial-gradient(#1f222d 1px, #0a0b0f 1px);
      background-size: 12px 12px;
      border: 1px solid #242733;
      border-radius: 7px;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 6px;
    }
    .cs-frame-box {
      border: 1.5px solid #e5e7eb;
      border-radius: 2px;
      box-shadow: 0 0 18px rgba(255,255,255,0.08);
      transition: width 0.25s ease, height 0.25s ease;
    }
    .cs-dim-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 12px;
    }
    .cs-dim-big {
      font-size: 16px;
      font-weight: 700;
      color: #f4f4f5;
      letter-spacing: -0.01em;
    }
    .cs-dim-mp {
      font-size: 9.5px;
      color: #71717a;
    }
    .cs-sim-slider {
      width: 100%;
      accent-color: #f4f4f5;
      cursor: pointer;
      margin: 4px 0 2px;
    }
    .cs-gen-row {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 5px;
      margin: 5px 0 10px;
    }
    .cs-run-btn {
      width: 100%;
      background: #f4f4f5;
      color: #09090b;
      border: none;
      border-radius: 6px;
      padding: 9px;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.08em;
      cursor: pointer;
    }
    .cs-run-btn:hover { background: #ffffff; }
    .cs-notes {
      width: 100%;
      min-height: 46px;
      background: #14161e;
      border: 1px solid #262934;
      border-radius: 7px;
      padding: 8px 10px;
      color: #e5e7eb;
      font-size: 11px;
      resize: vertical;
      box-sizing: border-box;
      outline: none;
    }
    .cs-morph {
      transition: d 0.35s cubic-bezier(0.22, 1, 0.36, 1),
                  transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .cs-region-hit { cursor: pointer; }
    .cs-region-hit:hover { fill-opacity: 0.3 !important; stroke: #e0e7ff !important; }
    .cs-legend-btn {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 5px 8px;
      border-radius: 6px;
      border: 1px solid #2f3342;
      background: #14161e;
      color: #f4f4f5;
      cursor: pointer;
      font-size: 10.5px;
    }
    .cs-legend-btn.active {
      background: #312e81;
      border-color: #818cf8;
    }
  `;
  document.head.appendChild(style);
}

app.registerExtension({
  name: "CharacterStudio.UI",

  async beforeRegisterNodeDef(nodeType, nodeData) {
    ensureStyles();

    // ==================== 01. FACE BUILDER (Studio Two-Column UI) ====================
    if (nodeData.name === "CharacterStudioFaceBuilder") {
      const onNodeCreated = nodeType.prototype.onNodeCreated;
      nodeType.prototype.onNodeCreated = function () {
        const res = onNodeCreated?.apply(this, arguments);

        hideRawWidgets(this, [
          "character_name",
          "mode",
          "model_preset",
          "aspect_ratio",
          "similarity",
          "num_generations",
          "ref1_tag",
          "ref2_tag",
          "ref3_tag",
          "ref4_tag",
          "ref5_tag",
          "ref6_tag",
          "ref_custom_tags_json",
          "ref_filenames_json",
          "extra_details",
          "targeted_edit",
        ]);

        const previews = {};
        let mode = findWidget(this, "mode")?.value || "CREATE";
        let openTagMenuSlot = null;

        const root = document.createElement("div");
        root.className = "cs-root";

        // Top bar
        const topbar = document.createElement("div");
        topbar.className = "cs-topbar";

        const nameCol = document.createElement("div");
        nameCol.style.cssText = "flex:1;display:flex;flex-direction:column;gap:3px;";
        const nameLbl = document.createElement("span");
        nameLbl.className = "cs-sec-label";
        nameLbl.textContent = "CHARACTER NAME";
        const nameRow = document.createElement("div");
        nameRow.style.cssText = "display:flex;align-items:center;gap:8px;";
        const nameWrap = document.createElement("div");
        nameWrap.className = "cs-name-wrap";
        const nameInput = document.createElement("input");
        nameInput.className = "cs-name-input";
        nameInput.placeholder = "Name your character";
        nameInput.value = findWidget(this, "character_name")?.value || "";
        nameInput.oninput = () => {
          const w = findWidget(this, "character_name");
          if (w) w.value = nameInput.value;
        };
        nameWrap.appendChild(nameInput);
        const saveHint = document.createElement("span");
        saveHint.style.cssText = "font-size:9px;color:#6b7280;white-space:nowrap;";
        saveHint.textContent = 'Name it to save as "<name> Front.png"';
        nameRow.append(nameWrap, saveHint);
        nameCol.append(nameLbl, nameRow);

        const createBtn = document.createElement("button");
        createBtn.type = "button";
        createBtn.className = "cs-mode-btn active";
        createBtn.textContent = "✦ CREATE";
        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "cs-mode-btn";
        editBtn.textContent = "EDIT";
        const modelSelect = document.createElement("select");
        modelSelect.className = "cs-mode-btn";
        modelSelect.style.maxWidth = "128px";
        modelSelect.title = "Select generation model (auto-updates workflow loaders & sampler)";
        Object.keys(MODEL_PRESETS).forEach((m) => {
          const opt = document.createElement("option");
          opt.value = m;
          opt.textContent = m;
          modelSelect.appendChild(opt);
        });
        const mw = findWidget(this, "model_preset");
        if (mw) modelSelect.value = mw.value;
        modelSelect.onchange = () => {
          if (mw) mw.value = modelSelect.value;
          applyModelPresetToGraph(modelSelect.value);
        };
        const setMode = (nextMode) => {
          mode = nextMode;
          const mwNode = findWidget(this, "mode");
          if (mwNode) mwNode.value = nextMode;
          const curPreset = findWidget(this, "model_preset")?.value;
          if (curPreset === "Qwen-Image 2.1 (Local)" && app.graph?._nodes) {
            for (const n of app.graph._nodes) {
              if (n.type === "CharacterStudioConditioning") {
                setWidgetValue(
                  n,
                  "latent_mode",
                  nextMode === "EDIT" ? "qwen_image21 (Edit / Pixel-Locked)" : "qwen_image21 (Vision Blend - New Face)",
                  { matchOptions: true }
                );
              }
            }
          }
          render();
        };
        createBtn.onclick = () => setMode("CREATE");
        editBtn.onclick = () => setMode("EDIT");

        topbar.append(nameCol, createBtn, editBtn, modelSelect);

        // Two-column main grid
        const mainGrid = document.createElement("div");
        mainGrid.className = "cs-main-grid";

        const leftCol = document.createElement("div");
        const refHead = document.createElement("div");
        refHead.className = "cs-sec-head";
        refHead.innerHTML = `<span class="cs-sec-label">01 REFERENCES</span>`;
        const clearAllBtn = document.createElement("button");
        clearAllBtn.type = "button";
        clearAllBtn.className = "cs-clear-all";
        clearAllBtn.textContent = "CLEAR ALL";
        clearAllBtn.onclick = () => {
          for (let i = 1; i <= 6; i++) {
            delete previews[i];
            const tw = findWidget(this, `ref${i}_tag`);
            if (tw) tw.value = "None";
          }
          const cw = findWidget(this, "ref_custom_tags_json");
          if (cw) cw.value = "{}";
          const fw = findWidget(this, "ref_filenames_json");
          if (fw) fw.value = "{}";
          render();
        };
        refHead.appendChild(clearAllBtn);

        const refGrid = document.createElement("div");
        refGrid.className = "cs-ref-grid";
        leftCol.append(refHead, refGrid);

        const rightCol = document.createElement("div");

        // 03 FRAME
        const frameSec = document.createElement("div");
        frameSec.innerHTML = `<div class="cs-sec-head"><span class="cs-sec-label">03 FRAME</span></div>`;
        const frameBtns = document.createElement("div");
        frameBtns.className = "cs-frame-btns";
        const frameCanvas = document.createElement("div");
        frameCanvas.className = "cs-frame-canvas";
        frameCanvas.style.position = "relative";
        const outputLbl = document.createElement("span");
        outputLbl.style.cssText = "position:absolute;top:6px;left:8px;font-size:8px;color:#6b7280;letter-spacing:0.08em;";
        outputLbl.textContent = "OUTPUT";
        const frameRatioLbl = document.createElement("span");
        frameRatioLbl.style.cssText = "position:absolute;bottom:6px;right:8px;font-size:8.5px;color:#9ca3af;font-weight:700;";
        const frameBox = document.createElement("div");
        frameBox.className = "cs-frame-box";
        frameCanvas.append(outputLbl, frameBox, frameRatioLbl);
        const dimRow = document.createElement("div");
        dimRow.className = "cs-dim-row";
        frameSec.append(frameBtns, frameCanvas, dimRow);

        // 04 SIMILARITY
        const simSec = document.createElement("div");
        const simTop = document.createElement("div");
        simTop.className = "cs-sec-head";
        const simNum = document.createElement("div");
        simNum.style.cssText = "font-size:18px;font-weight:700;color:#fff;";
        const simText = document.createElement("span");
        simText.style.cssText = "font-size:9px;color:#9ca3af;font-weight:700;letter-spacing:0.05em;";
        const simSlider = document.createElement("input");
        simSlider.type = "range";
        simSlider.min = "10";
        simSlider.max = "100";
        simSlider.step = "5";
        simSlider.className = "cs-sim-slider";
        simSlider.oninput = () => {
          const w = findWidget(this, "similarity");
          const v = Number(simSlider.value);
          if (w) w.value = v;
          simNum.textContent = `${v}%`;
          simText.textContent = similarityLabel(v);
        };
        const simFoot = document.createElement("div");
        simFoot.style.cssText = "display:flex;justify-content:space-between;font-size:8px;color:#6b7280;margin-bottom:10px;";
        simFoot.innerHTML = `<span>NEW PERSON</span><span>NEAR TWIN</span>`;
        simSec.innerHTML = `<div class="cs-sec-head"><span class="cs-sec-label">04 SIMILARITY</span></div>`;
        const simValRow = document.createElement("div");
        simValRow.style.cssText = "display:flex;justify-content:space-between;align-items:baseline;";
        simValRow.append(simNum, simText);
        simSec.append(simValRow, simSlider, simFoot);

        // 05 GENERATIONS
        const genSec = document.createElement("div");
        genSec.innerHTML = `<div class="cs-sec-head"><span class="cs-sec-label">05 GENERATIONS</span></div>`;
        const genRow = document.createElement("div");
        genRow.className = "cs-gen-row";
        const genCaption = document.createElement("div");
        genCaption.style.cssText = "font-size:8px;color:#6b7280;letter-spacing:0.06em;margin-bottom:6px;";
        genCaption.textContent = "ONE RENDER FROM THE PROMPT";
        genSec.append(genRow, genCaption);

        const runBtn = document.createElement("button");
        runBtn.type = "button";
        runBtn.className = "cs-run-btn";
        runBtn.textContent = "▶ RUN";
        runBtn.onclick = () => {
          syncClipTypeForGraph(findWidget(this, "model_preset")?.value || modelSelect.value);
          app.queuePrompt?.(0, 1);
        };

        rightCol.append(frameSec, simSec, genSec, runBtn);
        mainGrid.append(leftCol, rightCol);

        // 02 NOTES
        const notesSec = document.createElement("div");
        notesSec.innerHTML = `<div class="cs-sec-head"><span class="cs-sec-label">02 NOTES</span></div>`;
        const notesArea = document.createElement("textarea");
        notesArea.className = "cs-notes";
        notesArea.placeholder = "Notes for the prompt — anything to add or avoid, e.g. matte skin, no shine, soft freckles...";
        notesArea.value = findWidget(this, "extra_details")?.value || "";
        notesArea.oninput = () => {
          const w = findWidget(this, "extra_details");
          if (w) w.value = notesArea.value;
        };
        notesSec.appendChild(notesArea);

        root.append(topbar, mainGrid, notesSec);

        const readCustomTags = () => {
          try {
            return JSON.parse(findWidget(this, "ref_custom_tags_json")?.value || "{}");
          } catch {
            return {};
          }
        };

        const readSlotTags = (slot) => {
          const map = readCustomTags();
          const raw = map[String(slot)];
          if (Array.isArray(raw)) return raw.filter((t) => t && t !== "None");
          const tw = findWidget(this, `ref${slot}_tag`);
          if (typeof raw === "string" && raw.trim()) return [raw.trim()];
          if (tw && tw.value && tw.value !== "None" && tw.value !== "Custom") return [tw.value];
          return [];
        };

        const writeSlotTags = (slot, tags) => {
          const clean = [...new Set(tags.map((t) => t.trim()).filter((t) => t && t !== "None"))];
          const cw = findWidget(this, "ref_custom_tags_json");
          if (cw) {
            const map = readCustomTags();
            if (clean.length) map[String(slot)] = clean;
            else delete map[String(slot)];
            cw.value = JSON.stringify(map);
          }
          const tw = findWidget(this, `ref${slot}_tag`);
          if (tw) tw.value = clean.length ? (ATTRIBUTE_TAGS.includes(clean[0]) ? clean[0] : "Custom") : "None";
        };

        const uploadToSlot = async (file, i) => {
          if (!file) return;
          previews[i] = URL.createObjectURL(file);
          render();
          try {
            const fd = new FormData();
            fd.append("image", file, file.name);
            const resp = await api.fetchApi("/upload/image", { method: "POST", body: fd });
            if (resp.ok) {
              const data = await resp.json();
              if (data.name) {
                const fw = findWidget(this, "ref_filenames_json");
                if (fw) {
                  let fmap = {};
                  try { fmap = JSON.parse(fw.value || "{}"); } catch {}
                  fmap[String(i)] = data.name;
                  fw.value = JSON.stringify(fmap);
                }
                const inp = this.inputs?.find((x) => x.name === `ref_image_${i}`);
                if (inp && inp.link != null) {
                  const link = app.graph.links[inp.link];
                  const srcNode = link ? app.graph.getNodeById(link.origin_id) : null;
                  const imgW = srcNode ? findWidget(srcNode, "image") : null;
                  if (imgW) {
                    imgW.value = data.name;
                    srcNode.setDirtyCanvas?.(true, true);
                  }
                }
              }
            }
          } catch (e) {
            console.warn("CharacterStudio upload failed:", e);
          }
        };

        const render = () => {
          createBtn.classList.toggle("active", mode === "CREATE");
          editBtn.classList.toggle("active", mode === "EDIT");
          notesArea.placeholder =
            mode === "EDIT"
              ? "Describe the edit — e.g. make the eyes hazel, add soft freckles, keep everything else identical..."
              : "Notes for the prompt — anything to add or avoid, e.g. matte skin, no shine, soft freckles...";

          const customMap = readCustomTags();

          // Render 6 reference cards (multi-tag support)
          refGrid.innerHTML = "";
          for (let i = 1; i <= 6; i++) {
            const slotTags = readSlotTags(i);

            const card = document.createElement("div");
            card.className = "cs-ref-card";

            const fileInput = document.createElement("input");
            fileInput.type = "file";
            fileInput.accept = "image/*";
            fileInput.style.display = "none";
            fileInput.onchange = () => uploadToSlot(fileInput.files?.[0], i);

            const thumb = document.createElement("div");
            thumb.className = "cs-ref-thumb";
            thumb.innerHTML = `<span class="cs-ref-idx">${String(i).padStart(2, "0")}</span>`;
            if (previews[i]) {
              const img = document.createElement("img");
              img.src = previews[i];
              thumb.appendChild(img);
            } else {
              const lbl = document.createElement("span");
              lbl.textContent = "DROP PHOTO";
              thumb.appendChild(lbl);
            }
            thumb.onclick = () => fileInput.click();
            thumb.ondragover = (e) => e.preventDefault();
            thumb.ondrop = (e) => {
              e.preventDefault();
              uploadToSlot(e.dataTransfer?.files?.[0], i);
            };

            card.append(thumb, fileInput);

            if (previews[i]) {
              const btns = document.createElement("div");
              btns.className = "cs-card-btns";
              const repBtn = document.createElement("button");
              repBtn.type = "button";
              repBtn.className = "cs-btn-dark";
              repBtn.textContent = "REPLACE";
              repBtn.onclick = () => fileInput.click();

              const addTagBtn = document.createElement("button");
              addTagBtn.type = "button";
              addTagBtn.className = "cs-btn-dark";
              addTagBtn.textContent = "+ ADD TAG";
              addTagBtn.onclick = () => {
                openTagMenuSlot = openTagMenuSlot === i ? null : i;
                render();
              };
              btns.append(repBtn, addTagBtn);
              card.appendChild(btns);
            } else {
              const upBtn = document.createElement("button");
              upBtn.type = "button";
              upBtn.className = "cs-btn-dark";
              upBtn.textContent = "UPLOAD IMAGE";
              upBtn.onclick = () => fileInput.click();
              card.appendChild(upBtn);
            }

            if (openTagMenuSlot === i) {
              const pop = document.createElement("div");
              pop.className = "cs-tag-popover";

              const tgrid = document.createElement("div");
              tgrid.className = "cs-tag-grid";
              ATTRIBUTE_TAGS.forEach((optVal) => {
                const pillBtn = document.createElement("button");
                pillBtn.type = "button";
                const isSel = slotTags.includes(optVal);
                pillBtn.className = `cs-tag-opt${isSel ? " selected" : ""}`;
                pillBtn.textContent = optVal;
                pillBtn.onclick = () => {
                  const next = isSel
                    ? slotTags.filter((x) => x !== optVal)
                    : [...slotTags, optVal];
                  writeSlotTags(i, next);
                  render();
                };
                tgrid.appendChild(pillBtn);
              });

              const customRow = document.createElement("div");
              customRow.style.cssText = "display:flex;gap:4px;";
              const cin = document.createElement("input");
              cin.type = "text";
              cin.className = "cs-tag-menu";
              cin.placeholder = "Custom tag + Enter";
              cin.onkeydown = (e) => {
                if (e.key === "Enter" && cin.value.trim()) {
                  writeSlotTags(i, [...slotTags, cin.value.trim()]);
                  cin.value = "";
                  render();
                }
              };
              const doneBtn = document.createElement("button");
              doneBtn.type = "button";
              doneBtn.className = "cs-btn-dark";
              doneBtn.style.width = "46px";
              doneBtn.textContent = "DONE";
              doneBtn.onclick = () => {
                if (cin.value.trim()) {
                  writeSlotTags(i, [...slotTags, cin.value.trim()]);
                }
                openTagMenuSlot = null;
                render();
              };
              customRow.append(cin, doneBtn);
              pop.append(tgrid, customRow);
              card.appendChild(pop);
            }

            if (slotTags.length) {
              const chips = document.createElement("div");
              chips.className = "cs-tag-chips";
              slotTags.forEach((t) => {
                const chip = document.createElement("span");
                chip.className = "cs-tag-chip";
                chip.textContent = `${t} `;
                const x = document.createElement("button");
                x.type = "button";
                x.textContent = "×";
                x.onclick = () => {
                  writeSlotTags(i, slotTags.filter((item) => item !== t));
                  render();
                };
                chip.appendChild(x);
                chips.appendChild(chip);
              });
              card.appendChild(chips);
            } else {
              const hint = document.createElement("div");
              hint.className = "cs-tag-hint";
              hint.textContent = "No tags — blends in everything the other tags don't cover";
              card.appendChild(hint);
            }

            refGrid.appendChild(card);
          }

          // Render 03 FRAME
          const arW = findWidget(this, "aspect_ratio");
          const curAR = FRAME_PRESETS.find((p) => p.value === arW?.value) || FRAME_PRESETS[0];
          frameBtns.innerHTML = "";
          FRAME_PRESETS.forEach((fp) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = `cs-frame-btn${fp.value === curAR.value ? " active" : ""}`;
            b.textContent = fp.label;
            b.onclick = () => {
              if (arW) arW.value = fp.value;
              render();
            };
            frameBtns.appendChild(b);
          });
          const maxBox = 122;
          const [rw, rh] = curAR.ratio;
          const scale = maxBox / Math.max(rw, rh);
          frameBox.style.width = `${Math.round(rw * scale)}px`;
          frameBox.style.height = `${Math.round(rh * scale)}px`;
          frameRatioLbl.textContent = curAR.label;
          const mp = ((curAR.w * curAR.h) / 1_000_000).toFixed(1);
          dimRow.innerHTML = `<span class="cs-dim-big">${curAR.w} × ${curAR.h}</span><span class="cs-dim-mp">${mp} MP</span>`;

          // Render 04 SIMILARITY
          const simVal = findWidget(this, "similarity")?.value ?? 85;
          simNum.textContent = `${simVal}%`;
          simText.textContent = similarityLabel(simVal);
          simSlider.value = String(simVal);

          // Render 05 GENERATIONS
          const genW = findWidget(this, "num_generations");
          const genVal = Number(genW?.value ?? 1);
          genCaption.textContent = GEN_CAPTIONS[genVal] || `${genVal} RENDERS FROM THE PROMPT`;
          genRow.innerHTML = "";
          [1, 2, 3, 4].forEach((n) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = `cs-frame-btn${genVal === n ? " active" : ""}`;
            b.textContent = String(n);
            b.onclick = () => {
              if (genW) genW.value = n;
              render();
            };
            genRow.appendChild(b);
          });
        };

        this._csSyncFromWidgets = () => {
          nameInput.value = findWidget(this, "character_name")?.value || "";
          notesArea.value = findWidget(this, "extra_details")?.value || "";
          const curPreset = findWidget(this, "model_preset")?.value;
          if (curPreset && MODEL_PRESETS[curPreset]) {
            modelSelect.value = curPreset;
          }
          render();
          setTimeout(() => syncClipTypeForGraph(modelSelect.value), 0);
        };

        render();
        this.addDOMWidget("face_studio_ui", "div", root, { serialize: false });
        this.size = [Math.max(this.size[0], 680), Math.max(this.size[1], 560)];
        return res;
      };

      const onConfigure = nodeType.prototype.onConfigure;
      nodeType.prototype.onConfigure = function () {
        const res = onConfigure?.apply(this, arguments);
        this._csSyncFromWidgets?.();
        return res;
      };
    }

    // ==================== 02. BODY BUILDER (GhostAI 3-Column Studio UI) ====================
    if (nodeData.name === "CharacterStudioBodyBuilder") {
      const BODY_CALLOUTS = {
        height: {
          label: "HEIGHT",
          side: "left",
          top: "14%",
          options: ["Auto", '5\'0" (152 cm)', '5\'2" (157 cm)', '5\'4" (163 cm)', '5\'6" (168 cm)', '5\'8" (173 cm)', '5\'10" (178 cm)', '6\'0" (183 cm)'],
          dot: [78, 22],
          lineFrom: [58, 38],
        },
        build_preset: {
          label: "BUILD",
          side: "left",
          top: "33%",
          options: ["Fit-curvy", "Slim", "Athletic / Fit", "Curvy / Hourglass", "Soft / Average", "Muscular", "Petite", "Tall & Slender", "Custom"],
          dot: [108, 72],
          lineFrom: [58, 86],
        },
        waist: {
          label: "WAIST",
          side: "left",
          top: "52%",
          options: ["Auto", "Very slim", "Slim", "Defined", "Average", "Soft"],
          dot: [118, 114],
          lineFrom: [58, 130],
        },
        hips: {
          label: "HIPS",
          side: "left",
          top: "69%",
          options: ["Auto", "Narrow", "Balanced", "Wide", "Curvy"],
          dot: [112, 146],
          lineFrom: [58, 168],
        },
        thighs: {
          label: "THIGHS",
          side: "left",
          top: "85%",
          options: ["Auto", "Slender", "Toned", "Athletic", "Curvy", "Thick"],
          dot: [114, 186],
          lineFrom: [58, 204],
        },
        bust: {
          label: "BUST",
          manLabel: "CHEST",
          side: "right",
          top: "37%",
          options: ["Auto", "Small", "Medium", "Full", "Very full"],
          dot: [152, 86],
          lineFrom: [202, 86],
        },
        stomach: {
          label: "STOMACH",
          side: "right",
          top: "54%",
          options: ["Auto", "Flat", "Toned", "Defined abs", "Soft"],
          dot: [135, 118],
          lineFrom: [202, 126],
        },
        glutes: {
          label: "GLUTES",
          side: "right",
          top: "71%",
          options: ["Auto", "Slim", "Toned", "Sculpted", "Full"],
          dot: [160, 152],
          lineFrom: [202, 166],
        },
      };

      const BODY_FRAME_PRESETS = [
        { label: "9:16", value: "9:16 Vertical (768x1344)", w: 768, h: 1344, ratio: [9, 16] },
        { label: "3:4", value: "3:4 Portrait (896x1152)", w: 896, h: 1152, ratio: [3, 4] },
      ];

      const BODY_GEN_CAPTIONS = {
        1: "ONE RENDER",
        2: "TWO RENDERS",
        3: "THREE RENDERS",
        4: "FOUR RENDERS",
      };

      const onNodeCreated = nodeType.prototype.onNodeCreated;
      nodeType.prototype.onNodeCreated = function () {
        const res = onNodeCreated?.apply(this, arguments);

        hideRawWidgets(this, [
          "character_name",
          "gender",
          "mode",
          "model_preset",
          "aspect_ratio",
          "num_generations",
          "height",
          "build_preset",
          "waist",
          "hips",
          "thighs",
          "bust",
          "stomach",
          "glutes",
          "outfit",
          "notes",
          "body_notes",
          "face_filename",
        ]);

        let facePreviewUrl = null;
        let openCalloutKey = null;

        const root = document.createElement("div");
        root.className = "cs-root";

        // ---- TOP BAR ----
        const topbar = document.createElement("div");
        topbar.className = "cs-topbar";

        const nameCol = document.createElement("div");
        nameCol.style.cssText = "flex:1;display:flex;flex-direction:column;gap:3px;";
        const nameLbl = document.createElement("span");
        nameLbl.className = "cs-sec-label";
        nameLbl.textContent = "CHARACTER NAME";
        const nameRow = document.createElement("div");
        nameRow.style.cssText = "display:flex;align-items:center;gap:8px;";
        const nameWrap = document.createElement("div");
        nameWrap.className = "cs-name-wrap";
        const nameInput = document.createElement("input");
        nameInput.className = "cs-name-input";
        nameInput.placeholder = "Name your character";
        nameInput.value = findWidget(this, "character_name")?.value || "";
        const saveHint = document.createElement("span");
        saveHint.style.cssText = "font-size:9px;color:#6b7280;white-space:nowrap;";
        nameInput.oninput = () => {
          const w = findWidget(this, "character_name");
          if (w) w.value = nameInput.value;
          saveHint.textContent = `Saved as "${nameInput.value || "Character"} Body Front.png"`;
        };
        nameWrap.appendChild(nameInput);
        saveHint.textContent = `Saved as "${nameInput.value || "Character"} Body Front.png"`;
        nameRow.append(nameWrap, saveHint);
        nameCol.append(nameLbl, nameRow);

        const womanBtn = document.createElement("button");
        womanBtn.type = "button";
        womanBtn.className = "cs-mode-btn active";
        womanBtn.textContent = "♀ WOMAN";
        const manBtn = document.createElement("button");
        manBtn.type = "button";
        manBtn.className = "cs-mode-btn";
        manBtn.textContent = "♂ MAN";

        const createBtn = document.createElement("button");
        createBtn.type = "button";
        createBtn.className = "cs-mode-btn active";
        createBtn.textContent = "✦ CREATE";
        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "cs-mode-btn";
        editBtn.textContent = "EDIT";

        const modelSelect = document.createElement("select");
        modelSelect.className = "cs-mode-btn";
        modelSelect.style.maxWidth = "138px";
        Object.keys(MODEL_PRESETS).forEach((m) => {
          const opt = document.createElement("option");
          opt.value = m;
          opt.textContent = m;
          modelSelect.appendChild(opt);
        });
        const mw = findWidget(this, "model_preset");
        if (mw) modelSelect.value = mw.value;
        modelSelect.onchange = () => {
          if (mw) mw.value = modelSelect.value;
          applyModelPresetToGraph(modelSelect.value);
        };

        topbar.append(nameCol, womanBtn, manBtn, createBtn, editBtn, modelSelect);

        // ---- 3-COLUMN MAIN GRID ----
        const main3 = document.createElement("div");
        main3.style.cssText = "display:grid;grid-template-columns:170px 1fr 196px;gap:12px;align-items:stretch;";

        // -- LEFT COL: 01 CHARACTER, 02 OUTFIT, 03 NOTES --
        const leftCol = document.createElement("div");
        leftCol.style.cssText = "display:flex;flex-direction:column;gap:8px;";

        const charHead = document.createElement("div");
        charHead.className = "cs-sec-head";
        charHead.innerHTML = `<span class="cs-sec-label">01 CHARACTER</span>`;

        const charCard = document.createElement("div");
        charCard.className = "cs-ref-card";
        const faceInput = document.createElement("input");
        faceInput.type = "file";
        faceInput.accept = "image/*";
        faceInput.style.display = "none";

        const faceThumb = document.createElement("div");
        faceThumb.className = "cs-ref-thumb";
        faceThumb.style.aspectRatio = "3 / 3.4";
        const faceBtn = document.createElement("button");
        faceBtn.type = "button";
        faceBtn.className = "cs-btn-dark";
        faceBtn.style.padding = "6px";

        const uploadFace = async (file) => {
          if (!file) return;
          facePreviewUrl = URL.createObjectURL(file);
          renderBody();
          try {
            const fd = new FormData();
            fd.append("image", file, file.name);
            const resp = await api.fetchApi("/upload/image", { method: "POST", body: fd });
            if (resp.ok) {
              const data = await resp.json();
              const fw = findWidget(this, "face_filename");
              if (fw && data.name) fw.value = data.name;
            }
          } catch (e) {
            console.warn("BodyBuilder face upload failed:", e);
          }
        };

        faceInput.onchange = () => uploadFace(faceInput.files?.[0]);
        faceThumb.onclick = () => faceInput.click();
        faceThumb.ondragover = (e) => e.preventDefault();
        faceThumb.ondrop = (e) => {
          e.preventDefault();
          uploadFace(e.dataTransfer?.files?.[0]);
        };
        faceBtn.onclick = () => faceInput.click();
        charCard.append(faceThumb, faceInput, faceBtn);

        const outfitHead = document.createElement("div");
        outfitHead.innerHTML = `<span class="cs-sec-label">02 OUTFIT</span>`;
        const outfitIn = document.createElement("input");
        outfitIn.className = "cs-notes";
        outfitIn.style.minHeight = "32px";
        outfitIn.style.resize = "none";
        outfitIn.value = findWidget(this, "outfit")?.value || "a simple matching black cotton bra and underwear";
        outfitIn.oninput = () => {
          const w = findWidget(this, "outfit");
          if (w) w.value = outfitIn.value;
        };

        const notesHead = document.createElement("div");
        notesHead.innerHTML = `<span class="cs-sec-label">03 NOTES</span>`;
        const notesIn = document.createElement("input");
        notesIn.className = "cs-notes";
        notesIn.style.minHeight = "32px";
        notesIn.style.resize = "none";
        notesIn.placeholder = "e.g. small tattoo on the left ankle";
        notesIn.value = findWidget(this, "notes")?.value || "";
        notesIn.oninput = () => {
          const w = findWidget(this, "notes");
          if (w) w.value = notesIn.value;
        };

        leftCol.append(charHead, charCard, outfitHead, outfitIn, notesHead, notesIn);

        // -- CENTER COL: 04 BODY + GLOWING SILHOUETTE + 8 CALLOUTS --
        const centerCol = document.createElement("div");
        centerCol.style.cssText = "display:flex;flex-direction:column;gap:8px;";

        const bodyHead = document.createElement("div");
        bodyHead.className = "cs-sec-head";
        bodyHead.innerHTML = `<span class="cs-sec-label">04 BODY</span>`;
        const resetBtn = document.createElement("button");
        resetBtn.type = "button";
        resetBtn.className = "cs-clear-all";
        resetBtn.textContent = "RESET";
        resetBtn.onclick = () => {
          const defaults = {
            height: "Auto",
            build_preset: "Fit-curvy",
            waist: "Auto",
            hips: "Wide",
            thighs: "Auto",
            bust: "Auto",
            stomach: "Auto",
            glutes: "Auto",
          };
          Object.entries(defaults).forEach(([k, v]) => {
            const w = findWidget(this, k);
            if (w) w.value = v;
          });
          openCalloutKey = null;
          renderBody();
        };
        bodyHead.appendChild(resetBtn);

        const bodyStage = document.createElement("div");
        bodyStage.style.cssText =
          "position:relative;flex:1;min-height:330px;background:radial-gradient(#1f222d 1px, #0a0b0f 1px);background-size:12px 12px;border:1px solid #242733;border-radius:8px;overflow:hidden;";

        const svgNS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(svgNS, "svg");
        svg.setAttribute("viewBox", "0 0 260 250");
        svg.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;";

        const defs = document.createElementNS(svgNS, "defs");
        defs.innerHTML = `
          <filter id="csGlow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="4" result="blur"/>
            <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
          </filter>
          <radialGradient id="csBodyFill" cx="50%" cy="40%" r="60%">
            <stop offset="0%" stop-color="#e2e8f0" stop-opacity="0.55"/>
            <stop offset="100%" stop-color="#64748b" stop-opacity="0.18"/>
          </radialGradient>
        `;
        svg.appendChild(defs);

        // Height ruler line on left
        const ruler = document.createElementNS(svgNS, "g");
        ruler.innerHTML = `
          <line x1="76" y1="22" x2="76" y2="232" stroke="#475569" stroke-width="1"/>
          <line x1="71" y1="22" x2="81" y2="22" stroke="#64748b" stroke-width="1"/>
          <line x1="71" y1="232" x2="81" y2="232" stroke="#64748b" stroke-width="1"/>
        `;
        svg.appendChild(ruler);

        const silGroup = document.createElementNS(svgNS, "g");
        silGroup.classList.add("cs-morph");
        silGroup.style.transformOrigin = "135px 232px";
        const silHead = document.createElementNS(svgNS, "ellipse");
        silHead.setAttribute("cx", "135");
        silHead.setAttribute("cy", "26");
        silHead.setAttribute("rx", "9");
        silHead.setAttribute("ry", "11");
        silHead.setAttribute("fill", "url(#csBodyFill)");
        silHead.setAttribute("stroke", "#e2e8f0");
        silHead.setAttribute("stroke-width", "1.4");
        silHead.setAttribute("filter", "url(#csGlow)");

        const silBody = document.createElementNS(svgNS, "path");
        silBody.classList.add("cs-morph");
        silBody.setAttribute("fill", "url(#csBodyFill)");
        silBody.setAttribute("stroke", "#e2e8f0");
        silBody.setAttribute("stroke-width", "1.4");
        silBody.setAttribute("filter", "url(#csGlow)");
        silGroup.append(silHead, silBody);
        svg.appendChild(silGroup);

        const connectorsGroup = document.createElementNS(svgNS, "g");
        svg.appendChild(connectorsGroup);
        bodyStage.appendChild(svg);

        const calloutLayer = document.createElement("div");
        calloutLayer.style.cssText = "position:absolute;inset:0;pointer-events:none;";
        bodyStage.appendChild(calloutLayer);

        const bodyNotesArea = document.createElement("textarea");
        bodyNotesArea.className = "cs-notes";
        bodyNotesArea.style.minHeight = "44px";
        bodyNotesArea.placeholder = "Anything else about the body, e.g. long legs, broad back, light tan, freckles on the shoulders...";
        bodyNotesArea.value = findWidget(this, "body_notes")?.value || "";
        bodyNotesArea.oninput = () => {
          const w = findWidget(this, "body_notes");
          if (w) w.value = bodyNotesArea.value;
        };

        centerCol.append(bodyHead, bodyStage, bodyNotesArea);

        // -- RIGHT COL: 05 FRAME, 06 GENERATIONS, RUN --
        const rightCol = document.createElement("div");
        rightCol.style.cssText = "display:flex;flex-direction:column;";

        const frameSec = document.createElement("div");
        frameSec.innerHTML = `<div class="cs-sec-head"><span class="cs-sec-label">05 FRAME</span></div>`;
        const frameBtns = document.createElement("div");
        frameBtns.className = "cs-frame-btns";
        frameBtns.style.gridTemplateColumns = "1fr 1fr";
        const frameCanvas = document.createElement("div");
        frameCanvas.className = "cs-frame-canvas";
        frameCanvas.style.position = "relative";
        frameCanvas.style.height = "190px";
        const outLbl = document.createElement("span");
        outLbl.style.cssText = "position:absolute;top:6px;left:8px;font-size:8px;color:#6b7280;letter-spacing:0.08em;";
        outLbl.textContent = "OUTPUT";
        const frameRatioLbl = document.createElement("span");
        frameRatioLbl.style.cssText = "position:absolute;bottom:6px;right:8px;font-size:8.5px;color:#9ca3af;font-weight:700;";
        const frameBox = document.createElement("div");
        frameBox.className = "cs-frame-box";
        frameCanvas.append(outLbl, frameBox, frameRatioLbl);
        const dimRow = document.createElement("div");
        dimRow.className = "cs-dim-row";
        frameSec.append(frameBtns, frameCanvas, dimRow);

        const genSec = document.createElement("div");
        genSec.style.marginTop = "auto";
        genSec.innerHTML = `<div class="cs-sec-head"><span class="cs-sec-label">06 GENERATIONS</span></div>`;
        const genRow = document.createElement("div");
        genRow.className = "cs-gen-row";
        const genCaption = document.createElement("div");
        genCaption.style.cssText = "font-size:8px;color:#6b7280;letter-spacing:0.06em;margin-bottom:6px;";
        genSec.append(genRow, genCaption);

        const runBtn = document.createElement("button");
        runBtn.type = "button";
        runBtn.className = "cs-run-btn";
        runBtn.textContent = "▶ RUN";
        runBtn.onclick = () => app.queuePrompt?.(0, 1);

        rightCol.append(frameSec, genSec, runBtn);
        main3.append(leftCol, centerCol, rightCol);
        root.append(topbar, main3);

        const computeSilhouettePath = () => {
          const g = findWidget(this, "gender")?.value || "WOMAN";
          const b = findWidget(this, "build_preset")?.value || "Fit-curvy";
          const w = findWidget(this, "waist")?.value || "Auto";
          const h = findWidget(this, "hips")?.value || "Wide";
          const t = findWidget(this, "thighs")?.value || "Auto";
          const bu = findWidget(this, "bust")?.value || "Auto";
          const gl = findWidget(this, "glutes")?.value || "Auto";

          let sh = g === "MAN" ? 27 : 22;
          let chest = g === "MAN" ? 21 : 18;
          let wa = g === "MAN" ? 18 : 13;
          let hi = g === "MAN" ? 18 : 23;
          let th = g === "MAN" ? 10.5 : 11;

          if (b === "Slim" || b === "Petite" || b === "Tall & Slender") { sh -= 2; chest -= 2; wa -= 2; hi -= 3; th -= 1.5; }
          if (b === "Curvy / Hourglass") { wa -= 2; hi += 4; chest += 3; th += 2; }
          if (b === "Muscular" || b === "Athletic / Fit") { sh += 3; chest += 2; th += 1; }

          if (w === "Very slim") wa -= 2.5;
          else if (w === "Slim") wa -= 1;
          else if (w === "Average" || w === "Soft") wa += 3.5;

          if (h === "Narrow") hi -= 3;
          else if (h === "Wide" || h === "Curvy") hi += 3.5;

          if (gl === "Sculpted" || gl === "Full") hi += 1.5;

          if (bu === "Small") chest -= 2.5;
          else if (bu === "Full" || bu === "Very full") chest += 3;

          if (t === "Slender") th -= 1.5;
          else if (t === "Curvy" || t === "Thick") th += 2.5;

          const cx = 135;
          return [
            `M ${cx - 4} 37`,
            `L ${cx - sh} 46`,
            // Left arm
            `L ${cx - sh - 16} 118`,
            `L ${cx - sh - 11} 120`,
            `L ${cx - sh + 2} 66`,
            // Torso left
            `C ${cx - chest} 78, ${cx - wa} 98, ${cx - wa} 114`,
            `C ${cx - wa} 126, ${cx - hi} 134, ${cx - hi} 150`,
            `C ${cx - hi} 166, ${cx - th - 4} 182, ${cx - th - 2} 198`,
            `L ${cx - 9} 232`,
            `L ${cx - 4} 232`,
            `L ${cx - 2} 166`,
            `Q ${cx} 160, ${cx + 2} 166`,
            `L ${cx + 4} 232`,
            `L ${cx + 9} 232`,
            `L ${cx + th + 2} 198`,
            `C ${cx + th + 4} 182, ${cx + hi} 166, ${cx + hi} 150`,
            `C ${cx + hi} 134, ${cx + wa} 126, ${cx + wa} 114`,
            `C ${cx + wa} 98, ${cx + chest} 78, ${cx + sh - 2} 66`,
            // Right arm
            `L ${cx + sh + 11} 120`,
            `L ${cx + sh + 16} 118`,
            `L ${cx + sh} 46`,
            `L ${cx + 4} 37`,
            "Z",
          ].join(" ");
        };

        const renderBody = () => {
          const gVal = findWidget(this, "gender")?.value || "WOMAN";
          const mVal = findWidget(this, "mode")?.value || "CREATE";
          womanBtn.classList.toggle("active", gVal === "WOMAN");
          manBtn.classList.toggle("active", gVal === "MAN");
          createBtn.classList.toggle("active", mVal === "CREATE");
          editBtn.classList.toggle("active", mVal === "EDIT");

          // Character photo card
          if (facePreviewUrl) {
            faceThumb.innerHTML = `<span class="cs-ref-idx">FACE</span>`;
            const img = document.createElement("img");
            img.src = facePreviewUrl;
            faceThumb.appendChild(img);
            faceBtn.textContent = "REPLACE";
          } else {
            faceThumb.innerHTML = `<span class="cs-ref-idx">FACE</span><span>DROP FACE</span>`;
            faceBtn.textContent = "UPLOAD IMAGE";
          }

          // Silhouette & height scale
          const hVal = findWidget(this, "height")?.value || "Auto";
          const hScale = HEIGHT_SCALES[hVal] ?? 1.0;
          silGroup.style.transform = `scaleY(${hScale})`;
          silBody.setAttribute("d", computeSilhouettePath());

          // Connectors + 8 Callout cards
          connectorsGroup.innerHTML = "";
          calloutLayer.innerHTML = "";

          Object.entries(BODY_CALLOUTS).forEach(([key, cfg]) => {
            const w = findWidget(this, key);
            const curVal = w ? w.value : "Auto";
            const dispLabel = gVal === "MAN" && cfg.manLabel ? cfg.manLabel : cfg.label;
            const isSet = curVal && curVal !== "Auto";

            const line = document.createElementNS(svgNS, "line");
            line.setAttribute("x1", String(cfg.lineFrom[0]));
            line.setAttribute("y1", String(cfg.lineFrom[1]));
            line.setAttribute("x2", String(cfg.dot[0]));
            line.setAttribute("y2", String(cfg.dot[1]));
            line.setAttribute("stroke", isSet ? "#94a3b8" : "#334155");
            line.setAttribute("stroke-width", "1");
            const dot = document.createElementNS(svgNS, "circle");
            dot.setAttribute("cx", String(cfg.dot[0]));
            dot.setAttribute("cy", String(cfg.dot[1]));
            dot.setAttribute("r", "2.6");
            dot.setAttribute("fill", isSet ? "#f8fafc" : "#64748b");
            connectorsGroup.append(line, dot);

            const card = document.createElement("div");
            card.style.cssText = `position:absolute;top:${cfg.top};${cfg.side === "left" ? "left:8px" : "right:8px"};width:86px;background:rgba(15,17,24,0.92);border:1px solid ${
              isSet ? "#64748b" : "#262934"
            };border-radius:6px;padding:4px 7px;cursor:pointer;pointer-events:auto;box-sizing:border-box;`;
            card.innerHTML = `<div style="font-size:7.5px;font-weight:700;color:#64748b;letter-spacing:0.06em">${dispLabel}</div><div style="font-size:9.5px;font-weight:700;color:${
              isSet ? "#f8fafc" : "#94a3b8"
            };white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${curVal}</div>`;

            card.onclick = (e) => {
              e.stopPropagation();
              openCalloutKey = openCalloutKey === key ? null : key;
              renderBody();
            };

            if (openCalloutKey === key) {
              const sel = document.createElement("select");
              sel.className = "cs-tag-menu";
              sel.style.marginTop = "3px";
              cfg.options.forEach((optV) => {
                const o = document.createElement("option");
                o.value = optV;
                o.textContent = optV;
                if (optV === curVal) o.selected = true;
                sel.appendChild(o);
              });
              sel.onclick = (e) => e.stopPropagation();
              sel.onchange = () => {
                if (w) w.value = sel.value;
                openCalloutKey = null;
                renderBody();
              };
              card.appendChild(sel);
            }

            calloutLayer.appendChild(card);
          });

          // 05 FRAME
          const arW = findWidget(this, "aspect_ratio");
          const curAR = BODY_FRAME_PRESETS.find((p) => p.value === arW?.value) || BODY_FRAME_PRESETS[0];
          frameBtns.innerHTML = "";
          BODY_FRAME_PRESETS.forEach((fp) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = `cs-frame-btn${fp.value === curAR.value ? " active" : ""}`;
            b.textContent = fp.label;
            b.onclick = () => {
              if (arW) arW.value = fp.value;
              renderBody();
            };
            frameBtns.appendChild(b);
          });
          const maxBox = 148;
          const [rw, rh] = curAR.ratio;
          const sc = maxBox / Math.max(rw, rh);
          frameBox.style.width = `${Math.round(rw * sc)}px`;
          frameBox.style.height = `${Math.round(rh * sc)}px`;
          frameRatioLbl.textContent = curAR.label;
          const mp = ((curAR.w * curAR.h) / 1_000_000).toFixed(1);
          dimRow.innerHTML = `<span class="cs-dim-big">${curAR.w} × ${curAR.h}</span><span class="cs-dim-mp">${mp} MP</span>`;

          // 06 GENERATIONS
          const genW = findWidget(this, "num_generations");
          const genVal = Number(genW?.value ?? 1);
          genCaption.textContent = BODY_GEN_CAPTIONS[genVal] || `${genVal} RENDERS`;
          genRow.innerHTML = "";
          [1, 2, 3, 4].forEach((n) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = `cs-frame-btn${genVal === n ? " active" : ""}`;
            b.textContent = String(n);
            b.onclick = () => {
              if (genW) genW.value = n;
              renderBody();
            };
            genRow.appendChild(b);
          });
        };

        womanBtn.onclick = () => { const w = findWidget(this, "gender"); if (w) w.value = "WOMAN"; renderBody(); };
        manBtn.onclick = () => { const w = findWidget(this, "gender"); if (w) w.value = "MAN"; renderBody(); };
        createBtn.onclick = () => {
          const w = findWidget(this, "mode");
          if (w) w.value = "CREATE";
          if (modelSelect.value === "Qwen-Image 2.1 (Local)" && app.graph?._nodes) {
            app.graph._nodes.forEach((n) => {
              if (n.type === "CharacterStudioConditioning") {
                setWidgetValue(n, "latent_mode", "qwen_image21 (Vision Blend - New Face)", { matchOptions: true });
              }
            });
          }
          renderBody();
        };
        editBtn.onclick = () => {
          const w = findWidget(this, "mode");
          if (w) w.value = "EDIT";
          if (modelSelect.value === "Qwen-Image 2.1 (Local)" && app.graph?._nodes) {
            app.graph._nodes.forEach((n) => {
              if (n.type === "CharacterStudioConditioning") {
                setWidgetValue(n, "latent_mode", "qwen_image21 (Edit / Pixel-Locked)", { matchOptions: true });
              }
            });
          }
          renderBody();
        };

        this._csSyncBodyFromWidgets = () => {
          nameInput.value = findWidget(this, "character_name")?.value || "";
          outfitIn.value = findWidget(this, "outfit")?.value || "";
          notesIn.value = findWidget(this, "notes")?.value || "";
          bodyNotesArea.value = findWidget(this, "body_notes")?.value || "";
          const curPreset = findWidget(this, "model_preset")?.value;
          if (curPreset && MODEL_PRESETS[curPreset]) modelSelect.value = curPreset;
          renderBody();
          setTimeout(() => syncClipTypeForGraph(modelSelect.value), 0);
        };

        renderBody();
        this.addDOMWidget("body_studio_ui", "div", root, { serialize: false });
        this.size = [Math.max(this.size[0], 960), Math.max(this.size[1], 620)];
        return res;
      };

      const onConfigure = nodeType.prototype.onConfigure;
      nodeType.prototype.onConfigure = function () {
        const res = onConfigure?.apply(this, arguments);
        this._csSyncBodyFromWidgets?.();
        return res;
      };
    }

    // ==================== 03. RESULTS / GALLERY ====================
    if (nodeData.name === "CharacterStudioGallery") {
      const onNodeCreated = nodeType.prototype.onNodeCreated;
      nodeType.prototype.onNodeCreated = function () {
        const res = onNodeCreated?.apply(this, arguments);
        const takes = [];
        let zoomedTake = null;

        const root = document.createElement("div");
        root.className = "cs-root";
        const head = document.createElement("div");
        head.className = "cs-sec-head";
        const label = document.createElement("span");
        label.className = "cs-sec-label";
        label.textContent = "01 RESULTS";
        const badge = document.createElement("span");
        badge.className = "cs-clear-all";
        badge.textContent = "NO TAKES YET";
        head.append(label, badge);

        const stage = document.createElement("div");
        stage.style.cssText =
          "position:relative;min-height:500px;background:#0a0b0f;border:1px solid #242733;border-radius:8px;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px;align-items:center;justify-items:center;padding:10px;color:#6b7280;font-size:11px;letter-spacing:0.06em;";
        stage.textContent = "RUN TO SEE YOUR RESULTS";

        const downloadFile = (url, filename) => {
          const a = document.createElement("a");
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          a.remove();
        };

        const renderStage = () => {
          if (!takes.length) {
            stage.style.display = "flex";
            stage.textContent = "RUN TO SEE YOUR RESULTS";
            badge.textContent = "NO TAKES YET";
            return;
          }
          badge.textContent = `${takes.length} TAKE${takes.length > 1 ? "S" : ""}`;
          stage.innerHTML = "";

          if (zoomedTake) {
            stage.style.display = "flex";
            const wrap = document.createElement("div");
            wrap.style.cssText = "display:flex;flex-direction:column;gap:8px;width:100%;align-items:center;";
            const bigImg = document.createElement("img");
            bigImg.src = zoomedTake.url;
            bigImg.style.cssText = "width:100%;max-height:540px;object-fit:contain;border-radius:6px;cursor:zoom-out;border:1px solid #2e3240;";
            bigImg.title = "Click to return to grid";
            bigImg.onclick = () => { zoomedTake = null; renderStage(); };

            const zBtns = document.createElement("div");
            zBtns.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;";
            const backBtn = document.createElement("button");
            backBtn.type = "button";
            backBtn.className = "cs-btn-dark";
            backBtn.style.padding = "8px";
            backBtn.textContent = "← ALL TAKES";
            backBtn.onclick = () => { zoomedTake = null; renderStage(); };
            const dlOne = document.createElement("button");
            dlOne.type = "button";
            dlOne.className = "cs-btn-dark";
            dlOne.style.padding = "8px";
            dlOne.textContent = "DOWNLOAD";
            dlOne.onclick = () => downloadFile(zoomedTake.url, zoomedTake.filename);
            zBtns.append(backBtn, dlOne);
            wrap.append(bigImg, zBtns);
            stage.appendChild(wrap);
            return;
          }

          stage.style.display = "grid";
          stage.style.gridTemplateColumns = takes.length === 1 ? "1fr" : "repeat(2, 1fr)";
          takes.forEach((t) => {
            const card = document.createElement("div");
            card.style.cssText = "position:relative;cursor:zoom-in;width:100%;";
            const img = document.createElement("img");
            img.src = t.url;
            img.style.cssText = `width:100%;height:${takes.length === 1 ? "480px" : "260px"};object-fit:contain;background:#07080b;border-radius:6px;border:1px solid #2e3240;display:block;`;
            img.title = "Click to zoom";
            img.onclick = () => { zoomedTake = t; renderStage(); };
            const dlBtn = document.createElement("button");
            dlBtn.type = "button";
            dlBtn.textContent = "↓";
            dlBtn.title = `Download ${t.filename}`;
            dlBtn.style.cssText =
              "position:absolute;right:8px;bottom:8px;width:26px;height:26px;border-radius:5px;border:1px solid rgba(255,255,255,0.25);background:rgba(9,9,11,0.85);color:#fff;cursor:pointer;font-size:13px;line-height:1;padding:0;";
            dlBtn.onclick = (e) => { e.stopPropagation(); downloadFile(t.url, t.filename); };
            card.append(img, dlBtn);
            stage.appendChild(card);
          });
        };

        const foot = document.createElement("div");
        foot.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:6px;";
        const regenBtn = document.createElement("button");
        regenBtn.type = "button";
        regenBtn.className = "cs-run-btn";
        regenBtn.textContent = "REGENERATE";
        regenBtn.onclick = () => {
          syncClipTypeForGraph();
          app.queuePrompt?.(0, 1);
        };

        const dlAllBtn = document.createElement("button");
        dlAllBtn.type = "button";
        dlAllBtn.className = "cs-btn-dark";
        dlAllBtn.style.padding = "9px";
        dlAllBtn.textContent = "DOWNLOAD ALL";
        dlAllBtn.onclick = () => takes.forEach((t) => downloadFile(t.url, t.filename));
        foot.append(regenBtn, dlAllBtn);
        root.append(head, stage, foot);

        this._csUpdateResults = (imgs) => {
          this.imgs = null;
          if (!imgs.length) return;
          imgs.forEach((info) => {
            const url = api.apiURL(
              `/view?filename=${encodeURIComponent(info.filename)}&subfolder=${encodeURIComponent(
                info.subfolder || ""
              )}&type=${encodeURIComponent(info.type || "output")}`
            );
            takes.unshift({ url, filename: info.filename });
          });
          zoomedTake = null;
          renderStage();
        };

        this.addDOMWidget("results_panel", "div", root, { serialize: false });
        this.size = [Math.max(this.size[0], 680), Math.max(this.size[1], 720)];
        return res;
      };

      const onDrawBackground = nodeType.prototype.onDrawBackground;
      nodeType.prototype.onDrawBackground = function () {
        this.imgs = null;
        return onDrawBackground?.apply(this, arguments);
      };

      const onExecuted = nodeType.prototype.onExecuted;
      nodeType.prototype.onExecuted = function (message) {
        onExecuted?.apply(this, arguments);
        this.imgs = null;
        this._csUpdateResults?.(message?.cs_images || message?.images || []);
      };
    }
  },
});
