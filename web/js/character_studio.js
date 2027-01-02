import { app } from "../../../scripts/app.js";
import { api } from "../../../scripts/api.js";
import { HM08Viewport } from "./hm08_renderer.js";

const CS_UI_VERSION = "0.6.4";
let _csServerVersionPromise = null;
function fetchServerVersion() {
  if (!_csServerVersionPromise) {
    _csServerVersionPromise = api
      .fetchApi("/character_studio/version")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.version || null)
      .catch(() => null);
  }
  return _csServerVersionPromise;
}

function createVersionBadge() {
  const pill = document.createElement("span");
  pill.style.cssText =
    "font-size:10px;font-weight:700;letter-spacing:0.06em;padding:2px 6px;border-radius:4px;" +
    "border:1px solid #334155;background:#11141c;color:#93c5fd;white-space:nowrap;flex-shrink:0;";
  pill.textContent = `v${CS_UI_VERSION}`;

  const update = async () => {
    const srv = await fetchServerVersion();
    const wf = app.graph?.extra?.cs_version || null;
    const tip = `UI: v${CS_UI_VERSION} | Server: ${srv ? "v" + srv : "old"} | Workflow: ${wf ? "v" + wf : "unversioned"}`;
    pill.title = tip;
    if (srv && srv !== CS_UI_VERSION) {
      pill.textContent = `UI v${CS_UI_VERSION} ≠ SRV v${srv}`;
      pill.style.color = "#fbbf24";
      pill.style.borderColor = "#b45309";
      pill.style.background = "#2a1f0a";
    } else if (wf && wf !== CS_UI_VERSION) {
      pill.textContent = `WF v${wf} ≠ v${CS_UI_VERSION}`;
      pill.style.color = "#fbbf24";
      pill.style.borderColor = "#b45309";
      pill.style.background = "#2a1f0a";
    } else {
      pill.textContent = `v${CS_UI_VERSION}`;
      pill.style.color = "#86efac";
      pill.style.borderColor = "#166534";
      pill.style.background = "#0a2013";
    }
  };
  setTimeout(update, 150);
  pill._csRefreshVersion = update;
  return pill;
}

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
    bodyLatentMode: "qwen_image21 (Identity Lock - Ref Latent)",
    useControlNet: true,
    controlNetStrength: 0.65,
    controlNetStart: 0.0,
    controlNetEnd: 0.60,
    faceRefinerEnabled: true,
  },
  "MiniMax H3 Q5 (Local)": {
    unet: "MiniMax-H3-Image-Pruned-Q5_K_M.gguf",
    clip: "qwen3vl_32b_minimax_h3-Q4_K_M.gguf",
    clipType: "minimax",
    vae: "minimax_h3_image_vae_fp16.safetensors",
    steps: 6,
    cfg: 1.0,
    sampler: "euler",
    scheduler: "simple",
    latentChannels: "24 (MiniMax H3 Image)",
    latentMode: "minimax_h3 (Image / Multi-Ref)",
    bodyLatentMode: "minimax_h3 (Image / Multi-Ref)",
    useControlNet: false,
    controlNetStrength: 0.0,
    controlNetStart: 0.0,
    controlNetEnd: 0.0,
    faceRefinerEnabled: false,
  },
  "MiniMax H3 Q2_K (Local)": {
    unet: "MiniMax-H3-Image-Pruned-Q2_K.gguf",
    clip: "qwen3vl_32b_minimax_h3-Q4_K_M.gguf",
    clipType: "minimax",
    vae: "minimax_h3_image_vae_fp16.safetensors",
    steps: 6,
    cfg: 1.0,
    sampler: "euler",
    scheduler: "simple",
    latentChannels: "24 (MiniMax H3 Image)",
    latentMode: "minimax_h3 (Image / Multi-Ref)",
    bodyLatentMode: "minimax_h3 (Image / Multi-Ref)",
    useControlNet: false,
    controlNetStrength: 0.0,
    controlNetStart: 0.0,
    controlNetEnd: 0.0,
    faceRefinerEnabled: false,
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
    bodyLatentMode: "empty_latent",
    useControlNet: false,
    controlNetStrength: 0.0,
    controlNetStart: 0.0,
    controlNetEnd: 0.0,
    faceRefinerEnabled: false,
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
    bodyLatentMode: "empty_latent",
    useControlNet: false,
    controlNetStrength: 0.0,
    controlNetStart: 0.0,
    controlNetEnd: 0.0,
    faceRefinerEnabled: false,
  },
  "MiniMax H3": {
    unet: "MiniMax-H3-Image-Pruned-Q5_K_M.gguf",
    clip: "qwen3vl_32b_minimax_h3-Q4_K_M.gguf",
    clipType: "minimax",
    vae: "minimax_h3_image_vae_fp16.safetensors",
    steps: 6,
    cfg: 1.0,
    sampler: "euler",
    scheduler: "simple",
    latentChannels: "24 (MiniMax H3 Image)",
    latentMode: "minimax_h3 (Image / Multi-Ref)",
    bodyLatentMode: "minimax_h3 (Image / Multi-Ref)",
    useControlNet: false,
    controlNetStrength: 0.0,
    controlNetStart: 0.0,
    controlNetEnd: 0.0,
    faceRefinerEnabled: false,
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
    bodyLatentMode: "reference_latents (Edit Models)",
    useControlNet: false,
    controlNetStrength: 0.0,
    controlNetStart: 0.0,
    controlNetEnd: 0.0,
    faceRefinerEnabled: false,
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
    bodyLatentMode: "reference_latents (Edit Models)",
    useControlNet: false,
    controlNetStrength: 0.0,
    controlNetStart: 0.0,
    controlNetEnd: 0.0,
    faceRefinerEnabled: false,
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

function applyModelPresetToGraph(presetName, ownerType = null) {
  const cfg = MODEL_PRESETS[presetName];
  const nodes = app.graph?._nodes || app.graph?.nodes;
  if (!cfg || !nodes) return;
  const isBodyGraph = ownerType === "CharacterStudioBodyBuilder" || nodes.some((n) => n.type === "CharacterStudioBodyBuilder");
  const bodyNode = nodes.find((n) => n.type === "CharacterStudioBodyBuilder");
  const useShape = bodyNode ? Boolean(findWidget(bodyNode, "use_shape_ref")?.value ?? true) : false;

  for (const n of nodes) {
    if ((n.type === "UNETLoader" || n.type === "UnetLoaderGGUF") && cfg.unet) {
      setWidgetValue(n, "unet_name", cfg.unet, { matchOptions: true });
    } else if (n.type === "CLIPLoader" || n.type === "CLIPLoaderGGUF") {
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
      const targetMode = isBodyGraph && cfg.bodyLatentMode ? cfg.bodyLatentMode : cfg.latentMode;
      if (cfg.latentChannels) setWidgetValue(n, "latent_channels", cfg.latentChannels, { matchOptions: true });
      if (targetMode) setWidgetValue(n, "latent_mode", targetMode, { matchOptions: true });
    } else if (n.type === "QwenImageDiffsynthControlnet") {
      const on = Boolean(cfg.useControlNet && useShape);
      setWidgetValue(n, "strength", on ? (cfg.controlNetStrength ?? 0.65) : 0.0);
      setWidgetValue(n, "start_percent", on ? (cfg.controlNetStart ?? 0.0) : 0.0);
      setWidgetValue(n, "end_percent", on ? (cfg.controlNetEnd ?? 0.60) : 0.0);
    } else if (n.type === "CharacterStudioFaceRefiner") {
      if (typeof cfg.faceRefinerEnabled === "boolean") {
        setWidgetValue(n, "enabled", cfg.faceRefinerEnabled);
      }
      if (cfg.steps != null) setWidgetValue(n, "steps", cfg.steps);
      if (cfg.cfg != null) setWidgetValue(n, "cfg", cfg.cfg);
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
          applyModelPresetToGraph(modelSelect.value, "CharacterStudioFaceBuilder");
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

        const faceVerBadge = createVersionBadge();
        topbar.append(nameCol, createBtn, editBtn, modelSelect, faceVerBadge);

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
          const preset = findWidget(this, "model_preset")?.value || modelSelect.value;
          syncClipTypeForGraph(preset);
          const nGen = Math.max(1, Number(findWidget(this, "num_generations")?.value || 1));
          const isMiniMax = String(preset).startsWith("MiniMax H3");
          app.queuePrompt?.(0, isMiniMax ? nGen : 1);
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
        const targetW = Math.max(this.size[0], 720);
        const targetH = Math.max(this.size[1], 620);
        this.setSize ? this.setSize([targetW, targetH]) : (this.size = [targetW, targetH]);
        return res;
      };

      const onConfigure = nodeType.prototype.onConfigure;
      nodeType.prototype.onConfigure = function () {
        const res = onConfigure?.apply(this, arguments);
        this._csSyncFromWidgets?.();
        return res;
      };
    }

    // ==================== 02. BODY BUILDER (GhostAI 3-Column Studio UI + 360° 3D Wireframe) ====================
    if (nodeData.name === "CharacterStudioBodyBuilder") {
      const BODY_CALLOUTS = {
        height: {
          label: "HEIGHT",
          side: "left",
          options: ["Auto", '5\'0" (152 cm)', '5\'2" (157 cm)', '5\'4" (163 cm)', '5\'6" (168 cm)', '5\'8" (173 cm)', '5\'10" (178 cm)', '6\'0" (183 cm)'],
          presets: { Auto: 100, '5\'0" (152 cm)': 50, '5\'2" (157 cm)': 65, '5\'4" (163 cm)': 80, '5\'6" (168 cm)': 100, '5\'8" (173 cm)': 120, '5\'10" (178 cm)': 140, '6\'0" (183 cm)': 165 },
          anchor3d: [-0.04, 0.06, 0.05],
        },
        build_preset: {
          label: "BUILD",
          side: "left",
          options: ["Fit-curvy", "Slim", "Athletic / Fit", "Curvy / Hourglass", "Soft / Average", "Plus-size / Full", "Obese / Heavy", "Muscular", "Petite", "Tall & Slender", "Custom"],
          presets: { Petite: 55, "Tall & Slender": 65, Slim: 70, "Fit-curvy": 110, "Athletic / Fit": 120, "Soft / Average": 135, "Curvy / Hourglass": 145, Muscular: 160, "Plus-size / Full": 170, "Obese / Heavy": 200, Custom: 100 },
          anchor3d: [-0.11, 0.25, 0.05],
        },
        shoulders: {
          label: "SHOULDERS",
          side: "left",
          options: ["Auto", "Narrow", "Balanced", "Broad", "Very broad", "Athletic"],
          presets: { Auto: 100, Narrow: 60, Balanced: 100, Athletic: 145, Broad: 170, "Very broad": 200 },
          anchor3d: [-0.17, 0.19, 0.01],
        },
        waist: {
          label: "WAIST",
          side: "left",
          options: ["Auto", "Very slim", "Slim", "Defined", "Average", "Soft", "Thick / Heavy"],
          presets: { Auto: 100, "Very slim": 45, Slim: 70, Defined: 85, Average: 130, Soft: 170, "Thick / Heavy": 200 },
          anchor3d: [-0.10, 0.41, 0.04],
        },
        hips: {
          label: "HIPS",
          side: "left",
          options: ["Auto", "Narrow", "Balanced", "Wide", "Curvy", "Very wide / Heavy"],
          presets: { Auto: 100, Narrow: 60, Balanced: 100, Wide: 160, Curvy: 185, "Very wide / Heavy": 200 },
          anchor3d: [-0.14, 0.52, 0.02],
        },
        thighs: {
          label: "THIGHS",
          side: "left",
          options: ["Auto", "Slender", "Toned", "Athletic", "Curvy", "Thick", "Heavy / Very thick"],
          presets: { Auto: 100, Slender: 55, Toned: 120, Athletic: 140, Curvy: 165, Thick: 185, "Heavy / Very thick": 200 },
          anchor3d: [-0.09, 0.65, 0.04],
        },
        bust: {
          label: "BUST",
          manLabel: "CHEST",
          side: "right",
          options: ["Auto", "Small", "Medium", "Full", "Very full"],
          presets: { Auto: 100, Small: 50, Medium: 115, Full: 160, "Very full": 200 },
          anchor3d: [0.08, 0.28, 0.09],
        },
        stomach: {
          label: "STOMACH",
          side: "right",
          options: ["Auto", "Flat", "Toned", "Defined abs", "Soft", "Heavy / Prominent"],
          presets: { Auto: 100, "Defined abs": 50, Flat: 65, Toned: 80, Soft: 165, "Heavy / Prominent": 200 },
          anchor3d: [0.04, 0.44, 0.08],
        },
        glutes: {
          label: "GLUTES",
          side: "right",
          options: ["Auto", "Slim", "Toned", "Sculpted", "Full"],
          presets: { Auto: 100, Slim: 55, Toned: 125, Sculpted: 160, Full: 200 },
          anchor3d: [0.08, 0.54, -0.09],
        },
        arms: {
          label: "ARMS",
          side: "right",
          options: ["Auto", "Slender", "Toned", "Athletic", "Muscular", "Soft"],
          presets: { Auto: 100, Slender: 55, Toned: 125, Soft: 155, Athletic: 165, Muscular: 200 },
          anchor3d: [0.21, 0.30, 0.0],
        },
        calves: {
          label: "CALVES",
          side: "right",
          options: ["Auto", "Slim", "Slender", "Toned", "Athletic", "Full", "Muscular"],
          presets: { Auto: 100, Slim: 50, Slender: 60, Toned: 125, Athletic: 155, Full: 185, Muscular: 200 },
          anchor3d: [0.07, 0.83, -0.03],
        },
      };

      const BODY_FRAME_PRESETS = [
        { label: "9:16", value: "9:16 Vertical (1536x2720)", w: 1536, h: 2720, ratio: [9, 16] },
        { label: "3:4", value: "3:4 Portrait (1792x2368)", w: 1792, h: 2368, ratio: [3, 4] },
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
          "shoulders",
          "waist",
          "hips",
          "thighs",
          "bust",
          "stomach",
          "glutes",
          "arms",
          "calves",
          "outfit",
          "notes",
          "body_notes",
          "face_filename",
          "body_sliders_json",
          "use_shape_ref",
          "shape_ref_filename",
        ]);

        let facePreviewUrl = null;
        let openCalloutKey = null;
        let bodySliders = {};
        const initSliders = (forceFromWidgets = false) => {
          let parsed = null;
          try {
            const raw = findWidget(this, "body_sliders_json")?.value;
            if (raw && raw.trim()) parsed = JSON.parse(raw);
          } catch (_) {
            parsed = null;
          }
          if (parsed && typeof parsed === "object" && Object.keys(parsed).length > 0 && !forceFromWidgets) {
            Object.entries(BODY_CALLOUTS).forEach(([k, cfg]) => {
              if (typeof parsed[k] === "number" && Number.isFinite(parsed[k])) {
                bodySliders[k] = parsed[k];
              } else {
                const cur = String(findWidget(this, k)?.value || "Auto");
                bodySliders[k] = cfg.presets?.[cur] ?? 100;
              }
            });
          } else {
            Object.entries(BODY_CALLOUTS).forEach(([k, cfg]) => {
              const cur = String(findWidget(this, k)?.value || "Auto");
              bodySliders[k] = cfg.presets?.[cur] ?? 100;
            });
          }
        };
        const persistSliders = () => {
          const sw = findWidget(this, "body_sliders_json");
          if (sw) sw.value = JSON.stringify(bodySliders);
        };
        initSliders();
        let yawDeg = 0;
        let pitchDeg = 6;
        let showSkin = false;
        let dragging = false;
        let lastX = 0;
        let lastY = 0;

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
        modelSelect.style.maxWidth = "148px";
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
          applyModelPresetToGraph(modelSelect.value, "CharacterStudioBodyBuilder");
        };

        const bodyVerBadge = createVersionBadge();
        topbar.append(nameCol, womanBtn, manBtn, createBtn, editBtn, modelSelect, bodyVerBadge);

        // ---- 3-COLUMN MAIN GRID ----
        const main3 = document.createElement("div");
        main3.style.cssText = "display:grid;grid-template-columns:168px 1fr 196px;gap:12px;align-items:stretch;";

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
        outfitIn.placeholder = "e.g. red silk dress, black activewear";
        outfitIn.value = findWidget(this, "outfit")?.value ?? "";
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

        // -- CENTER COL: 04 BODY + 360° 3D WIREFRAME + 11 CALLOUTS --
        const centerCol = document.createElement("div");
        centerCol.style.cssText = "display:flex;flex-direction:column;gap:8px;min-width:0;";

        const bodyHead = document.createElement("div");
        bodyHead.className = "cs-sec-head";
        bodyHead.innerHTML = `<span class="cs-sec-label">04 BODY</span><span style="font-size:8px;color:#38bdf8;letter-spacing:0.08em;margin-left:8px;">360° HUMAN MESH</span>`;
        const skinToggleBtn = document.createElement("button");
        skinToggleBtn.type = "button";
        skinToggleBtn.textContent = "SKIN: OFF";
        skinToggleBtn.style.cssText =
          "margin-right:6px;background:#0d2136;border:1px solid #1e4b73;color:#7dd3fc;font-size:8px;font-weight:700;letter-spacing:0.06em;border-radius:4px;padding:2px 8px;cursor:pointer;";
        skinToggleBtn.onclick = (e) => {
          e.stopPropagation();
          showSkin = !showSkin;
          skinToggleBtn.textContent = showSkin ? "SKIN: ON" : "SKIN: OFF";
          skinToggleBtn.style.background = showSkin ? "#e0a587" : "#0d2136";
          skinToggleBtn.style.borderColor = showSkin ? "#f5c4a8" : "#1e4b73";
          skinToggleBtn.style.color = showSkin ? "#1c120d" : "#7dd3fc";
          bodyStage.style.background = showSkin
            ? "radial-gradient(circle at 50% 42%, #242b38 0%, #141820 65%, #0c0f15 100%)"
            : "radial-gradient(circle at 50% 48%, #0e3252 0%, #091f36 62%, #061526 100%)";
          renderWireAndLines();
        };
        const resetBtn = document.createElement("button");
        resetBtn.type = "button";
        resetBtn.className = "cs-clear-all";
        resetBtn.textContent = "RESET";
        resetBtn.onclick = () => {
          const defaults = {
            height: "Auto",
            build_preset: "Fit-curvy",
            shoulders: "Auto",
            waist: "Auto",
            hips: "Wide",
            thighs: "Auto",
            bust: "Auto",
            stomach: "Auto",
            glutes: "Auto",
            arms: "Auto",
            calves: "Auto",
          };
          Object.entries(defaults).forEach(([k, v]) => {
            const w = findWidget(this, k);
            if (w) w.value = v;
            bodySliders[k] = BODY_CALLOUTS[k]?.presets?.[v] ?? 100;
          });
          persistSliders();
          yawDeg = 0;
          pitchDeg = 6;
          openCalloutKey = null;
          renderBody();
        };
        const shapeRefWrap = document.createElement("label");
        shapeRefWrap.title = "Send the 3D body silhouette as <image2> so Qwen-Image 2.1 follows exact proportions";
        shapeRefWrap.style.cssText =
          "display:inline-flex;align-items:center;gap:4px;margin-left:auto;margin-right:6px;font-size:8px;font-weight:700;letter-spacing:0.06em;color:#7dd3fc;background:#0d2136;border:1px solid #1e4b73;border-radius:4px;padding:2px 7px;cursor:pointer;user-select:none;";
        const shapeRefCb = document.createElement("input");
        shapeRefCb.type = "checkbox";
        const useShapeW = findWidget(this, "use_shape_ref");
        shapeRefCb.checked = useShapeW ? Boolean(useShapeW.value) : true;
        shapeRefCb.style.cssText = "margin:0;width:11px;height:11px;accent-color:#38bdf8;cursor:pointer;";
        shapeRefCb.onchange = (e) => {
          e.stopPropagation();
          const sw = findWidget(this, "use_shape_ref");
          if (sw) sw.value = shapeRefCb.checked;
        };
        const shapeRefTxt = document.createElement("span");
        shapeRefTxt.textContent = "SHAPE REF";
        shapeRefWrap.append(shapeRefCb, shapeRefTxt);
        shapeRefWrap.onclick = (e) => e.stopPropagation();

        bodyHead.append(shapeRefWrap, skinToggleBtn, resetBtn);

        const bodyStage = document.createElement("div");
        bodyStage.style.cssText =
          "position:relative;height:426px;border:1px solid #153654;border-radius:8px;background:radial-gradient(circle at 50% 48%, #0e3252 0%, #091f36 62%, #061526 100%);overflow:visible;display:grid;grid-template-columns:126px 1fr 126px;gap:4px;padding:8px;box-sizing:border-box;";
        bodyStage.onclick = () => {
          if (openCalloutKey) {
            openCalloutKey = null;
            renderBody();
          }
        };

        const leftCardsCol = document.createElement("div");
        leftCardsCol.style.cssText = "display:flex;flex-direction:column;justify-content:space-between;z-index:3;gap:4px;";
        const canvasWrap = document.createElement("div");
        canvasWrap.style.cssText = "position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:0;min-height:0;";
        const rightCardsCol = document.createElement("div");
        rightCardsCol.style.cssText = "display:flex;flex-direction:column;justify-content:space-around;z-index:3;gap:6px;";

        const wireCanvas = document.createElement("canvas");
        wireCanvas.style.cssText = "width:100%;height:352px;cursor:grab;display:block;touch-action:none;";

        const angleBar = document.createElement("div");
        angleBar.style.cssText = "display:flex;align-items:center;justify-content:center;gap:4px;margin-top:2px;z-index:4;";
        const angleBadge = document.createElement("span");
        angleBadge.style.cssText = "font-size:8.5px;color:#38bdf8;font-weight:700;letter-spacing:0.06em;margin-right:4px;";

        [0, 45, 90, 180, 270].forEach((deg) => {
          const ab = document.createElement("button");
          ab.type = "button";
          ab.textContent = `${deg}°`;
          ab.style.cssText = "background:#111520;border:1px solid #263044;color:#94a3b8;font-size:8px;font-weight:700;border-radius:4px;padding:2px 6px;cursor:pointer;";
          ab.onclick = (e) => {
            e.stopPropagation();
            yawDeg = deg;
            renderWireAndLines();
          };
          angleBar.appendChild(ab);
        });
        angleBar.prepend(angleBadge);
        canvasWrap.append(wireCanvas, angleBar);

        const svgNS = "http://www.w3.org/2000/svg";
        const overlaySvg = document.createElementNS(svgNS, "svg");
        overlaySvg.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2;";

        bodyStage.append(leftCardsCol, canvasWrap, rightCardsCol, overlaySvg);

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
        runBtn.onclick = async () => {
          const useShape = shapeRefCb.checked;
          const useW = findWidget(this, "use_shape_ref");
          const nameW = findWidget(this, "shape_ref_filename");
          if (useW) useW.value = useShape;

          // Sync Qwen-Image 2.1 ControlNet Union strength cleanly with SHAPE REF & active model preset
          const curPreset = findWidget(this, "model_preset")?.value || modelSelect.value;
          const pCfg = MODEL_PRESETS[curPreset];
          if (app.graph?._nodes) {
            app.graph._nodes.forEach((n) => {
              if (n.type === "QwenImageDiffsynthControlnet") {
                const on = Boolean(pCfg?.useControlNet && useShape);
                setWidgetValue(n, "strength", on ? (pCfg.controlNetStrength ?? 0.65) : 0.0);
                setWidgetValue(n, "start_percent", on ? (pCfg.controlNetStart ?? 0.0) : 0.0);
                setWidgetValue(n, "end_percent", on ? (pCfg.controlNetEnd ?? 0.60) : 0.0);
              }
            });
          }

          if (useShape && hm08View) {
            const origTxt = runBtn.textContent;
            runBtn.disabled = true;
            runBtn.textContent = "SYNCING DEPTH…";
            try {
              const isMan = (findWidget(this, "gender")?.value || "WOMAN") === "MAN";
              const getVal = (k) => String(findWidget(this, k)?.value || "Auto");
              const getSlider = (k) => (typeof bodySliders[k] === "number" ? bodySliders[k] : 100);
              const blob = await hm08View.renderShapeRefBlob(
                getVal,
                isMan,
                getSlider,
                () => requestAnimationFrame(renderWireAndLines),
                "depth"
              );
              if (blob) {
                const fd = new FormData();
                fd.append("image", blob, "cs_body_depth_ref.png");
                fd.append("overwrite", "true");
                const resp = await api.fetchApi("/upload/image", { method: "POST", body: fd });
                if (resp.ok) {
                  const data = await resp.json();
                  if (nameW && data.name) nameW.value = data.name;
                }
              }
            } catch (e) {
              console.warn("[CharacterStudio] Depth map upload failed:", e);
            } finally {
              runBtn.textContent = origTxt;
              runBtn.disabled = false;
            }
          } else if (nameW) {
            nameW.value = "";
          }
          app.queuePrompt?.(0, 1);
        };

        rightCol.append(frameSec, genSec, runBtn);
        main3.append(leftCol, centerCol, rightCol);
        root.append(topbar, main3);

        let cardRefs = {};
        let hm08View = null;

        const renderWireAndLines = () => {
          const isMan = (findWidget(this, "gender")?.value || "WOMAN") === "MAN";
          const normYaw = ((Math.round(yawDeg) % 360) + 360) % 360;
          angleBadge.textContent = `${normYaw}°`;

          const getVal = (k) => String(findWidget(this, k)?.value || "Auto");
          const getSlider = (k) => (typeof bodySliders[k] === "number" ? bodySliders[k] : 100);
          const anchors = hm08View ? hm08View.render(getVal, isMan, yawDeg, pitchDeg, showSkin, getSlider) : {};
          const stageRect = bodyStage.getBoundingClientRect();
          const canvasRect = wireCanvas.getBoundingClientRect();

          overlaySvg.innerHTML = "";
          if (stageRect.width > 0 && canvasRect.width > 0) {
            const offX = canvasRect.left - stageRect.left;
            const offY = canvasRect.top - stageRect.top;
            Object.entries(BODY_CALLOUTS).forEach(([key, cfg]) => {
              const cardEl = cardRefs[key];
              const pt = anchors[key];
              if (!cardEl || !pt) return;
              const cr = cardEl.getBoundingClientRect();
              const x1 = cfg.side === "left" ? cr.right - stageRect.left : cr.left - stageRect.left;
              const y1 = cr.top - stageRect.top + cr.height * 0.5;
              const x2 = offX + pt.x;
              const y2 = offY + pt.y;

              const wVal = String(findWidget(this, key)?.value || "Auto");
              const isSet = wVal !== "Auto";

              const line = document.createElementNS(svgNS, "line");
              line.setAttribute("x1", x1.toFixed(1));
              line.setAttribute("y1", y1.toFixed(1));
              line.setAttribute("x2", x2.toFixed(1));
              line.setAttribute("y2", y2.toFixed(1));
              line.setAttribute("stroke", isSet ? "#38bdf8" : "rgba(56, 189, 248, 0.35)");
              line.setAttribute("stroke-width", isSet ? "1.2" : "0.85");

              const dot = document.createElementNS(svgNS, "circle");
              dot.setAttribute("cx", x2.toFixed(1));
              dot.setAttribute("cy", y2.toFixed(1));
              dot.setAttribute("r", isSet ? "3.2" : "2.4");
              dot.setAttribute("fill", isSet ? "#38bdf8" : "#64748b");
              overlaySvg.append(line, dot);
            });
          }
        };

        hm08View = new HM08Viewport(wireCanvas, () => {
          requestAnimationFrame(renderWireAndLines);
        });

        wireCanvas.addEventListener("pointerdown", (e) => {
          e.stopPropagation();
          dragging = true;
          lastX = e.clientX;
          lastY = e.clientY;
          wireCanvas.style.cursor = "grabbing";
          wireCanvas.setPointerCapture?.(e.pointerId);
        });
        wireCanvas.addEventListener("pointermove", (e) => {
          if (!dragging) return;
          const dx = e.clientX - lastX;
          const dy = e.clientY - lastY;
          lastX = e.clientX;
          lastY = e.clientY;
          yawDeg += dx * 1.15;
          pitchDeg = Math.max(-22, Math.min(22, pitchDeg + dy * 0.35));
          renderWireAndLines();
        });
        const stopDrag = () => {
          dragging = false;
          wireCanvas.style.cursor = "grab";
        };
        wireCanvas.addEventListener("pointerup", stopDrag);
        wireCanvas.addEventListener("pointercancel", stopDrag);

        const renderBody = () => {
          const isMan = (findWidget(this, "gender")?.value || "WOMAN") === "MAN";
          womanBtn.classList.toggle("active", !isMan);
          manBtn.classList.toggle("active", isMan);

          const isEdit = (findWidget(this, "mode")?.value || "CREATE") === "EDIT";
          createBtn.classList.toggle("active", !isEdit);
          editBtn.classList.toggle("active", isEdit);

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

          leftCardsCol.innerHTML = "";
          rightCardsCol.innerHTML = "";
          cardRefs = {};

          Object.entries(BODY_CALLOUTS).forEach(([key, cfg]) => {
            const w = findWidget(this, key);
            const curVal = String(w?.value || "Auto");
            const sVal = Math.round(typeof bodySliders[key] === "number" ? bodySliders[key] : (cfg.presets?.[curVal] ?? 100));
            const dispLabel = isMan && cfg.manLabel ? cfg.manLabel : cfg.label;
            const isSet = curVal !== "Auto" || sVal !== 100;

            const card = document.createElement("div");
            card.style.cssText = `position:relative;background:rgba(15,17,24,0.94);border:1px solid ${
              isSet ? "#38bdf8" : "#262934"
            };border-radius:6px;padding:4px 6px 5px;cursor:pointer;box-sizing:border-box;display:flex;flex-direction:column;gap:2px;`;

            const topRow = document.createElement("div");
            topRow.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:4px;";
            const lblEl = document.createElement("span");
            lblEl.style.cssText = `font-size:7px;font-weight:700;color:${isSet ? "#38bdf8" : "#64748b"};letter-spacing:0.06em;`;
            lblEl.textContent = dispLabel;
            const numEl = document.createElement("span");
            numEl.style.cssText = `font-size:8px;font-weight:700;color:${sVal >= 200 ? "#f97316" : isSet ? "#7dd3fc" : "#64748b"};font-variant-numeric:tabular-nums;`;
            numEl.textContent = String(sVal);
            topRow.append(lblEl, numEl);

            const valEl = document.createElement("div");
            valEl.style.cssText = `font-size:9px;font-weight:700;color:${isSet ? "#f8fafc" : "#94a3b8"};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;
            valEl.textContent = curVal;

            const slider = document.createElement("input");
            slider.type = "range";
            slider.min = "0";
            slider.max = "1000";
            slider.step = "5";
            slider.value = String(sVal);
            slider.title = `${dispLabel} scale (0–1000; 100 = normal, 200 = obese/heavy)`;
            slider.style.cssText = "width:100%;height:10px;margin:1px 0 0;accent-color:#38bdf8;cursor:ew-resize;";
            slider.onclick = (e) => e.stopPropagation();
            slider.onpointerdown = (e) => e.stopPropagation();
            slider.oninput = (e) => {
              e.stopPropagation();
              const nv = Number(slider.value);
              bodySliders[key] = nv;
              numEl.textContent = String(nv);
              numEl.style.color = nv >= 200 ? "#f97316" : nv !== 100 ? "#7dd3fc" : "#64748b";
              card.style.borderColor = nv !== 100 || curVal !== "Auto" ? "#38bdf8" : "#262934";
              persistSliders();
              renderWireAndLines();
            };

            card.append(topRow, valEl, slider);

            card.onclick = (e) => {
              e.stopPropagation();
              openCalloutKey = openCalloutKey === key ? null : key;
              renderBody();
            };

            if (openCalloutKey === key) {
              const sel = document.createElement("select");
              sel.className = "cs-tag-menu";
              sel.style.cssText = "position:relative;margin-top:3px;z-index:20;width:100%;";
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
                bodySliders[key] = cfg.presets?.[sel.value] ?? 100;
                persistSliders();
                openCalloutKey = null;
                renderBody();
              };
              card.appendChild(sel);
            }

            cardRefs[key] = card;
            if (cfg.side === "left") leftCardsCol.appendChild(card);
            else rightCardsCol.appendChild(card);
          });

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

          requestAnimationFrame(renderWireAndLines);
        };

        womanBtn.onclick = () => { const w = findWidget(this, "gender"); if (w) w.value = "WOMAN"; renderBody(); };
        manBtn.onclick = () => { const w = findWidget(this, "gender"); if (w) w.value = "MAN"; renderBody(); };
        createBtn.onclick = () => {
          const w = findWidget(this, "mode");
          if (w) w.value = "CREATE";
          if (modelSelect.value === "Qwen-Image 2.1 (Local)" && app.graph?._nodes) {
            app.graph._nodes.forEach((n) => {
              if (n.type === "CharacterStudioConditioning") {
                setWidgetValue(n, "latent_mode", "qwen_image21 (Identity Lock - Ref Latent)", { matchOptions: true });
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
          nameInput.value = findWidget(this, "character_name")?.value ?? "";
          outfitIn.value = findWidget(this, "outfit")?.value ?? "";
          notesIn.value = findWidget(this, "notes")?.value ?? "";
          bodyNotesArea.value = findWidget(this, "body_notes")?.value ?? "";
          const sw = findWidget(this, "use_shape_ref");
          if (sw) shapeRefCb.checked = Boolean(sw.value);
          const curPreset = findWidget(this, "model_preset")?.value;
          if (curPreset && MODEL_PRESETS[curPreset]) modelSelect.value = curPreset;
          initSliders();
          renderBody();
          setTimeout(() => syncClipTypeForGraph(modelSelect.value), 0);
        };

        renderBody();
        this.addDOMWidget("body_studio_ui", "div", root, { serialize: false });
        this.setSize([Math.max(this.size[0], 1120), Math.max(this.size[1], 720)]);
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
        const verPill = createVersionBadge();
        const badge = document.createElement("span");
        badge.className = "cs-clear-all";
        badge.textContent = "NO TAKES YET";
        const headRight = document.createElement("div");
        headRight.style.cssText = "display:flex;align-items:center;gap:6px;";
        headRight.append(verPill, badge);
        head.append(label, headRight);

        const stage = document.createElement("div");
        stage.style.cssText =
          "position:relative;min-height:500px;max-height:560px;overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;scrollbar-color:#334155 #0a0b0f;background:#0a0b0f;border:1px solid #242733;border-radius:8px;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px;align-items:start;align-content:start;justify-items:center;padding:10px;color:#6b7280;font-size:11px;letter-spacing:0.06em;";
        stage.textContent = "RUN TO SEE YOUR RESULTS";

        const downloadFile = (url, filename) => {
          const a = document.createElement("a");
          a.href = url;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          a.remove();
        };

        const upscaleTake = async (take, targetLabel, btnEl) => {
          const origTxt = btnEl.textContent;
          btnEl.disabled = true;
          btnEl.textContent = "…";
          badge.textContent = `UPSCALING ${targetLabel}…`;
          try {
            const resp = await api.fetchApi("/character_studio/upscale", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                filename: take.filename,
                subfolder: take.subfolder || "",
                target: targetLabel,
                sharpen: 0.15,
              }),
            });
            const data = await resp.json();
            if (!resp.ok) throw new Error(data.error || `HTTP ${resp.status}`);
            const url = api.apiURL(
              `/view?filename=${encodeURIComponent(data.filename)}&subfolder=${encodeURIComponent(
                data.subfolder || ""
              )}&type=${encodeURIComponent(data.type || "output")}`
            );
            const newTake = {
              url,
              filename: data.filename,
              subfolder: data.subfolder || "",
              type: data.type || "output",
              dims: `${data.width}×${data.height}`,
            };
            takes.unshift(newTake);
            zoomedTake = newTake;
            renderStage();
          } catch (err) {
            console.error("[CharacterStudio] Upscale failed:", err);
            badge.textContent = `UPSCALE FAILED`;
            btnEl.textContent = origTxt;
            btnEl.disabled = false;
          }
        };

        const makeUpscaleBar = (take, compact = false) => {
          const bar = document.createElement("div");
          bar.style.cssText = compact
            ? "position:absolute;left:8px;bottom:8px;display:flex;gap:3px;"
            : "display:flex;gap:6px;width:100%;";
          [
            ["2K", "2K (2048px)"],
            ["4K", "4K (3840px)"],
            ["8K", "8K (7680px)"],
          ].forEach(([lbl, targetVal]) => {
            const b = document.createElement("button");
            b.type = "button";
            b.textContent = compact ? lbl : `↑ ${lbl}`;
            b.title = `Upscale ${take.filename} to ${targetVal}`;
            b.style.cssText = compact
              ? "height:24px;padding:0 6px;border-radius:4px;border:1px solid rgba(56,189,248,0.45);background:rgba(9,18,30,0.88);color:#7dd3fc;cursor:pointer;font-size:9px;font-weight:700;"
              : "flex:1;padding:7px 4px;border-radius:5px;border:1px solid rgba(56,189,248,0.45);background:#0c1e33;color:#7dd3fc;cursor:pointer;font-size:10px;font-weight:700;";
            b.onclick = (e) => {
              e.stopPropagation();
              upscaleTake(take, targetVal, b);
            };
            bar.appendChild(b);
          });
          return bar;
        };

        const renderStage = () => {
          if (!takes.length) {
            stage.style.display = "flex";
            stage.textContent = "RUN TO SEE YOUR RESULTS";
            badge.textContent = "NO TAKES YET";
            return;
          }
          badge.textContent = `${takes.length} TAKE${takes.length > 1 ? "S" : ""}${
            zoomedTake?.dims ? ` · ${zoomedTake.dims}` : ""
          }`;
          stage.innerHTML = "";

          if (zoomedTake) {
            stage.style.display = "flex";
            const wrap = document.createElement("div");
            wrap.style.cssText = "display:flex;flex-direction:column;gap:8px;width:100%;align-items:center;";
            const bigImg = document.createElement("img");
            bigImg.src = zoomedTake.url;
            bigImg.style.cssText = "width:100%;max-height:500px;object-fit:contain;border-radius:6px;cursor:zoom-out;border:1px solid #2e3240;";
            bigImg.title = "Click to return to grid";
            bigImg.onclick = () => { zoomedTake = null; renderStage(); };

            const upBar = makeUpscaleBar(zoomedTake, false);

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
            wrap.append(bigImg, upBar, zBtns);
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
            const upCompact = makeUpscaleBar(t, true);
            const dlBtn = document.createElement("button");
            dlBtn.type = "button";
            dlBtn.textContent = "↓";
            dlBtn.title = `Download ${t.filename}`;
            dlBtn.style.cssText =
              "position:absolute;right:8px;bottom:8px;width:26px;height:24px;border-radius:4px;border:1px solid rgba(255,255,255,0.25);background:rgba(9,9,11,0.85);color:#fff;cursor:pointer;font-size:13px;line-height:1;padding:0;";
            dlBtn.onclick = (e) => { e.stopPropagation(); downloadFile(t.url, t.filename); };
            card.append(img, upCompact, dlBtn);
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
          const fb = (app.graph?._nodes || app.graph?.nodes || []).find((n) => n.type === "CharacterStudioFaceBuilder");
          const preset = findWidget(fb, "model_preset")?.value || "";
          const nGen = Math.max(1, Number(findWidget(fb, "num_generations")?.value || 1));
          app.queuePrompt?.(0, String(preset).startsWith("MiniMax H3") ? nGen : 1);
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
            takes.unshift({
              url,
              filename: info.filename,
              subfolder: info.subfolder || "",
              type: info.type || "output",
            });
          });
          zoomedTake = null;
          renderStage();
        };

        this.addDOMWidget("results_panel", "div", root, { serialize: false });
        const gw = Math.max(this.size[0], 680);
        const gh = Math.max(this.size[1], 740);
        this.setSize ? this.setSize([gw, gh]) : (this.size = [gw, gh]);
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
