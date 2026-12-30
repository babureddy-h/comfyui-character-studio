import json
import os
import re
import time
import numpy as np
from PIL import Image
from PIL.PngImagePlugin import PngInfo

try:
    import folder_paths
except ImportError:
    folder_paths = None


class CharacterStudioGallery:
    """
    Saves generated character images with ComfyUI workflow + JSON metadata
    embedded directly inside each PNG (like Save Image) and renders a
    clickable Results grid with full-pane zoom, download, download all,
    and regenerate buttons.
    """

    def __init__(self):
        if folder_paths is not None:
            self.output_dir = folder_paths.get_output_directory()
        else:
            self.output_dir = os.path.join(os.getcwd(), "outputs")

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "images": ("IMAGE",),
                "folder_name": ("STRING", {"default": "character_studio"}),
                "filename_prefix": ("STRING", {"default": "character"}),
            },
            "optional": {
                "metadata_json": ("STRING", {"forceInput": True}),
            },
            "hidden": {
                "prompt": "PROMPT",
                "extra_pnginfo": "EXTRA_PNGINFO",
            },
        }

    RETURN_TYPES = ("STRING",)
    RETURN_NAMES = ("saved_paths_json",)
    FUNCTION = "save_to_gallery"
    OUTPUT_NODE = True
    CATEGORY = "Character Studio"

    def save_to_gallery(
        self,
        images,
        folder_name="character_studio",
        filename_prefix="character",
        metadata_json="",
        prompt=None,
        extra_pnginfo=None,
    ):
        safe_folder = re.sub(r"[^A-Za-z0-9_\-]", "_", folder_name.strip()) or "character_studio"
        safe_prefix = re.sub(r"[^A-Za-z0-9_\-]", "_", filename_prefix.strip()) or "character"
        target_dir = os.path.join(self.output_dir, safe_folder)
        os.makedirs(target_dir, exist_ok=True)

        pat = re.compile(rf"^{re.escape(safe_prefix)}_(\d+)\.png$", re.I)
        next_num = max([int(m.group(1)) for f in os.listdir(target_dir) if (m := pat.match(f))] or [0]) + 1

        pnginfo = PngInfo()
        if prompt is not None:
            pnginfo.add_text("prompt", json.dumps(prompt))
        for k, v in (extra_pnginfo or {}).items():
            pnginfo.add_text(k, json.dumps(v))
        if metadata_json:
            pnginfo.add_text("character_studio_meta", metadata_json)

        ui_images = []
        saved_paths = []

        for image in images:
            arr = image.cpu().numpy() if hasattr(image, "cpu") else np.asarray(image)
            arr = np.clip(arr * 255.0, 0, 255).astype(np.uint8)
            pil_img = Image.fromarray(arr)

            filename = f"{safe_prefix}_{next_num}.png"
            full_path = os.path.join(target_dir, filename)
            pil_img.save(full_path, pnginfo=pnginfo, compress_level=4)

            if metadata_json:
                meta_path = os.path.join(target_dir, f"{safe_prefix}_{next_num}.json")
                with open(meta_path, "w", encoding="utf-8") as f:
                    f.write(metadata_json)

            saved_paths.append(full_path)
            ui_images.append(
                {
                    "filename": filename,
                    "subfolder": safe_folder,
                    "type": "output",
                }
            )
            next_num += 1

        return {
            "ui": {"cs_images": ui_images},
            "result": (json.dumps(saved_paths, indent=2),),
        }
