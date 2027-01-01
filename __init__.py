import os
import re
from .nodes.face_builder import CharacterStudioFaceBuilder
from .nodes.body_builder import CharacterStudioBodyBuilder
from .nodes.character_sheet import CharacterStudioSheetBuilder
from .nodes.gallery import CharacterStudioGallery
from .nodes.ref_router import CharacterStudioRefRouter
from .nodes.conditioning import CharacterStudioConditioning
from .nodes.upscaler import CharacterStudioUpscaler
from .nodes.face_refiner import CharacterStudioFaceRefiner

NODE_CLASS_MAPPINGS = {
    "CharacterStudioFaceBuilder": CharacterStudioFaceBuilder,
    "CharacterStudioBodyBuilder": CharacterStudioBodyBuilder,
    "CharacterStudioSheetBuilder": CharacterStudioSheetBuilder,
    "CharacterStudioGallery": CharacterStudioGallery,
    "CharacterStudioRefRouter": CharacterStudioRefRouter,
    "CharacterStudioConditioning": CharacterStudioConditioning,
    "CharacterStudioUpscaler": CharacterStudioUpscaler,
    "CharacterStudioFaceRefiner": CharacterStudioFaceRefiner,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "CharacterStudioFaceBuilder": "Character Studio — Face Builder",
    "CharacterStudioBodyBuilder": "Character Studio — Body Builder",
    "CharacterStudioSheetBuilder": "Character Studio — Character Sheet",
    "CharacterStudioGallery": "Character Studio — Gallery",
    "CharacterStudioRefRouter": "Character Studio — Reference Tensor Router",
    "CharacterStudioConditioning": "Character Studio — Conditioning & Latent",
    "CharacterStudioUpscaler": "Character Studio — Upscaler (2K / 4K / 8K)",
    "CharacterStudioFaceRefiner": "Character Studio — Face Refiner (Pass 2)",
}

WEB_DIRECTORY = "./web"

__all__ = ["NODE_CLASS_MAPPINGS", "NODE_DISPLAY_NAME_MAPPINGS", "WEB_DIRECTORY"]


def _register_routes():
    try:
        from aiohttp import web
        from server import PromptServer
        import folder_paths
        from PIL import Image, ImageFilter
        from PIL.PngImagePlugin import PngInfo
    except ImportError:
        return

    if PromptServer.instance is None:
        return

    @PromptServer.instance.routes.post("/character_studio/upscale")
    async def cs_upscale_image(request):
        try:
            body = await request.json()
        except Exception:
            return web.json_response({"error": "Invalid JSON body"}, status=400)

        filename = str(body.get("filename") or "").strip()
        subfolder = str(body.get("subfolder") or "").strip()
        target = str(body.get("target") or "2K (2048px)").strip()
        sharpen = float(body.get("sharpen", 0.15))

        if not filename or "/" in filename or "\\" in filename or ".." in filename:
            return web.json_response({"error": "Invalid filename"}, status=400)

        base_out = os.path.realpath(folder_paths.get_output_directory())
        src_dir = os.path.realpath(os.path.join(base_out, subfolder)) if subfolder else base_out
        if not src_dir.startswith(base_out):
            return web.json_response({"error": "Invalid subfolder"}, status=400)

        src_path = os.path.realpath(os.path.join(src_dir, filename))
        if not src_path.startswith(base_out) or not os.path.isfile(src_path):
            return web.json_response({"error": "Source image not found"}, status=404)

        pil = Image.open(src_path)
        src_w, src_h = pil.size
        pnginfo = PngInfo()
        for k, v in (pil.info or {}).items():
            if isinstance(k, str) and isinstance(v, str):
                pnginfo.add_text(k, v)

        rgb = pil.convert("RGB")
        tw, th = CharacterStudioUpscaler._compute_target_size(src_w, src_h, target)
        if (tw, th) != (src_w, src_h):
            rgb = rgb.resize((tw, th), resample=Image.Resampling.LANCZOS)
        if sharpen > 0.0:
            pct = int(round(max(0.0, min(1.0, sharpen)) * 120))
            rgb = rgb.filter(ImageFilter.UnsharpMask(radius=1.1, percent=pct, threshold=2))

        stem, _ = os.path.splitext(filename)
        tag_match = re.match(r"^(2K|4K|8K|2x|4x)", target, re.I)
        suffix = tag_match.group(1).lower() if tag_match else "up"
        out_name = f"{stem}_{suffix}.png"
        out_path = os.path.join(src_dir, out_name)
        n = 2
        while os.path.exists(out_path):
            out_name = f"{stem}_{suffix}_{n}.png"
            out_path = os.path.join(src_dir, out_name)
            n += 1

        rgb.save(out_path, pnginfo=pnginfo, compress_level=4)
        return web.json_response(
            {
                "filename": out_name,
                "subfolder": subfolder,
                "type": "output",
                "width": tw,
                "height": th,
                "src_width": src_w,
                "src_height": src_h,
                "target": target,
            }
        )


_register_routes()
