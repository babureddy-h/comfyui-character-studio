from .nodes.face_builder import CharacterStudioFaceBuilder
from .nodes.body_builder import CharacterStudioBodyBuilder
from .nodes.character_sheet import CharacterStudioSheetBuilder
from .nodes.gallery import CharacterStudioGallery

NODE_CLASS_MAPPINGS = {
    "CharacterStudioFaceBuilder": CharacterStudioFaceBuilder,
    "CharacterStudioBodyBuilder": CharacterStudioBodyBuilder,
    "CharacterStudioSheetBuilder": CharacterStudioSheetBuilder,
    "CharacterStudioGallery": CharacterStudioGallery,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "CharacterStudioFaceBuilder": "Character Studio — Face Builder",
    "CharacterStudioBodyBuilder": "Character Studio — Body Builder",
    "CharacterStudioSheetBuilder": "Character Studio — Character Sheet",
    "CharacterStudioGallery": "Character Studio — Gallery",
}

WEB_DIRECTORY = "./web"

__all__ = ["NODE_CLASS_MAPPINGS", "NODE_DISPLAY_NAME_MAPPINGS", "WEB_DIRECTORY"]
