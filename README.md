<p align="center">
  <img src="assets/banner.jpg" alt="ComfyUI Character Studio Banner" width="100%" />
</p>

<h1 align="center">ComfyUI Character Studio Suite</h1>

<p align="center">
  <strong>Design consistent, ultra-realistic AI characters from scratch—directly inside ComfyUI.</strong><br />
  Standalone Face Builder • 3D MakeHuman HM08 Body Builder • Qwen-Image 2.1 + ControlNet • MiniMax-H3-Image GGUF • 2-Pass Face Refiner • 2K/4K/8K Gallery Upscaling
</p>

<p align="center">
  <a href="https://registry.comfy.org/nodes/comfyui-character-studio-suite">
    <img alt="Comfy Registry" src="https://img.shields.io/badge/Comfy%20Registry-v0.6.4-6366f1?style=flat-square" />
  </a>
  <img alt="License" src="https://img.shields.io/badge/license-MIT-34d399?style=flat-square" />
  <img alt="Dependencies" src="https://img.shields.io/badge/dependencies-zero%20pip%20deps-a5b4fc?style=flat-square" />
  <img alt="Targets" src="https://img.shields.io/badge/targets-Local%20%7C%20Runpod-fbbf24?style=flat-square" />
</p>

---

Stop juggling 6 separate `LoadImage` nodes and 200-word prompt walls just to keep a character's face, hairstyle, skin tone, or body proportions consistent. **ComfyUI Character Studio Suite** (`comfyui-character-studio-suite`) is an open-source custom node pack built for **local GPUs (including 36 GB Apple Silicon Macs) and Runpod** with **zero extra pip dependencies** and **100% offline 3D assets**.

Upload up to **6 reference photos directly inside the Face Builder**, sculpt exact body proportions on a **360°-rotatable MakeHuman HM08 3D human mesh** with `0–1000` sliders and **`SKIN / WIRE`** modes, run either **Qwen-Image 2.1 (with ControlNet Depth + 2-pass close-up Face Refiner)** or **MiniMax-H3-Image GGUF (`Q5_K_M` / `Q2_K`)**, upscale approved takes to **`2K / 4K / 8K`** in one click right inside the **Results Gallery**, and verify you're always running matching code/workflows via **live version badges**.

---

## Node Suite Overview

<p align="center">
  <img src="assets/nodes_preview.svg" alt="ComfyUI Character Studio Suite Node Overview" width="100%" />
</p>

---

## What's Inside (8 Nodes)

