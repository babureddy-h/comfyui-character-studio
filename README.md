<p align="center">
  <img src="assets/banner.jpg" alt="ComfyUI Character Studio Banner" width="100%" />
</p>

<h1 align="center">ComfyUI Character Studio Suite</h1>

<p align="center">
  <strong>Design consistent, ultra-realistic AI characters from scratch—directly inside ComfyUI.</strong><br />
  Standalone Two-Column Face Builder • Comprehensive Multi-Tag Picker • Animated Body Mannequin • Reference Tensor Router • Results Gallery
</p>

<p align="center">
  <a href="https://registry.comfy.org/nodes/comfyui-character-studio-suite">
    <img alt="Comfy Registry" src="https://img.shields.io/badge/Comfy%20Registry-v0.3.5-6366f1?style=flat-square" />
  </a>
  <img alt="License" src="https://img.shields.io/badge/license-MIT-34d399?style=flat-square" />
  <img alt="Dependencies" src="https://img.shields.io/badge/dependencies-zero%20pip%20deps-a5b4fc?style=flat-square" />
  <img alt="Targets" src="https://img.shields.io/badge/targets-Local%20%7C%20Runpod-fbbf24?style=flat-square" />
</p>

---

Stop juggling 6 separate `LoadImage` nodes and 200-word prompt walls just to keep a character's hairstyle, skin texture, or body proportions consistent. **ComfyUI Character Studio Suite** (`comfyui-character-studio-suite`) is a lightweight, open-source custom node pack built for **local GPUs and Runpod** with **zero extra pip dependencies**.

Upload up to **6 reference photos directly inside the Face Builder cards**, attach **multiple facial attribute tags** per photo, preview body changes on an **animated Front/Side mannequin**, generate **multi-angle turnaround and expression sheets**, and inspect every take in the **Results Gallery** with click-to-zoom and one-click downloads.

---

## Node Suite Overview (`v0.3.5`)

<p align="center">
  <img src="assets/nodes_preview.svg" alt="ComfyUI Character Studio Suite v0.3.5 Node Overview" width="100%" />
</p>

---

## What's Inside

| Node | Purpose | Studio UI & Features |
| :--- | :--- | :--- |
| **Face Builder** (`CharacterStudioFaceBuilder`) | Standalone multi-reference portrait builder with `CREATE` / `EDIT` modes, notes, frame presets, similarity weight, and batch generation count. | **Two-column studio panel:** 6 drag-and-drop/upload cards (`01`–`06`), `REPLACE` + `+ ADD TAG` buttons, **multi-tag removable chips** (`Face`, `Face shape`, `Eyes`, `Eye color`, `Eye shape`, `Eyebrows`, `Nose`, `Lips`, `Lip size`, `Cheekbones`, `Jawline`, `Hairstyle`, `Hair color`, `Hair texture`, `Skin tone`, `Skin texture`, `Freckles & moles`, `Expression`, `Makeup`, `Custom`), `02 NOTES`, `03 FRAME` (`1:1`, `4:5`, `3:4`, `2:3` live dotted preview), `04 SIMILARITY`, `05 GENERATIONS` (`1–4`), and `▶ RUN`. |
| **01 Results / Gallery** (`CharacterStudioGallery`) | Saves PNG outputs with embedded ComfyUI workflow + JSON metadata (`PngInfo`) using sequential naming. | **`01 RESULTS` panel:** `NO TAKES YET` → grid of takes, **click-to-zoom full pane** (`← ALL TAKES`), per-image `↓` download, `REGENERATE`, and `DOWNLOAD ALL`. |
| **Body Builder** (`CharacterStudioBodyBuilder`) | Sets height, build preset, and per-region proportions, merging seamlessly with `face_config_json`. | **Animated SVG mannequin** with `Front View` / `Side Profile` tabs and clickable regions (`shoulders`, `bust`, `waist`, `hips`, `glutes`, `legs`) synced two-way with dropdowns (purely visual—zero GPU renders until you click Run). |
| **Reference Tensor Router** (`CharacterStudioRefRouter`) | Resizes, crops/pads/stretches, and batches up to 6 reference `IMAGE` tensors into one normalized `(N, H, W, 3)` tensor with `ref_index_json`. | Ready to plug into `FLUX.1 Kontext`, `Qwen-Image-Edit`, `IP-Adapter`, or `PuLID`. |
| **Conditioning & Latent** (`CharacterStudioConditioning`) | All-in-one helper that encodes positive + negative `CONDITIONING` with your `CLIP` and outputs an empty or VAE-encoded reference `LATENT`. | Replaces manual `CLIPTextEncode` × 2 + `EmptyLatentImage` wiring. |
| **Character Sheet** (`CharacterStudioSheetBuilder`) | Generates structured prompts and recommended dimensions for turnaround and expression grids. | 8-angle turnaround, 4-angle turnaround, 3×3 expression sheet, 6×3 expression master, and 2×2 outfit grid. |

