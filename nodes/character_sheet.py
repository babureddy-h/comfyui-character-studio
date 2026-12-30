import json

SHEET_TYPES = [
    "8-Angle Turnaround (0° to 315°)",
    "4-Angle Turnaround (Front / Left / Back / Right)",
    "3x3 Expression Sheet (9 Expressions)",
    "6x3 Expression Master (18 Expressions)",
    "Outfit 2x2 Grid",
]

SHEET_DIRECTIVES = {
    "8-Angle Turnaround (0° to 315°)": (
        "8-panel full-body character turnaround sheet on clean neutral studio background, "
        "angles 0° front, 45°, 90° right profile, 135°, 180° back, 225°, 270° left profile, 315°, "
        "consistent height, identical face and body proportions across all panels"
    ),
    "4-Angle Turnaround (Front / Left / Back / Right)": (
        "4-panel full-body character turnaround sheet on clean neutral studio background, "
        "front view, left profile, back view, right profile, consistent proportions and lighting"
    ),
    "3x3 Expression Sheet (9 Expressions)": (
        "3x3 grid character expression sheet, same locked face in all 9 panels: "
        "neutral, warm smile, laughing, surprised, serious, winking, playful smirk, thoughtful, shy smile"
    ),
    "6x3 Expression Master (18 Expressions)": (
        "6x3 grid master character expression sheet, identical locked face across all 18 panels, "
        "covering happy, neutral, flirty, serious, sad, angry, quirky, and surprised micro-expressions"
    ),
    "Outfit 2x2 Grid": (
        "2x2 grid outfit showcase of the exact same character, identical face and body proportions, "
        "four consistent poses and camera angles"
    ),
}


class CharacterStudioSheetBuilder:
    """
    Generates structured prompts and recommended dimensions for multi-angle
    character turnaround sheets and locked expression sheets.
    """

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "sheet_type": (SHEET_TYPES, {"default": "8-Angle Turnaround (0° to 315°)"}),
                "outfit_description": (
                    "STRING",
                    {
                        "default": "simple fitted neutral beige tank top and shorts, barefoot",
                        "multiline": True,
                    },
                ),
                "background": (
                    "STRING",
                    {"default": "clean seamless light grey studio backdrop"},
                ),
            },
            "optional": {
                "face_config_json": ("STRING", {"forceInput": True}),
                "body_config_json": ("STRING", {"forceInput": True}),
            },
        }

    RETURN_TYPES = ("STRING", "INT", "INT", "STRING")
    RETURN_NAMES = ("sheet_prompt", "recommended_width", "recommended_height", "sheet_meta_json")
    FUNCTION = "build_sheet"
    CATEGORY = "Character Studio"

    def build_sheet(
        self,
        sheet_type,
        outfit_description,
        background,
        face_config_json="",
        body_config_json="",
    ):
        face_prompt = ""
        body_prompt = ""

        if face_config_json:
            try:
                face_prompt = json.loads(face_config_json).get("routing_prompt", "")
            except json.JSONDecodeError:
                pass
        if body_config_json:
            try:
                body_prompt = json.loads(body_config_json).get("body_prompt", "")
            except json.JSONDecodeError:
                pass

        dims = {
            "8-Angle Turnaround (0° to 315°)": (2048, 1024),
            "4-Angle Turnaround (Front / Left / Back / Right)": (1536, 1024),
            "3x3 Expression Sheet (9 Expressions)": (1536, 1536),
            "6x3 Expression Master (18 Expressions)": (2048, 1024),
            "Outfit 2x2 Grid": (1536, 1536),
        }
        w, h = dims.get(sheet_type, (1536, 1024))

        directive = SHEET_DIRECTIVES.get(sheet_type, "")
        parts = [p for p in [directive, face_prompt, body_prompt, outfit_description.strip(), background.strip()] if p]
        sheet_prompt = ", ".join(parts)

        meta = {
            "sheet_type": sheet_type,
            "width": w,
            "height": h,
            "outfit": outfit_description.strip(),
            "background": background.strip(),
        }

        return (sheet_prompt, w, h, json.dumps(meta, indent=2))
