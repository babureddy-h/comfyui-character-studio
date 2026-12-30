from .nodes.face_builder import CharacterStudioFaceBuilder
from .nodes.body_builder import CharacterStudioBodyBuilder
from .nodes.character_sheet import CharacterStudioSheetBuilder
from .nodes.gallery import CharacterStudioGallery
from .nodes.ref_router import CharacterStudioRefRouter
from .nodes.conditioning import CharacterStudioConditioning
from .nodes.upscaler import CharacterStudioUpscaler

NODE_CLASS_MAPPINGS = {
    "CharacterStudioFaceBuilder": CharacterStudioFaceBuilder,
    "CharacterStudioBodyBuilder": CharacterStudioBodyBuilder,
    "CharacterStudioSheetBuilder": CharacterStudioSheetBuilder,
    "CharacterStudioGallery": CharacterStudioGallery,
    "CharacterStudioRefRouter": CharacterStudioRefRouter,
    "CharacterStudioConditioning": CharacterStudioConditioning,
    "CharacterStudioUpscaler": CharacterStudioUpscaler,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "CharacterStudioFaceBuilder": "Character Studio — Face Builder",
    "CharacterStudioBodyBuilder": "Character Studio — Body Builder",
    "CharacterStudioSheetBuilder": "Character Studio — Character Sheet",
    "CharacterStudioGallery": "Character Studio — Gallery",
    "CharacterStudioRefRouter": "Character Studio — Reference Tensor Router",
    "CharacterStudioConditioning": "Character Studio — Conditioning & Latent",
    "CharacterStudioUpscaler": "Character Studio — Upscaler (2K / 4K / 8K)",
}

WEB_DIRECTORY = "./web"

__all__ = ["NODE_CLASS_MAPPINGS", "NODE_DISPLAY_NAME_MAPPINGS", "WEB_DIRECTORY"]