---

## Installation

### Option 1 — ComfyUI Registry / Manager (Recommended)
1. Open **ComfyUI Manager** → **Custom Nodes Manager**.
2. Search for **`comfyui-character-studio-suite`** ([Registry Page](https://registry.comfy.org/nodes/comfyui-character-studio-suite)).
3. Click **Install** and restart ComfyUI.

### Option 2 — Git Clone (Local or Runpod)
```bash
cd ComfyUI/custom_nodes
git clone https://github.com/babureddy-h/comfyui-character-studio.git
```
Restart ComfyUI. All six nodes appear under **Add Node → Character Studio**.

---

## How to Use

### Step 1 — Face Builder (`01 REFERENCES` → `05 GENERATIONS`)
1. Enter your character's name at the top (saved as `<name>_1.png`, etc.), choose **`✦ CREATE`** or **`EDIT`**, and select your model preset in the top bar (e.g. **`Qwen-Image 2.1 (Local)`**).
2. Drop or upload up to **6 reference photos** directly inside cards **`01`–`06`** (no separate `LoadImage` nodes needed).
3. Click **`+ ADD TAG`** on any filled card to toggle **one or multiple facial attributes** in one shot (`Hairstyle`, `Hair color`, `Eye shape`, `Lip size`, `Skin texture`, `Custom...`, etc.), then click **`DONE`**. Cards with no tags blend in naturally for everything other tags don't cover.
4. Add prompt additions or exclusions in **`02 NOTES`** (e.g., *young Indian woman, matte skin, soft freckles, no shine*).
5. Pick your ratio in **`03 FRAME`** (`1:1`, `4:5`, `3:4`, `2:3`), dial **`04 SIMILARITY`** (`NEW PERSON` ↔ `NEAR TWIN`), pick **`05 GENERATIONS`** (`1–4`), and click **`▶ RUN`**.

### Step 2 — `01 RESULTS` (Gallery)
- All generated takes appear inside **`01 RESULTS`**.
- Click any tile to zoom full-pane (`← ALL TAKES` to return), click **`↓`** to save one image, **`DOWNLOAD ALL`** to export the batch, or **`REGENERATE`** for another pass.

### Step 3 — Body Builder & Character Sheet
- Wire `face_config_json` and `primary_face_ref` into **Body Builder**, switch between **Front View** and **Side Profile**, and click regions on the animated mannequin to lock body proportions.
- Pipe `face_config_json` + `body_config_json` into **Character Sheet** for 8-angle turnarounds and 3×3 / 6×3 expression sheets.

---

## Models & Recommended Settings

### Default Local Stack — `Qwen-Image 2.1 (Local)` (Fits in 36 GB Mac / 16 GB+ VRAM)
- **Diffusion Model (`models/diffusion_models/`):** `qwen-image-2.1-turbo-Q8_0.gguf` (`7.1 GB`, via `UnetLoaderGGUF` + [ComfyUI-GGUF](https://github.com/city96/ComfyUI-GGUF)) or native `qwen_image_2.1_turbo_int8_convrot.safetensors` (`6.8 GB`)
- **Vision / Text Encoder (`models/text_encoders/`):** `qwen3vl_8b_int8_convrot.safetensors` (`8.7 GB`, `CLIPLoader` `type: qwen_image`)
- **VAE (`models/vae/`):** `qwen_image_2.1_vae_bf16.safetensors` (`644 MB`)

### Recommended Parameters

| Setting | `✦ CREATE` (Blend New Face) | `EDIT` (Targeted Feature Swap) |
| :--- | :--- | :--- |
| **Model Preset** | `Qwen-Image 2.1 (Local)` | `Qwen-Image 2.1 (Local)` |
| **Conditioning `latent_mode`** | `qwen_image21 (Vision Blend - New Face)` | `qwen_image21 (Edit / Pixel-Locked)` |
| **Conditioning `latent_channels`** | `64 (Qwen-Image 2.1)` | `64 (Qwen-Image 2.1)` |
| **04 SIMILARITY** | `70%–85%` | `85%–95%` |
| **KSampler (`Turbo Q8_0`)** | `8–12` steps, `CFG 1.0–1.8`, `euler`, `simple` | `8–12` steps, `CFG 1.0–1.8`, `euler`, `simple` |
| **KSampler (`Base Qwen 2.1`)** | `20–25` steps, `CFG 3.5–4.0`, `euler`, `simple` | `20–25` steps, `CFG 3.5–4.0`, `euler`, `simple` |

*Other built-in presets in the Face Builder top bar:* `Z-Image Turbo (Local)`, `Krea 2 Raw (Local)`, `MiniMax H3` (`<Picture 1>` tokens), `FLUX.1 Kontext`, and `Qwen-Image-Edit`. Switching the dropdown auto-updates your workflow's loaders, sampler settings, and conditioning mode.

---

## Fine-Tuning & Optimization Tips

1. **Keep tags focused (1–2 per card):** Putting 6–9 tags on one photo dilutes vision attention. Assign **1–2 crisp, non-overlapping traits per photo** (e.g., `01` → `Face`, `Skin tone`; `02` → `Eye color`, `Eye shape`; `03` → `Lips`, `Lip size`; `04` → `Hairstyle`).
2. **Reinforce critical traits in `02 NOTES`:** Vision tokens + explicit text lock color and proportions much tighter (e.g., *"warm hazel almond-shaped eyes, full plush lips, natural skin pores"*).
3. **Use clean, neutral-daylight references:** Warm indoor lighting or tinted filters on a reference photo will shift the eye color or skin tone the vision encoder reads.
4. **Two-pass `✦ CREATE` → `EDIT` for surgical precision:**
   - **Pass 1 (`✦ CREATE`):** Generate until face shape, skin texture, and overall look are 85–90% right.
   - **Pass 2 (`EDIT`):** Click **`EDIT`**, put your Pass 1 output in **`01`**, put the exact eye or lip reference in **`02`**, and describe the swap in **`02 NOTES`** (e.g., *"change only the eyes to match the exact eye color and shape from `<image2>`, keep everything else identical"*).
5. **Dial CFG / Steps for stricter adherence:** On Turbo `Q8_0`, bumping `KSampler` from `8` steps / `CFG 1.0` to **`10–12` steps / `CFG 1.5–1.8`** sharpens prompt & negative-prompt adherence. For maximum multi-reference strictness, use the non-turbo base `qwen_image_2.1_int8_convrot` at **`20–25` steps, `CFG 3.5–4.0`**.

---

## Starter Workflows

- [`workflows/character_studio_pipeline.json`](workflows/character_studio_pipeline.json) — Full standalone pipeline (Face Builder, Reference Tensor Router, Conditioning & Latent, Body Builder, Character Sheet, and `01 RESULTS` Gallery).
- [`workflows/face_builder_only.json`](workflows/face_builder_only.json) — Focused **Face Builder + `01 RESULTS` Gallery** workflow (wired straight through `Conditioning & Latent` → `KSampler` → `VAEDecode` → Gallery, without Body Builder or Character Sheet).
- [`workflows/body_builder_only.json`](workflows/body_builder_only.json) — Focused **Body Builder (`04 BODY` silhouette) + `01 RESULTS` Gallery** workflow (wired straight through `Qwen-Image 2.1` → `KSampler` → `VAEDecode` → Gallery).

---

## Contributing

Issues, feature requests, and PRs are welcome at [github.com/babureddy-h/comfyui-character-studio/issues](https://github.com/babureddy-h/comfyui-character-studio/issues).

## License

Licensed under the [MIT License](LICENSE).
