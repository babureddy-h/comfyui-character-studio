import json

BUILD_PRESETS = [
    "Custom",
    "Slim",
    "Athletic / Fit",
    "Fit Curvy",
    "Curvy / Hourglass",
    "Soft / Average",
    "Muscular",
    "Petite",
    "Tall & Slender",
]

HEIGHT_OPTIONS = [
    "5'0\" (152 cm)",
    "5'2\" (157 cm)",
    "5'4\" (163 cm)",
    "5'6\" (168 cm)",
    "5'8\" (173 cm)",
    "5'10\" (178 cm)",
    "6'0\" (183 cm)",
]

REGION_DESCRIPTIONS = {
    "shoulders": ["narrow", "balanced", "broad", "athletic"],
    "bust": ["small", "medium", "full", "very full"],
    "waist": ["very slim", "slim", "defined", "average", "soft"],
    "hips": ["narrow", "balanced", "wide", "curvy"],
    "glutes": ["slim", "toned", "sculpted", "full"],
    "legs": ["slender", "toned", "athletic", "curvy", "long & lean"],
}


class CharacterStudioBodyBuilder:
    """
    Interactive Body Builder node paired with a clickable SVG silhouette widget
    in the ComfyUI frontend. Users click regions (shoulders, bust, waist, hips,
    glutes, legs) directly on the silhouette to set proportions and combine them
    with a locked face config JSON from Face Builder.
    """

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "build_preset": (BUILD_PRESETS, {"default": "Fit Curvy"}),
                "height": (HEIGHT_OPTIONS, {"default": "5'6\" (168 cm)"}),
                "shoulders": (REGION_DESCRIPTIONS["shoulders"], {"default": "balanced"}),
                "bust": (REGION_DESCRIPTIONS["bust"], {"default": "medium"}),
                "waist": (REGION_DESCRIPTIONS["waist"], {"default": "slim"}),
                "hips": (REGION_DESCRIPTIONS["hips"], {"default": "curvy"}),
                "glutes": (REGION_DESCRIPTIONS["glutes"], {"default": "sculpted"}),
                "legs": (REGION_DESCRIPTIONS["legs"], {"default": "toned"}),
                "targeted_edit": (
                    "STRING",
                    {
                        "default": "",
                        "multiline": True,
                        "placeholder": "Optional targeted body edit (e.g. visible collarbones, relaxed posture)",
                    },
                ),
            },
            "optional": {
                "face_config_json": ("STRING", {"forceInput": True}),
                "face_image": ("IMAGE",),
                "body_regions_json": ("STRING", {"default": "{}"}),
            },
        }

    RETURN_TYPES = ("STRING", "STRING", "STRING")
    RETURN_NAMES = ("body_prompt", "combined_prompt", "body_config_json")
    FUNCTION = "build_body"
    CATEGORY = "Character Studio"

    def build_body(
        self,
        build_preset,
        height,
        shoulders,
        bust,
        waist,
        hips,
        glutes,
        legs,
        targeted_edit,
        face_config_json="",
        face_image=None,
        body_regions_json="{}",
    ):
        parts = [f"full body photograph, {height} tall"]
        if build_preset and build_preset != "Custom":
            parts.append(f"{build_preset.lower()} build")

        parts.extend(
            [
                f"{shoulders} shoulders",
                f"{bust} bust",
                f"{waist} waist",
                f"{hips} hips",
                f"{glutes} glutes",
                f"{legs} legs",
                "natural human anatomy, realistic skin texture, neutral studio lighting",
            ]
        )

        if targeted_edit.strip():
            parts.append(f"targeted body details: {targeted_edit.strip()}")

        body_prompt = ", ".join(parts)

        face_prompt = ""
        face_meta = {}
        if face_config_json:
            try:
                face_meta = json.loads(face_config_json)
                face_prompt = face_meta.get("routing_prompt", "")
            except json.JSONDecodeError:
                face_prompt = ""

        combined_prompt = f"{face_prompt}, {body_prompt}" if face_prompt else body_prompt

        config = {
            "build_preset": build_preset,
            "height": height,
            "regions": {
                "shoulders": shoulders,
                "bust": bust,
                "waist": waist,
                "hips": hips,
                "glutes": glutes,
                "legs": legs,
            },
            "targeted_edit": targeted_edit.strip(),
            "body_prompt": body_prompt,
            "has_face_image": face_image is not None,
            "character_name": face_meta.get("character_name", "character"),
        }

        return (body_prompt, combined_prompt, json.dumps(config, indent=2))
