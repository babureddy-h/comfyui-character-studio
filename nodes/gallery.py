import json
import os
import time
import numpy as np
from PIL import Image

try:
    import folder_paths
except ImportError:
    folder_paths = None


class CharacterStudioGallery:
    """
    Saves generated character images with JSON metadata and returns preview
    references for the Character Studio Gallery frontend widget (history strip
    + click-to-preview + one-click download).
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
        }

    RETURN_TYPES = ("STRING",)
    RETURN_NAMES = ("saved_paths_json",)
    FUNCTION = "save_to_gallery"
    OUTPUT_NODE = True
    CATEGORY = "Character Studio"

    def save_to_gallery(self, images, folder_name="character_studio", filename_prefix="character", metadata_json=""):
        target_dir = os.path.join(self.output_dir, folder_name)
        os.makedirs(target_dir, exist_ok=True)

        ui_images = []
        saved_paths = []
        timestamp = int(time.time())

        for i, image in enumerate(images):
            arr = image.cpu().numpy() if hasattr(image, "cpu") else np.asarray(image)
            arr = np.clip(arr * 255.0, 0, 255).astype(np.uint8)
            pil_img = Image.fromarray(arr)

            filename = f"{filename_prefix}_{timestamp}_{i:02d}.png"
            full_path = os.path.join(target_dir, filename)
            pil_img.save(full_path, compress_level=4)

            if metadata_json:
                meta_path = os.path.join(target_dir, f"{filename_prefix}_{timestamp}_{i:02d}.json")
                with open(meta_path, "w", encoding="utf-8") as f:
                    f.write(metadata_json)

            saved_paths.append(full_path)
            ui_images.append(
                {
                    "filename": filename,
                    "subfolder": folder_name,
                    "type": "output",
                }
            )

        return {
            "ui": {"images": ui_images},
            "result": (json.dumps(saved_paths, indent=2),),
        }
