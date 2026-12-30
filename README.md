<p align="center">
  <img src="assets/banner.jpg" alt="ComfyUI Character Studio Banner" width="100%" />
</p>

<h1 align="center">ComfyUI Character Studio</h1>

<p align="center">
  <strong>Design consistent, ultra-realistic AI characters from scratch—directly inside ComfyUI.</strong><br />
  Multi-reference Face Builder • Clickable Body Silhouette • Turnaround & Expression Sheets • Built-in Gallery
</p>

<p align="center">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-6366f1?style=flat-square" />
  <img alt="Dependencies" src="https://img.shields.io/badge/dependencies-zero%20pip%20deps-34d399?style=flat-square" />
  <img alt="ComfyUI" src="https://img.shields.io/badge/ComfyUI-Custom%20Nodes-a5b4fc?style=flat-square" />
  <img alt="Targets" src="https://img.shields.io/badge/targets-Local%20%7C%20Runpod-fbbf24?style=flat-square" />
</p>

---

Stop writing 200-word walls of text just to keep a hairstyle or jawline consistent. **ComfyUI Character Studio** is a lightweight, open-source custom node suite built for **local GPUs and Runpod** that brings structured, visual character creation to ComfyUI—with **zero extra pip dependencies** and **no model downloads required**.

Mix up to **6 reference photos** by tagging exactly what to pull from each, dial in body proportions on a **clickable silhouette panel**, generate **multi-angle turnaround and expression sheets**, and save everything with matching JSON metadata in one **Gallery** strip.

---

## Node Suite Overview

> *UI preview rendered directly from the actual node inputs, outputs, and interactive DOM/SVG widgets in [`web/js/character_studio.js`](web/js/character_studio.js). (Swap `assets/nodes_preview.svg` with a live ComfyUI capture anytime.)*

<p align="center">
  <img src="assets/nodes_preview.svg" alt="ComfyUI Character Studio Node Layout Preview" width="100%" />
</p>

---

## What's Inside

| Node | Purpose | Interactive Widget |
| :--- | :--- | :--- |
| **Face Builder** (`CharacterStudioFaceBuilder`) | Combines up to 6 reference images with per-image attribute tags, aspect ratio, similarity %, extra details, and targeted facial edits. | **6-slot tag grid** — click any `REF` button to cycle tags (`Face`, `Hairstyle`, `Hair color`, `Eye color`, `Skin tone`, `Nose & lips`, `Expression`, `Makeup`, `Custom`). |
| **Body Builder** (`CharacterStudioBodyBuilder`) | Defines height, build preset, and per-region proportions, merging seamlessly with `face_config_json`. | **Clickable SVG silhouette** — click `shoulders`, `bust`, `waist`, `hips`, `glutes`, or `legs` on the body or legend to cycle values. |
| **Character Sheet** (`CharacterStudioSheetBuilder`) | Generates structured prompts and recommended dimensions for turnaround and expression grids. | Supports 8-angle turnaround, 4-angle turnaround, 3×3 expression sheet, 6×3 expression master, and 2×2 outfit grid. |
| **Reference Tensor Router** (`CharacterStudioRefRouter`) | Resizes, crops/pads, and batches up to 6 reference `IMAGE` tensors into one normalized `(N, H, W, 3)` tensor with slot-to-tag index JSON. | Ready to plug into `FLUX.1 Kontext`, `Qwen-Image-Edit`, `IP-Adapter`, or `PuLID`. |
| **Conditioning & Latent** (`CharacterStudioConditioning`) | All-in-one helper that encodes positive + negative `CONDITIONING` with your `CLIP` and outputs either an empty `LATENT` or a VAE-encoded reference `LATENT`. | Replaces manual `CLIPTextEncode` × 2 + `EmptyLatentImage` wiring. |
| **Gallery** (`CharacterStudioGallery`) | Saves PNG outputs alongside matching `.json` metadata in `output/<folder_name>/`. | **Thumbnail history strip** inside the node with one-click download links. |

---

## Installation (Local & Runpod)

```bash
cd ComfyUI/custom_nodes
git clone https://github.com/babureddy-h/comfyui-character-studio.git
```

Restart ComfyUI. All four nodes will appear under **Add Node → Character Studio**.

- **No extra pip packages** — uses only Python's standard library plus ComfyUI's built-in `numpy` / `Pillow`.
- **Works on local GPUs and Runpod pods** without extra environment setup.

