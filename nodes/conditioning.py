import torch


class CharacterStudioConditioning:
    """
    All-in-one Conditioning & Latent helper node for Character Studio.
    Encodes positive and negative prompts with the supplied CLIP and outputs
    ready-to-sample CONDITIONING + LATENT tensors (supports both 16-channel
    SD3/Flux/Z-Image latents and 4-channel SD1.5/SDXL latents, or VAE-encoded
    reference latents for img2img edits).
    """

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "clip": ("CLIP",),
                "positive_prompt": ("STRING", {"forceInput": True}),
                "negative_prompt": ("STRING", {"forceInput": True}),
                "width": ("INT", {"default": 896, "min": 64, "max": 4096, "step": 8}),
                "height": ("INT", {"default": 1152, "min": 64, "max": 4096, "step": 8}),
                "batch_size": ("INT", {"default": 1, "min": 1, "max": 16}),
                "latent_channels": (["16 (SD3 / Flux / Z-Image)", "4 (SD1.5 / SDXL)"], {"default": "16 (SD3 / Flux / Z-Image)"}),
                "latent_mode": (["empty_latent", "reference_latents (Edit Models)", "encode_ref_image"], {"default": "empty_latent"}),
            },
            "optional": {
                "vae": ("VAE",),
                "ref_image": ("IMAGE",),
                "ref_batch": ("IMAGE",),
            },
        }

    RETURN_TYPES = ("CONDITIONING", "CONDITIONING", "LATENT")
    RETURN_NAMES = ("positive", "negative", "latent")
    FUNCTION = "encode_all"
    CATEGORY = "Character Studio"

    def _encode_text(self, clip, text: str):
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
        width=896,
        height=1152,
        batch_size=1,
        latent_channels="16 (SD3 / Flux / Z-Image)",
        latent_mode="empty_latent",
        vae=None,
        ref_image=None,
        ref_batch=None,
    ):
        pos = self._encode_text(clip, positive_prompt)
        neg = self._encode_text(clip, negative_prompt)

        if latent_mode == "reference_latents (Edit Models)" and vae is not None:
            src = ref_batch if ref_batch is not None else ref_image
            if src is not None and src.shape[0] > 0:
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
        else:
            channels = 16 if str(latent_channels).startswith("16") else 4
            latent_h = max(8, height // 8)
            latent_w = max(8, width // 8)
            samples = torch.zeros((batch_size, channels, latent_h, latent_w), dtype=torch.float32)
            latent = {"samples": samples}

        return (pos, neg, latent)
