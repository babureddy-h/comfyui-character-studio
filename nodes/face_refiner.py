import math
import numpy as np
import torch
from PIL import Image


class CharacterStudioFaceRefiner:
    """
    2nd-pass high-resolution head/face/hair refiner for full-body Character Studio renders.
    Auto-detects Qwen-Image 2.1 (64-ch, reference_latents) vs MiniMax-H3-Image (24-ch, minimax_refs).
    Locks exact face identity, eyes, brows, nose, lips, skin tone, complexion, hair color,
    and hairstyle directly from the reference face at close-up resolution — while keeping the
    body proportions, outfit, and pose 100% untouched.
    """

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "images": ("IMAGE",),
                "face_ref": ("IMAGE",),
                "model": ("MODEL",),
                "clip": ("CLIP",),
                "vae": ("VAE",),
                "enabled": ("BOOLEAN", {"default": True}),
                "seed": ("INT", {"default": 42, "min": 0, "max": 0xFFFFFFFFFFFFFFFF}),
                "steps": ("INT", {"default": 8, "min": 1, "max": 50}),
                "cfg": ("FLOAT", {"default": 1.0, "min": 0.5, "max": 12.0, "step": 0.1}),
                "crop_top_pct": ("FLOAT", {"default": 0.026, "min": 0.0, "max": 0.25, "step": 0.002}),
                "resolution": ("INT", {"default": 768, "min": 512, "max": 1024, "step": 32}),
            },
            "optional": {
                "ref_count": ("INT", {"default": 1, "min": 0, "max": 16, "forceInput": True}),
            },
        }

    RETURN_TYPES = ("IMAGE",)
    RETURN_NAMES = ("images",)
    FUNCTION = "refine"
    CATEGORY = "Character Studio"

    @staticmethod
    def _is_minimax_model(model) -> bool:
        try:
            dm = model.get_model_object("diffusion_model")
            cls_name = type(dm).__name__.lower()
            if "minimax" in cls_name or "ph3" in cls_name:
                return True
        except Exception:
            pass
        return False

    @staticmethod
    def _resize_tensor_ar(img_t: torch.Tensor, target_res: int):
        import comfy.utils

        samples = img_t[:1].movedim(-1, 1)
        ratio = samples.shape[3] / max(1, samples.shape[2])
        rw = max(32, round(math.sqrt(target_res * target_res * ratio) / 32) * 32)
        rh = max(32, round(math.sqrt(target_res * target_res / ratio) / 32) * 32)
        s = comfy.utils.common_upscale(samples, rw, rh, "lanczos", "disabled").movedim(1, -1)
        rgb = s[:, :, :, :3]
        if s.shape[-1] > 3:
            rgb = rgb * s[:, :, :, 3:] + (1.0 - s[:, :, :, 3:])
        return s, rgb

    @staticmethod
    def _make_blend_mask(side: int) -> Image.Image:
        yy, xx = np.mgrid[0:side, 0:side].astype(np.float32)
        fx = max(16.0, side * 0.14)  # Generous side feather keeps Pass-1 arm contour clean
        ft = max(12.0, side * 0.08)
        fb = max(24.0, side * 0.18)  # Smooth transition across collarbone above chest/bust
        ax = np.minimum(xx / fx, (side - 1 - xx) / fx)
        ay = np.minimum(yy / ft, (side - 1 - yy) / fb)
        alpha = np.clip(np.minimum(ax, ay), 0.0, 1.0)
        alpha = alpha * alpha * (3.0 - 2.0 * alpha)
        return Image.fromarray((alpha * 255.0).astype(np.uint8), mode="L")

    def refine(
        self,
        images,
        face_ref,
        model,
        clip,
        vae,
        enabled=True,
        seed=42,
        steps=8,
        cfg=1.0,
        crop_top_pct=0.026,
        resolution=768,
        ref_count=1,
    ):
        if not enabled or ref_count == 0 or face_ref is None or images is None:
            return (images,)
        # Skip if Body Builder emitted the 64x64 zero placeholder (no face uploaded)
        if face_ref.shape[1] <= 64 and face_ref.shape[2] <= 64:
            return (images,)

        import comfy.model_management
        import node_helpers
        import nodes as comfy_nodes

        is_minimax = self._is_minimax_model(model)
        t1 = "<Picture 1>" if is_minimax else "<image1>"
        t2 = "<Picture 2>" if is_minimax else "<image2>"

        # Strictly neutral prompt — never hallucinate freckles or force matte/dewy finish!
        prompt = (
            f"Edit {t1}: replace only the head, face, and hair with the exact same person from {t2}. "
            f"Copy their exact face, identity, youthful age, eye shape, exact eye color, eyebrows, nose, lips, jawline, "
            f"exact skin tone, undertone, complexion, surface finish, and natural skin texture exactly as seen in {t2} without adding or removing anything, "
            f"and exact hair color, hair texture, bangs, parting, and full loose hairstyle draping naturally over the forehead, neck, and shoulders. "
            f"Keep the exact same head scale, neck position, shoulders, outfit straps, balanced lighting, and seamless studio background of {t1}."
        )
        neg_prompt = (
            "tied hair, bun, ponytail, slicked back hair, wrong hair color, different face, "
            "altered facial features, altered skin tone, plastic skin, blurry, visible seam"
        )

        face_s, face_rgb = self._resize_tensor_ar(face_ref, resolution)
        face_lat = vae.encode(face_s)

        out_frames = []
        batch_n = images.shape[0]
        for i in range(batch_n):
            frame_arr = np.clip(images[i, :, :, :3].detach().cpu().numpy() * 255.0, 0, 255).astype(np.uint8)
            base_pil = Image.fromarray(frame_arr, mode="RGB")
            w, h = base_pil.size

            # Height-scaled square crop covering head, full hair, neck, and upper shoulders (above chest/bust)
            side = min(w, h, max(512, (int(round(h * 0.285)) // 32) * 32))
            x0 = max(0, min(w - side, (w - side) // 2))
            y0 = max(0, min(h - side, int(round(h * float(crop_top_pct)))))
            crop_pil = base_pil.crop((x0, y0, x0 + side, y0 + side))

            crop_arr = np.asarray(crop_pil, dtype=np.float32) / 255.0
            crop_t = torch.from_numpy(crop_arr).unsqueeze(0)
            crop_s, crop_rgb = self._resize_tensor_ar(crop_t, resolution)
            crop_lat = vae.encode(crop_s)

            lh = max(4, crop_s.shape[1] // 16)
            lw = max(4, crop_s.shape[2] // 16)

            if is_minimax:
                pos_tok = clip.tokenize(prompt, images=[crop_rgb, face_rgb], picture_label="Picture %d: ")
                pos = clip.encode_from_tokens_scheduled(pos_tok)
                mm_refs = [
                    {"kind": "image", "latent_h": crop_lat.shape[-2], "latent_w": crop_lat.shape[-1], "latent": crop_lat},
                    {"kind": "image", "latent_h": face_lat.shape[-2], "latent_w": face_lat.shape[-1], "latent": face_lat},
                ]
                pos = node_helpers.conditioning_set_values(pos, {"minimax_refs": mm_refs})
                neg = [[torch.zeros_like(t[0]), {k: v for k, v in t[1].items() if k != "pooled_output"}] for t in pos]
                empty_lat = torch.zeros((1, 24, 1, lh, lw), device=comfy.model_management.intermediate_device())
            else:
                # Exact native TextEncodeQwenImage21 path: keep_vision=False with reference_latents
                pos_tok = clip.tokenize(prompt, images=[crop_rgb, face_rgb], keep_vision=False, prevent_empty_text=True)
                neg_tok = clip.tokenize(neg_prompt, images=[crop_rgb, face_rgb], keep_vision=False, prevent_empty_text=True)
                pos = clip.encode_from_tokens_scheduled(pos_tok)
                neg = clip.encode_from_tokens_scheduled(neg_tok)
                pos = node_helpers.conditioning_set_values(pos, {"reference_latents": [crop_lat, face_lat]}, append=True)
                neg = node_helpers.conditioning_set_values(neg, {"reference_latents": [crop_lat, face_lat]}, append=True)
                empty_lat = torch.zeros((1, 64, lh, lw), device=comfy.model_management.intermediate_device())

            (sampled,) = comfy_nodes.common_ksampler(
                model,
                int(seed) + i,
                int(steps),
                float(cfg),
                "euler",
                "simple",
                pos,
                neg,
                {"samples": empty_lat},
                denoise=1.0,
            )

            try:
                comp = vae.spacial_compression_decode()
                t_comp = vae.temporal_compression_decode()
                t_sz = max(2, 64 // t_comp) if t_comp is not None else None
                t_ov = max(1, min(t_sz // 2, 8 // t_comp)) if (t_comp is not None and t_sz is not None) else None
                decoded = vae.decode_tiled(
                    sampled["samples"],
                    tile_x=max(8, 512 // comp),
                    tile_y=max(8, 512 // comp),
                    overlap=max(2, 64 // comp),
                    tile_t=t_sz,
                    overlap_t=t_ov,
                )
            except Exception:
                decoded = vae.decode(sampled["samples"])

            # Video/3D VAEs (including MiniMaxH3ImageVAE) return 5D [B, T, H, W, C]
            if decoded.ndim == 5:
                decoded = decoded.reshape(-1, decoded.shape[-3], decoded.shape[-2], decoded.shape[-1])
            elif decoded.ndim == 3:
                decoded = decoded.unsqueeze(0)

            patch_arr = np.clip(decoded[0, :, :, :3].detach().cpu().numpy() * 255.0, 0, 255).astype(np.uint8)
            patch_pil = Image.fromarray(patch_arr, mode="RGB")
            if patch_pil.size != (side, side):
                patch_pil = patch_pil.resize((side, side), resample=Image.Resampling.LANCZOS)

            mask = self._make_blend_mask(side)
            composited = base_pil.copy()
            composited.paste(patch_pil, (x0, y0), mask)
            out_frames.append(torch.from_numpy(np.asarray(composited, dtype=np.float32) / 255.0))

        return (torch.stack(out_frames, dim=0),)
