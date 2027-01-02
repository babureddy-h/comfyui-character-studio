import math
import torch


class CharacterStudioConditioning:
    """
    All-in-one Conditioning & Latent helper node for Character Studio.
    Supports:
    - Qwen-Image 2.1 multi-reference vision + reference_latents (64-ch latent)
    - MiniMax H3 / FLUX Kontext / Qwen-Image-Edit reference_latents (16-ch)
    - Standard empty_latent or encode_ref_image for T2I / img2img
    """

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "clip": ("CLIP",),
                "positive_prompt": ("STRING", {"forceInput": True}),
                "negative_prompt": ("STRING", {"forceInput": True}),
                "width": ("INT", {"default": 1024, "min": 64, "max": 4096, "step": 8}),
                "height": ("INT", {"default": 1024, "min": 64, "max": 4096, "step": 8}),
                "batch_size": ("INT", {"default": 1, "min": 1, "max": 16}),
                "latent_channels": (
                    [
                        "64 (Qwen-Image 2.1)",
                        "24 (MiniMax H3 Image)",
                        "16 (SD3 / Flux / Z-Image)",
                        "4 (SD1.5 / SDXL)",
                    ],
                    {"default": "64 (Qwen-Image 2.1)"},
                ),
                "latent_mode": (
                    [
                        "qwen_image21 (Vision Blend - New Face)",
                        "qwen_image21 (Identity Lock - Ref Latent)",
                        "qwen_image21 (Edit / Pixel-Locked)",
                        "minimax_h3 (Image / Multi-Ref)",
                        "reference_latents (Edit Models)",
                        "empty_latent",
                        "encode_ref_image",
                    ],
                    {"default": "qwen_image21 (Vision Blend - New Face)"},
                ),
            },
            "optional": {
                "vae": ("VAE",),
                "ref_image": ("IMAGE",),
                "ref_batch": ("IMAGE",),
                "ref_count": ("INT", {"default": 0, "min": 0, "max": 16, "forceInput": True}),
            },
        }

    RETURN_TYPES = ("CONDITIONING", "CONDITIONING", "LATENT")
    RETURN_NAMES = ("positive", "negative", "latent")
    FUNCTION = "encode_all"
    CATEGORY = "Character Studio"

    def _encode_text(self, clip, text: str, images_vl=None, keep_vision=True):
        if images_vl:
            tokens = clip.tokenize(text or "", images=images_vl, keep_vision=keep_vision, prevent_empty_text=True)
        else:
            try:
                tokens = clip.tokenize(text or "", prevent_empty_text=True)
            except TypeError:
                tokens = clip.tokenize(text or "")
        if hasattr(clip, "encode_from_tokens_scheduled"):
            return clip.encode_from_tokens_scheduled(tokens)
        cond, pooled = clip.encode_from_tokens(tokens, return_pooled=True)
        return [[cond, {"pooled_output": pooled}]]

    def encode_all(
        self,
        clip,
        positive_prompt,
        negative_prompt,
        width=1024,
        height=1024,
        batch_size=1,
        latent_channels="64 (Qwen-Image 2.1)",
        latent_mode="qwen_image21 (Vision Blend - New Face)",
        vae=None,
        ref_image=None,
        ref_batch=None,
        ref_count=0,
    ):
        has_refs = (ref_count > 0 or ref_image is not None) and (ref_batch is not None or ref_image is not None)
        src = ref_batch if (ref_batch is not None and ref_count > 0) else (ref_image if ref_image is not None else None)
        is_qwen21_vision = latent_mode == "qwen_image21 (Vision Blend - New Face)"
        is_qwen21_idlock = latent_mode == "qwen_image21 (Identity Lock - Ref Latent)"
        is_qwen21_edit = latent_mode in ("qwen_image21 (Edit / Pixel-Locked)", "qwen_image21 (Edit / Multi-Ref)")
        is_minimax_h3 = latent_mode == "minimax_h3 (Image / Multi-Ref)"

        if is_minimax_h3:
            import comfy.utils
            import node_helpers

            vision_images = []
            mm_refs = []
            if src is not None and src.shape[0] > 0:
                short_edge = 1024
                max_short = 1536
                for i in range(src.shape[0]):
                    img = src[i:i + 1, :, :, :3]
                    samples = img.movedim(-1, 1)
                    sh_orig, sw_orig = samples.shape[2], samples.shape[3]
                    scale = short_edge / max(1, min(sw_orig, sh_orig))
                    if min(sw_orig, sh_orig) * scale > max_short:
                        scale = max_short / max(1, min(sw_orig, sh_orig))
                    rw = max(32, round(sw_orig * scale / 32) * 32)
                    rh = max(32, round(sh_orig * scale / 32) * 32)
                    s = comfy.utils.common_upscale(samples, rw, rh, "lanczos", "disabled").movedim(1, -1)
                    vision_images.append(s)
                    if vae is not None:
                        z = vae.encode(s)
                        mm_refs.append({
                            "kind": "image",
                            "latent_h": z.shape[-2],
                            "latent_w": z.shape[-1],
                            "latent": z,
                        })
            tok_kwargs = {"images": vision_images, "picture_label": "Picture %d: "} if vision_images else {}
            try:
                pos_tok = clip.tokenize(positive_prompt or "", **tok_kwargs)
            except TypeError:
                pos_tok = clip.tokenize(positive_prompt or "", images=vision_images) if vision_images else clip.tokenize(positive_prompt or "")
            pos = clip.encode_from_tokens_scheduled(pos_tok) if hasattr(clip, "encode_from_tokens_scheduled") else [[clip.encode_from_tokens(pos_tok, return_pooled=True)[0], {"pooled_output": clip.encode_from_tokens(pos_tok, return_pooled=True)[1]}]]
            if mm_refs:
                pos = node_helpers.conditioning_set_values(pos, {"minimax_refs": mm_refs})
            # MiniMax-H3-Image is cfg=1.0 distilled with no negative prompt
            neg = node_helpers.conditioning_set_values(pos, {}, append=False)
            neg = [[torch.zeros_like(t[0]), {k: v for k, v in t[1].items() if k != "pooled_output"}] for t in pos]
        elif (is_qwen21_vision or is_qwen21_idlock or is_qwen21_edit) and src is not None and src.shape[0] > 0:
            import comfy.utils
            import node_helpers

            images_vl = []
            ref_latents = []
            # Keep Vision Blend & Identity Lock ref at 768 so close-up face crops
            # don't override wide full-body framing; Edit keeps up to 1024.
            target_res = min(768, max(512, min(width, height))) if (is_qwen21_vision or is_qwen21_idlock) else min(1024, max(512, min(width, height)))
            for i in range(src.shape[0]):
                img = src[i:i + 1]
                samples = img.movedim(-1, 1)
                ratio = samples.shape[3] / max(1, samples.shape[2])
                rw = max(32, round(math.sqrt(target_res * target_res * ratio) / 32) * 32)
                rh = max(32, round(math.sqrt(target_res * target_res / ratio) / 32) * 32)
                s = comfy.utils.common_upscale(samples, rw, rh, "lanczos", "disabled").movedim(1, -1)
                rgb = s[:, :, :, :3]
                if s.shape[-1] > 3:
                    rgb = rgb * s[:, :, :, 3:] + (1.0 - s[:, :, :, 3:])
                images_vl.append(rgb)
                if (is_qwen21_idlock or is_qwen21_edit) and vae is not None:
                    ref_latents.append(vae.encode(s))

            # Native Qwen-Image 2.1 behavior: keep_vision=False when reference_latents
            # are attached so DiT locks directly onto exact face geometry & skin tone.
            keep_vision = is_qwen21_vision or len(ref_latents) == 0
            pos = self._encode_text(clip, positive_prompt, images_vl=images_vl, keep_vision=keep_vision)
            neg = self._encode_text(clip, negative_prompt, images_vl=images_vl, keep_vision=keep_vision)
            if ref_latents:
                pos = node_helpers.conditioning_set_values(pos, {"reference_latents": ref_latents}, append=True)
                neg = node_helpers.conditioning_set_values(neg, {"reference_latents": ref_latents}, append=True)
        else:
            pos = self._encode_text(clip, positive_prompt)
            neg = self._encode_text(clip, negative_prompt)

            if latent_mode == "reference_latents (Edit Models)" and vae is not None and src is not None and src.shape[0] > 0:
                try:
                    import node_helpers
                    ref_latents = [vae.encode(src[i:i + 1, :, :, :3]) for i in range(src.shape[0])]
                    pos = node_helpers.conditioning_set_values(pos, {"reference_latents": ref_latents}, append=True)
                    neg = node_helpers.conditioning_set_values(neg, {"reference_latents": ref_latents}, append=True)
                except Exception:
                    pass

        if latent_mode == "encode_ref_image" and vae is not None and ref_image is not None:
            pixels = ref_image[:1, :, :, :3]
            samples = vae.encode(pixels)
            if batch_size > 1:
                samples = samples.repeat(batch_size, 1, 1, 1)
            latent = {"samples": samples}
        elif str(latent_channels).startswith("64"):
            lh = max(4, (round(height / 32) * 32) // 16)
            lw = max(4, (round(width / 32) * 32) // 16)
            samples = torch.zeros((batch_size, 64, lh, lw), dtype=torch.float32)
            latent = {"samples": samples}
        elif str(latent_channels).startswith("24"):
            # MiniMax H3 DiT only supports batch_size == 1 per KSampler pass;
            # multi-generation counts are queued sequentially by the UI.
            lh = max(4, (round(height / 32) * 32) // 16)
            lw = max(4, (round(width / 32) * 32) // 16)
            samples = torch.zeros((1, 24, 1, lh, lw), dtype=torch.float32)
            latent = {"samples": samples}
        else:
            channels = 16 if str(latent_channels).startswith("16") else 4
            latent_h = max(8, height // 8)
            latent_w = max(8, width // 8)
            samples = torch.zeros((batch_size, channels, latent_h, latent_w), dtype=torch.float32)
            latent = {"samples": samples}

        return (pos, neg, latent)