| Node | Purpose | Studio UI & Features |
| :--- | :--- | :--- |
| **Face Builder** (`CharacterStudioFaceBuilder`) | Standalone multi-reference portrait builder with `CREATE` / `EDIT` modes, notes, frame presets, similarity weight, and batch generation count. | **Two-column studio panel:** 6 drag-and-drop/upload cards (`01`–`06`), `REPLACE` + `+ ADD TAG` buttons, **multi-tag removable chips** (`Face`, `Face shape`, `Eyes`, `Eye color`, `Eye shape`, `Eyebrows`, `Nose`, `Lips`, `Lip size`, `Cheekbones`, `Jawline`, `Hairstyle`, `Hair color`, `Hair texture`, `Skin tone`, `Skin texture`, `Freckles & moles`, `Expression`, `Makeup`, `Custom`), `02 NOTES`, `03 FRAME` (`1:1`, `4:5`, `3:4`, `2:3`), `04 SIMILARITY`, `05 GENERATIONS` (`1–4`), **model auto-switch dropdown**, live **version badge**, and `▶ RUN`. |
| **Body Builder** (`CharacterStudioBodyBuilder`) | 3-column full-body studio builder (`4.2 MP` `9:16` `1536×2720` & `3:4` `1792×2368`) that pairs your reference face with exact sculpted 3D body proportions and outfits. | **Real CC0 MakeHuman HM08 3D human mesh** (`web/js/hm08_body.bin`, `WOMAN`/`MAN` bases, `360°` rotation, **`SKIN / WIRE`** toggle, **`SHAPE REF`** toggle), **11 anatomical callouts with `0–1000` fine-tuning sliders** (`100` = normal, `200` = obese/heavy, up to `1000` extreme with smooth bounded morphs and lifted anatomical bust geometry), `01 CHARACTER` upload, `02 OUTFIT` (placed first in prompt so tops aren't dropped), `03 NOTES`, `05 FRAME`, `06 GENERATIONS`, model auto-switch dropdown, live **version badge**, and `depth_map` output (neck-to-toes Z-depth guide). |
| **01 Results / Gallery** (`CharacterStudioGallery`) | Saves PNG outputs with embedded ComfyUI workflow + JSON metadata (`PngInfo`) using sequential naming. | **Scrollable `01 RESULTS` panel** with click-to-zoom full pane (`← ALL TAKES`), per-image `↓` download, **`2K / 4K / 8K` 1-click post-generation upscale buttons** (`POST /character_studio/upscale`), live **version badge**, `REGENERATE`, and `DOWNLOAD ALL`. |
| **Face Refiner (Pass 2)** (`CharacterStudioFaceRefiner`) | Optional 2nd-pass close-up head/face/hair refiner for full-body renders (`~10–35s` extra). | Crops the head/neck/shoulders region at `768×768`, runs directly against the reference face with ControlNet off, handles **both** 4D (`Qwen-Image 2.1`) and 5D (`MiniMax H3`) VAEs, and composites back with a wide feathered blend. **ON by default for Qwen-Image 2.1; OFF by default for MiniMax H3** (where single-pass lighting already matches seamlessly). |
| **Upscaler (2K / 4K / 8K)** (`CharacterStudioUpscaler`) | Standalone upscaler node for `Original`, `2K`, `4K`, `8K`, `2x`, and `4x` output. | Supports optional tiled `UPSCALE_MODEL` with sharp Lanczos + subtle unsharp-mask fallback. Removed from the default `▶ RUN` path so you generate fast first and upscale only winning takes from the Gallery. |
| **Conditioning & Latent** (`CharacterStudioConditioning`) | All-in-one encoder outputting positive/negative `CONDITIONING` and empty or reference `LATENT`. | Supports **`64 (Qwen-Image 2.1)`** (`Vision Blend`, `Identity Lock - Ref Latent`, `Edit / Pixel-Locked`), **`24 (MiniMax H3 Image)`** (`minimax_h3 (Image / Multi-Ref)` with 5D `[B, 24, 1, H//16, W//16]` latent + `minimax_refs`), **`16 (SD3 / Flux / Z-Image)`**, and **`4 (SD1.5 / SDXL)`**. |
| **Reference Tensor Router** (`CharacterStudioRefRouter`) | Resizes, crops/pads/stretches, and batches up to 6 reference `IMAGE` tensors into one normalized `(N, H, W, 3)` tensor with `ref_index_json`. | Ready to plug into `FLUX.1 Kontext`, `Qwen-Image-Edit`, `IP-Adapter`, or `PuLID`. |
| **Character Sheet** (`CharacterStudioSheetBuilder`) | Generates structured prompts and recommended dimensions for turnaround and expression grids. | 8-angle turnaround, 4-angle turnaround, 3×3 expression sheet, 6×3 expression master, and 2×2 outfit grid. |

---

## Live Version Badges (Prevent Stale Tabs & Servers)

Every node title in `NODE_DISPLAY_NAME_MAPPINGS` displays `(v0.6.4)` straight from `pyproject.toml`, and **Face Builder**, **Body Builder**, and **Gallery** show a live status pill powered by `GET /character_studio/version`:
- **Green `v0.6.4`:** UI JS, live Python server, and loaded workflow JSON all match.
- **Amber `UI v… ≠ SRV v…`:** Restart ComfyUI to load updated Python nodes.
- **Amber `WF v… ≠ v…`:** Re-open the workflow JSON from your Workflows menu.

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
Restart ComfyUI. All 8 nodes appear under **Add Node → Character Studio**.

---

## Models & Automatic Parameter Switching

Switching the **`model_preset`** dropdown in either **Face Builder** or **Body Builder** automatically updates `unet_name`, `clip_name`, `clip.type`, `vae_name`, `KSampler` (`steps`, `cfg`, `sampler_name`, `scheduler`), `CharacterStudioConditioning` (`latent_channels`, `latent_mode` — body vs face mode), `QwenImageDiffsynthControlnet` (`strength`, `start_percent`, `end_percent`), and `CharacterStudioFaceRefiner` (`enabled`, `steps`, `cfg`).

### Option A — Default Stack: `Qwen-Image 2.1 (Local)` (Best for exact 3D body geometry)
- **Workflow:** `workflows/body_builder_only.json` (uses `CLIPLoader`) or `workflows/face_builder_only.json`
- **Diffusion (`models/diffusion_models/`):** `qwen-image-2.1-turbo-Q8_0.gguf` (`7.1 GB`, via `UnetLoaderGGUF` + [ComfyUI-GGUF](https://github.com/city96/ComfyUI-GGUF))
- **Text / Vision Encoder (`models/text_encoders/`):** `qwen3vl_8b_int8_convrot.safetensors` (`8.7 GB`, `CLIPLoader` `type: qwen_image`)
- **VAE (`models/vae/`):** `qwen_image_2.1_vae_bf16.safetensors` (`644 MB`, decoded with `VAEDecodeTiled` `512/64/64/8`)
- **Optional Depth ControlNet (`models/model_patches/`):** `Qwen-Image-2.1-Fun-Controlnet-Union.safetensors` (`7.0 GB`, `strength=0.65, start_percent=0.0, end_percent=0.60`, auto-toggled by `SHAPE REF`)
- **Pass 2 Face Refiner:** **ON** by default (`8` steps, `CFG 1.0`, `768×768`) — locks exact face/hair/skin after Pass 1 locks exact 3D proportions (`bust=200–500`, `obese=200–400`, etc.)

### Option B — Fast Photoreal Stack: `MiniMax H3 Q5 (Local)` (Best natural skin, hair & hands)
- **Workflow:** `workflows/body_builder_minimax_h3.json` (uses **`CLIPLoaderGGUF`** — required because `.gguf` text encoders do not appear in standard `CLIPLoader`)
- **Diffusion (`models/diffusion_models/`):** `MiniMax-H3-Image-Pruned-Q5_K_M.gguf` (`13.1 GB`, recommended) or `MiniMax-H3-Image-Pruned-Q2_K.gguf` (`6.4 GB`, **not recommended for faces** — 2-bit melting artifacts)
- **Text / Vision Encoder (`models/text_encoders/`):** `qwen3vl_32b_minimax_h3-Q4_K_M.gguf` (`13.6 GB`, `CLIPLoaderGGUF` `type: minimax`)
- **VAE (`models/vae/`):** `minimax_h3_image_vae_fp16.safetensors` (`1.1 GB`, `24-ch`, decoded with `VAEDecodeTiled`)
- **Conditioning:** `24 (MiniMax H3 Image)` / `minimax_h3 (Image / Multi-Ref)` (prompt tokens switch automatically to **`<Picture 1>`**)
- **KSampler:** **`6` steps**, **`CFG 1.0`**, **`euler` / `simple`** (~2 min at `1536×2720` on 36 GB Apple Silicon!)
- **ControlNet / Pass 2:** Both **OFF** by default (no MiniMax ControlNet wired; Pass 1 already blends face lighting seamlessly onto the body).

---

## Recommended Settings Table

| Setting | Qwen-Image 2.1 (Face) | Qwen-Image 2.1 (Body) | MiniMax H3 Q5 (Body) |
| :--- | :--- | :--- | :--- |
| **Workflow** | `face_builder_only.json` | `body_builder_only.json` | `body_builder_minimax_h3.json` |
| **`latent_channels`** | `64 (Qwen-Image 2.1)` | `64 (Qwen-Image 2.1)` | `24 (MiniMax H3 Image)` |
| **`latent_mode`** | `qwen_image21 (Vision Blend - New Face)` | `qwen_image21 (Identity Lock - Ref Latent)` | `minimax_h3 (Image / Multi-Ref)` |
| **Steps / CFG** | `8–12` / `1.0–1.8` (`euler`/`simple`) | `8` / `1.0` (`euler`/`simple`) | `6` / `1.0` (`euler`/`simple`) |
| **Depth ControlNet** | — | `ON` (`0.65`, `0.0–0.60`) | `OFF` |
| **Pass 2 Face Refiner** | — | `ON` (`8` steps) | `OFF` |
| **VAE Decode** | `VAEDecodeTiled` (`512/64`) | `VAEDecodeTiled` (`512/64`) | `VAEDecodeTiled` (`512/64`) |

*Other built-in dropdown presets:* `Z-Image Turbo (Local)`, `Krea 2 Raw (Local)`, `FLUX.1 Kontext`, and `Qwen-Image-Edit`.

---

## Fine-Tuning & Optimization Tips

1. **Choose the right engine for the job:**
   - Need **extreme exact body proportions** (`bust=500`, `obese=400`, exact 3D silhouette)? Use **`body_builder_only.json`** (`Qwen-Image 2.1` + Depth ControlNet + Pass 2 Face Refiner).
   - Need the **fastest, most natural skin, loose hair, and relaxed hands** in `~2 min`? Use **`body_builder_minimax_h3.json`** (`MiniMax H3 Q5_K_M`, `6` steps, `CFG 1.0`).
2. **Keep Face Builder tags focused (1–2 per card):** Putting 6–9 tags on one photo dilutes vision attention. Assign 1–2 crisp traits per photo (e.g., `01` → `Face`, `Skin tone`; `02` → `Eye color`, `Eye shape`; `03` → `Lips`, `Lip size`; `04` → `Hairstyle`).
3. **Avoid negative nouns at `CFG 1.0`:** Distilled models (`Turbo Q8_0` and `MiniMax H3`) run at `CFG 1.0`, so they ignore negative prompts and can actually trigger words you tell them *not* to draw. Describe what you *want* clearly (e.g., outfit right up front in `02 OUTFIT`).
4. **Use `2K / 4K / 8K` only on winning takes:** Click the upscale buttons directly inside **`01 RESULTS`** after generating at default `4.2 MP` — keeps iteration fast and avoids `MPSGraph INT_MAX` memory spikes on Mac.
5. **HM08 3D mesh licensing:** Bundled MakeHuman HM08 geometry (`web/js/hm08_body.bin`) is CC0 — see [`web/js/HM08_LICENSE.txt`](web/js/HM08_LICENSE.txt).

---

## Starter Workflows

- [`workflows/body_builder_only.json`](workflows/body_builder_only.json) — Default **Body Builder (`04 BODY` HM08 3D mesh)** + `Qwen-Image 2.1` + Depth ControlNet + Pass 2 Face Refiner + `01 RESULTS` Gallery.
- [`workflows/body_builder_minimax_h3.json`](workflows/body_builder_minimax_h3.json) — **Body Builder** + **`MiniMax-H3-Image GGUF` (`Q5_K_M` / `Q2_K`)** + `CLIPLoaderGGUF` (`minimax`) + `24-ch` conditioning + `01 RESULTS` Gallery.
- [`workflows/face_builder_only.json`](workflows/face_builder_only.json) — Focused **Face Builder + `01 RESULTS` Gallery** (`Qwen-Image 2.1` multi-reference).
- [`workflows/character_studio_pipeline.json`](workflows/character_studio_pipeline.json) — Full combined pipeline (Face Builder, Reference Tensor Router, Conditioning & Latent, Body Builder, Character Sheet, and Gallery).

---

## Contributing

Issues, feature requests, and PRs are welcome at [github.com/babureddy-h/comfyui-character-studio/issues](https://github.com/babureddy-h/comfyui-character-studio/issues).

## License

Licensed under the [MIT License](LICENSE).
