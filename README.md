# ComfyUI Character Studio

An open-source ComfyUI custom node suite for building ultra-realistic AI characters from scratch—designed for **local GPUs and Runpod** with zero extra pip dependencies.

## Nodes Included

1. **Character Studio — Face Builder** (`CharacterStudioFaceBuilder`)
   - Up to **6 reference image inputs** (`ref_image_1` – `ref_image_6`).
   - Interactive **per-image attribute tag selector** (`Face`, `Hairstyle`, `Hair color`, `Eye color`, `Skin tone`, `Nose & lips`, `Expression`, `Makeup`, `Custom`).
   - Outputs structured `routing_prompt`, `negative_prompt`, target `width`/`height`, `similarity_weight`, `primary_face_ref`, and `face_config_json`.

2. **Character Studio — Body Builder** (`CharacterStudioBodyBuilder`)
   - Interactive **clickable SVG silhouette widget** for setting proportions region by region (`shoulders`, `bust`, `waist`, `hips`, `glutes`, `legs`).
   - Height & build presets (`Fit Curvy`, `Athletic / Fit`, `Slim`, `Curvy / Hourglass`, etc.).
   - Combines with `face_config_json` to output `body_prompt`, `combined_prompt`, and `body_config_json`.

3. **Character Studio — Character Sheet** (`CharacterStudioSheetBuilder`)
   - Generates structured prompts and recommended dimensions for:
     - 8-Angle Turnaround (0° to 315°)
     - 4-Angle Turnaround
     - 3x3 Expression Sheet (9 expressions)
     - 6x3 Expression Master (18 expressions)
     - Outfit 2x2 Grid

4. **Character Studio — Gallery** (`CharacterStudioGallery`)
   - Saves generated images with matching JSON metadata to `output/<folder_name>/`.
   - Displays a clickable thumbnail history strip inside the node for one-click download.

## Installation (Local or Runpod)

```bash
cd ComfyUI/custom_nodes
git clone https://github.com/<your-username>/comfyui-character-studio.git
```

Restart ComfyUI. All four nodes will appear under the **Character Studio** category.

## Recommended Open-Source Backends (Local / Runpod)

These nodes handle the **UI, multi-reference routing, body proportion controls, sheet orchestration, and gallery**. Connect the outputs to your preferred open-source ComfyUI model backend:

- **Multi-reference editing (best for exact hairstyle / feature transfer):**
  - `FLUX.1 Kontext` (dev)
  - `Qwen-Image-Edit`
- **Identity locking / face consistency:**
  - `PuLID-Flux`
  - `IP-Adapter FaceID Plus`
  - Custom character LoRA (recommended for production consistency across angles and outfits)

## 4-Step Pipeline

1. **Face Builder** → connect up to 6 reference images + assign tags → feed `routing_prompt` and references into your multi-reference model → save via **Gallery**.
2. **Body Builder** → pass `face_config_json` + locked face image → click silhouette regions to set proportions → generate full-body anchor.
3. **Character Sheet** → pass `face_config_json` + `body_config_json` → generate 8-angle turnaround and expression grids.
4. **Content Generation** → reuse the locked character LoRA or reference anchor with scene/outfit prompts.

## License

MIT