---

## How to Use

### Step 1 — Face Builder (Lock the Face)
1. Add **Character Studio — Face Builder** and connect up to **6 reference images** (`ref_image_1` – `ref_image_6`).
2. Click each **REF** badge on the node to assign what to pull from that photo (e.g., `REF 1 → Face`, `REF 2 → Hairstyle`, `REF 3 → Skin tone`, `REF 4 → Eye color`).
   - Need a custom trait (e.g., *"earrings"* or *"eyebrow shape"*)? Set the tag to `Custom` and enter `{"2": "eyebrow shape"}` in `ref_custom_tags_json`.
3. Pick your `aspect_ratio`, set `similarity` (`85%` is a good starting point), and add optional `extra_details` or `targeted_edit`.
4. Wire `routing_prompt`, `negative_prompt`, `width`, `height`, and `primary_face_ref` into your multi-reference backend (see below).
5. Save the winning portrait with **Gallery** and connect `face_config_json` to Step 2.

### Step 2 — Body Builder (Dial In Proportions)
1. Add **Character Studio — Body Builder** and wire `face_config_json` + your locked `face_image`.
2. Choose a `build_preset` (e.g., `Fit Curvy`, `Athletic / Fit`, `Slim`, `Curvy / Hourglass`) and `height`.
3. Click regions directly on the **SVG silhouette** (or the legend buttons) to fine-tune `shoulders`, `bust`, `waist`, `hips`, `glutes`, and `legs`.
4. Wire `combined_prompt` into your generator to produce a full-body anchor shot matching the locked face.

### Step 3 — Character Sheet (Turnarounds & Expressions)
1. Add **Character Studio — Character Sheet** and wire `face_config_json` and `body_config_json`.
2. Select a `sheet_type`:
   - `8-Angle Turnaround (0° to 315°)` — `2048×1024`
   - `4-Angle Turnaround (Front / Left / Back / Right)` — `1536×1024`
   - `3x3 Expression Sheet (9 Expressions)` — `1536×1536`
   - `6x3 Expression Master (18 Expressions)` — `2048×1024`
   - `Outfit 2x2 Grid` — `1536×1536`
3. Use `sheet_prompt`, `recommended_width`, and `recommended_height` with your character anchor or LoRA.

### Step 4 — Gallery (Track & Export)
- Connect any `IMAGE` output to **Character Studio — Gallery**.
- Optionally wire `face_config_json`, `body_config_json`, or `sheet_meta_json` into `metadata_json` to save exact generation parameters next to every PNG.
- Click any thumbnail in the strip to download it immediately.

---

## Recommended Open-Source Backends (Local / Runpod)

Character Studio handles the **UI, multi-reference routing, body proportion controls, sheet orchestration, and gallery**. Connect its outputs to whichever open-source backend fits your VRAM and style:

- **Multi-reference editing (best for exact hairstyle & feature transfer):**
  - `FLUX.1 Kontext` (dev)
  - `Qwen-Image-Edit`
- **Identity locking / face consistency:**
  - `PuLID-Flux`
  - `IP-Adapter FaceID Plus`
  - **Custom Character LoRA** (best for long-term consistency across outfits, scenes, and video)

---

## Starter Workflow

Drag and drop [`workflows/character_studio_pipeline.json`](workflows/character_studio_pipeline.json) directly into ComfyUI to load all four nodes pre-wired together. Connect the prompt and image outputs to your preferred backend (`FLUX.1 Kontext`, `Qwen-Image-Edit`, `PuLID-Flux`, or a custom LoRA sampler), and connect your sampler's `IMAGE` output to **Gallery**.

## Roadmap

- [x] Starter drag-and-drop workflow JSON (`workflows/character_studio_pipeline.json`)
- [ ] Backend-specific workflow JSON templates (`FLUX.1 Kontext`, `Qwen-Image-Edit`, `PuLID-Flux`)
- [ ] Live ComfyUI screenshot & sample character sheet showcase
- [ ] Image thumbnail previews directly inside the Face Builder reference slots
- [ ] Exportable character preset profiles (`.json`)

---

## Contributing

Issues, feature requests, and pull requests are welcome! Open an issue at [github.com/babureddy-h/comfyui-character-studio/issues](https://github.com/babureddy-h/comfyui-character-studio/issues).

## License

Licensed under the [MIT License](LICENSE).
