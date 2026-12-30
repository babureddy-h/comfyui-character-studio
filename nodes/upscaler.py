import numpy as np
import torch
from PIL import Image, ImageFilter

TARGET_RESOLUTIONS = [
    "Original (Off)",
    "2K (2048px)",
    "4K (3840px)",
    "8K (7680px)",
    "2x Scale",
    "4x Scale",
]

UPSCALE_METHODS = [
    "Lanczos (Sharp, Built-in)",
    "Bicubic (Smooth, Built-in)",
    "AI Model (if connected)",
]


class CharacterStudioUpscaler:
    """
    Safe, per-image upscaler for Character Studio workflows (local Mac MPS & Runpod).
    Supports Original (Off), 2K (2048px), 4K (3840px), 8K (7680px), 2x Scale, and 4x Scale.
    Processes images one at a time on CPU/PIL (zero MPSGraph INT_MAX crash) with optional
    tiled AI super-resolution when an UPSCALE_MODEL (e.g. 4x-UltraSharp) is connected.
    """

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "images": ("IMAGE",),
                "target_resolution": (TARGET_RESOLUTIONS, {"default": "Original (Off)"}),
                "method": (UPSCALE_METHODS, {"default": "Lanczos (Sharp, Built-in)"}),
                "sharpen": ("FLOAT", {"default": 0.15, "min": 0.0, "max": 1.0, "step": 0.05}),
            },
            "optional": {
                "upscale_model": ("UPSCALE_MODEL",),
            },
        }

    RETURN_TYPES = ("IMAGE", "STRING")
    RETURN_NAMES = ("images", "resolution_info")
    FUNCTION = "upscale"
    CATEGORY = "Character Studio"

    @staticmethod
    def _compute_target_size(w: int, h: int, target_resolution: str):
        if target_resolution == "2K (2048px)":
            long_target = 2048
        elif target_resolution == "4K (3840px)":
            long_target = 3840
        elif target_resolution == "8K (7680px)":
            long_target = 7680
        elif target_resolution == "2x Scale":
            return max(16, (w * 2 // 2) * 2), max(16, (h * 2 // 2) * 2)
        elif target_resolution == "4x Scale":
            return max(16, (w * 4 // 2) * 2), max(16, (h * 4 // 2) * 2)
        else:
            return w, h

        scale = long_target / max(1, max(w, h))
        nw = max(16, int(round(w * scale / 2.0) * 2))
        nh = max(16, int(round(h * scale / 2.0) * 2))
        return nw, nh

    @staticmethod
    def _run_ai_upscale_single(img_t: torch.Tensor, upscale_model):
        """Run optional ComfyUI UPSCALE_MODEL safely on a single image with tiling."""
        import comfy.model_management as model_management
        import comfy.utils

        device = model_management.get_torch_device()
        upscale_model.to(device)
        try:
            in_img = img_t.movedim(-1, -3).to(device)  # [1, C, H, W]
            tile = 512
            overlap = 32
            oom = True
            s = None
            while oom:
                try:
                    s = comfy.utils.tiled_scale(
                        in_img,
                        lambda a: upscale_model(a),
                        tile_x=tile,
                        tile_y=tile,
                        overlap=overlap,
                        upscale_amount=upscale_model.scale,
                    )
                    oom = False
                except model_management.OOM_EXCEPTION:
                    tile //= 2
                    if tile < 128:
                        raise
            return torch.clamp(s.movedim(-3, -1).cpu(), 0.0, 1.0)
        finally:
            upscale_model.to("cpu")

    def upscale(
        self,
        images,
        target_resolution="Original (Off)",
        method="Lanczos (Sharp, Built-in)",
        sharpen=0.15,
        upscale_model=None,
    ):
        if images is None or images.shape[0] == 0:
            return (images, "No images")

        b, h, w, c = images.shape
        if target_resolution == "Original (Off)":
            return (images, f"{w}x{h} (Original)")

        tw, th = self._compute_target_size(w, h, target_resolution)
        if tw == w and th == h and upscale_model is None:
            return (images, f"{w}x{h} (Unchanged)")

        if method == "Bicubic (Smooth, Built-in)":
            resample = Image.Resampling.BICUBIC
        else:
            resample = Image.Resampling.LANCZOS

        use_ai = method == "AI Model (if connected)" and upscale_model is not None
        out_frames = []

        for i in range(b):
            frame = images[i:i + 1, :, :, :3]
            if use_ai:
                try:
                    frame = self._run_ai_upscale_single(frame, upscale_model)
                except Exception as e:
                    print(f"[CharacterStudioUpscaler] AI upscale failed, falling back to Lanczos: {e}")
                    use_ai = False

            arr = np.clip(frame[0].detach().cpu().numpy() * 255.0, 0, 255).astype(np.uint8)
            pil = Image.fromarray(arr, mode="RGB")
            if pil.size != (tw, th):
                pil = pil.resize((tw, th), resample=resample)
            if sharpen > 0.0:
                pct = int(round(sharpen * 120))
                pil = pil.filter(ImageFilter.UnsharpMask(radius=1.1, percent=pct, threshold=2))

            out_arr = np.asarray(pil, dtype=np.float32) / 255.0
            out_frames.append(torch.from_numpy(out_arr))

        out_batch = torch.stack(out_frames, dim=0)
        mode_tag = "AI+Resize" if use_ai else ("Bicubic" if method.startswith("Bicubic") else "Lanczos")
        if method == "AI Model (if connected)" and upscale_model is None:
            mode_tag = "Lanczos (no AI model connected)"
        info = f"{w}x{h} -> {tw}x{th} ({target_resolution}, {mode_tag})"
        print(f"[CharacterStudioUpscaler] {info} x{b}")
        return (out_batch, info)
