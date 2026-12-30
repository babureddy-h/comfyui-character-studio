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
1. Enter your character's name at the top (saved as `<name>_1.png`, etc.) and choose **`✦ CREATE`** or **`EDIT`**.
2. Drop or upload up to **6 reference photos** directly inside cards **`01`–`06`** (no separate `LoadImage` nodes needed).
3. Click **`+ ADD TAG`** on any filled card to attach **one or multiple facial attributes** (`Hairstyle`, `Hair color`, `Eye shape`, `Lip size`, `Skin texture`, `Custom...`, etc.). Cards with no tags blend in naturally for everything other tags don't cover.
4. Add prompt additions or exclusions in **`02 NOTES`** (e.g., *matte skin, soft freckles, no shine*).
5. Pick your ratio in **`03 FRAME`** (`1:1`, `4:5`, `3:4`, `2:3`), dial **`04 SIMILARITY`** (`NEW PERSON` ↔ `NEAR TWIN`), pick **`05 GENERATIONS`** (`1–4`), and click **`▶ RUN`**.

### Step 2 — `01 RESULTS` (Gallery)
- All generated takes appear inside **`01 RESULTS`**.
- Click any tile to zoom full-pane (`← ALL TAKES` to return), click **`↓`** to save one image, **`DOWNLOAD ALL`** to export the batch, or **`REGENERATE`** for another pass.

### Step 3 — Body Builder & Character Sheet
- Wire `face_config_json` and `primary_face_ref` into **Body Builder**, switch between **Front View** and **Side Profile**, and click regions on the animated mannequin to lock body proportions.
- Pipe `face_config_json` + `body_config_json` into **Character Sheet** for 8-angle turnarounds and 3×3 / 6×3 expression sheets.

---

## Recommended Open-Source Backends (Local / Runpod)

Character Studio handles the **UI, standalone multi-reference uploads, multi-tag routing, tensor batching, body mannequin, sheet orchestration, and gallery**. Connect `ref_batch` and `routing_prompt` to whichever open-source backend fits your VRAM:

- **Multi-reference visual editing (for pixel-level hairstyle & feature transfer):**
  - `FLUX.1 Kontext` (dev)
  - `Qwen-Image-Edit`
- **Identity locking / face consistency:**
  - `PuLID-Flux`
  - `IP-Adapter FaceID Plus`
  - **Custom Character LoRA** (best for long-term consistency across outfits, scenes, and video)

---

## Starter Workflows

- [`workflows/character_studio_pipeline.json`](workflows/character_studio_pipeline.json) — Full standalone pipeline (Face Builder, Reference Tensor Router, Conditioning & Latent, Body Builder, Character Sheet, and `01 RESULTS` Gallery).
- [`workflows/face_builder_only.json`](workflows/face_builder_only.json) — Focused **Face Builder + `01 RESULTS` Gallery** workflow (wired straight through `Conditioning & Latent` → `KSampler` → `VAEDecode` → Gallery, without Body Builder or Character Sheet).

---

## Contributing

Issues, feature requests, and PRs are welcome at [github.com/babureddy-h/comfyui-character-studio/issues](https://github.com/babureddy-h/comfyui-character-studio/issues).

## License

Licensed under the [MIT License](LICENSE).
