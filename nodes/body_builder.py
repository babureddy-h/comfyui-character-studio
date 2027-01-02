import json
import os

MODEL_PRESETS = [
    "Qwen-Image 2.1 (Local)",
    "MiniMax H3 Q5 (Local)",
    "MiniMax H3 Q2_K (Local)",
    "Z-Image Turbo (Local)",
    "Krea 2 Raw (Local)",
    "MiniMax H3",
    "FLUX.1 Kontext",
    "Qwen-Image-Edit",
]

BODY_ASPECT_RATIOS = {
    "9:16 Vertical (1536x2720)": (1536, 2720),
    "3:4 Portrait (1792x2368)": (1792, 2368),
}

GENDERS = ["WOMAN", "MAN"]
MODES = ["CREATE", "EDIT"]

HEIGHT_OPTIONS = [
    "Auto",
    "5'0\" (152 cm)",
    "5'2\" (157 cm)",
    "5'4\" (163 cm)",
    "5'6\" (168 cm)",
    "5'8\" (173 cm)",
    "5'10\" (178 cm)",
    "6'0\" (183 cm)",
]

BUILD_PRESETS = [
    "Fit-curvy",
    "Slim",
    "Athletic / Fit",
    "Curvy / Hourglass",
    "Soft / Average",
    "Plus-size / Full",
    "Obese / Heavy",
    "Muscular",
    "Petite",
    "Tall & Slender",
    "Custom",
]

SHOULDERS_OPTIONS = ["Auto", "Narrow", "Balanced", "Broad", "Very broad", "Athletic"]
WAIST_OPTIONS = ["Auto", "Very slim", "Slim", "Defined", "Average", "Soft", "Thick / Heavy"]
HIPS_OPTIONS = ["Auto", "Narrow", "Balanced", "Wide", "Curvy", "Very wide / Heavy"]
THIGHS_OPTIONS = ["Auto", "Slender", "Toned", "Athletic", "Curvy", "Thick", "Heavy / Very thick"]
BUST_OPTIONS = ["Auto", "Small", "Medium", "Full", "Very full"]
STOMACH_OPTIONS = ["Auto", "Flat", "Toned", "Defined abs", "Soft", "Heavy / Prominent"]
GLUTES_OPTIONS = ["Auto", "Slim", "Toned", "Sculpted", "Full"]
ARMS_OPTIONS = ["Auto", "Slender", "Toned", "Athletic", "Muscular", "Soft"]
CALVES_OPTIONS = ["Auto", "Slim", "Slender", "Toned", "Athletic", "Full", "Muscular"]


class CharacterStudioBodyBuilder:
    """
    Standalone 3-column Studio Body Builder node:
    - Top bar: Character Name, WOMAN/MAN toggle, CREATE/EDIT toggle, Model Preset
    - Left col: 01 CHARACTER standalone face upload/replace, 02 OUTFIT, 03 NOTES
    - Center col: 04 BODY 360° rotatable 3D wireframe human mesh with 11 anatomical callouts + body notes
    - Right col: 05 FRAME (9:16 / 3:4 at ~4.2 MP), 06 GENERATIONS (1-4), RUN
    Outputs prompts, dimensions, batch_size, face reference tensor, and config JSON.
    """

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "character_name": ("STRING", {"default": "my_character"}),
                "gender": (GENDERS, {"default": "WOMAN"}),
                "mode": (MODES, {"default": "CREATE"}),
                "model_preset": (MODEL_PRESETS, {"default": "Qwen-Image 2.1 (Local)"}),
                "aspect_ratio": (list(BODY_ASPECT_RATIOS.keys()), {"default": "9:16 Vertical (1536x2720)"}),
                "num_generations": ("INT", {"default": 1, "min": 1, "max": 4, "step": 1}),
                "height": (HEIGHT_OPTIONS, {"default": "Auto"}),
                "build_preset": (BUILD_PRESETS, {"default": "Fit-curvy"}),
                "shoulders": (SHOULDERS_OPTIONS, {"default": "Auto"}),
                "waist": (WAIST_OPTIONS, {"default": "Auto"}),
                "hips": (HIPS_OPTIONS, {"default": "Wide"}),
                "thighs": (THIGHS_OPTIONS, {"default": "Auto"}),
                "bust": (BUST_OPTIONS, {"default": "Auto"}),
                "stomach": (STOMACH_OPTIONS, {"default": "Auto"}),
                "glutes": (GLUTES_OPTIONS, {"default": "Auto"}),
                "arms": (ARMS_OPTIONS, {"default": "Auto"}),
                "calves": (CALVES_OPTIONS, {"default": "Auto"}),
                "outfit": (
                    "STRING",
                    {"default": "a simple matching black cotton bra and underwear", "multiline": False},
                ),
                "notes": ("STRING", {"default": "", "multiline": False}),
                "body_notes": ("STRING", {"default": "", "multiline": True}),
                "face_filename": ("STRING", {"default": "", "multiline": False}),
            },
            "optional": {
                "face_config_json": ("STRING", {"forceInput": True}),
                "face_image": ("IMAGE",),
                "body_sliders_json": ("STRING", {"default": "", "multiline": False}),
                "use_shape_ref": ("BOOLEAN", {"default": True}),
                "shape_ref_filename": ("STRING", {"default": "", "multiline": False}),
            },
        }

    RETURN_TYPES = ("STRING", "STRING", "INT", "INT", "INT", "IMAGE", "INT", "STRING", "IMAGE")
    RETURN_NAMES = (
        "body_prompt",
        "negative_prompt",
        "width",
        "height",
        "batch_size",
        "face_ref_out",
        "ref_count",
        "body_config_json",
        "depth_map",
    )
    FUNCTION = "build_body"
    CATEGORY = "Character Studio"

    def _load_input_image(self, fname: str):
        if not fname:
            return None
        import numpy as np
        import torch
        from PIL import Image, ImageOps

        try:
            import folder_paths
            base_dir = folder_paths.get_input_directory()
        except ImportError:
            base_dir = os.path.join(os.getcwd(), "input")
        path = os.path.join(base_dir, fname)
        if not os.path.isfile(path):
            return None
        pil = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
        arr = np.asarray(pil, dtype=np.float32) / 255.0
        return torch.from_numpy(arr).unsqueeze(0)

    @staticmethod
    def _fit_canvas(img_t, tw=768, th=1024, pad_val=0.85):
        """Letterbox-pad a [1,H,W,3] image tensor onto [1,th,tw,3] preserving aspect ratio."""
        import numpy as np
        import torch
        from PIL import Image

        arr = np.clip(img_t[0, :, :, :3].detach().cpu().numpy() * 255.0, 0, 255).astype(np.uint8)
        pil = Image.fromarray(arr, mode="RGB")
        sw, sh = pil.size
        scale = min(tw / max(1, sw), th / max(1, sh))
        nw, nh = max(1, int(round(sw * scale))), max(1, int(round(sh * scale)))
        resized = pil.resize((nw, nh), resample=Image.Resampling.LANCZOS)
        bg = int(round(pad_val * 255))
        canvas = Image.new("RGB", (tw, th), (bg, bg, bg))
        canvas.paste(resized, ((tw - nw) // 2, (th - nh) // 2))
        out = np.asarray(canvas, dtype=np.float32) / 255.0
        return torch.from_numpy(out).unsqueeze(0)

    def build_body(
        self,
        character_name="my_character",
        gender="WOMAN",
        mode="CREATE",
        model_preset="Qwen-Image 2.1 (Local)",
        aspect_ratio="9:16 Vertical (1536x2720)",
        num_generations=1,
        height="Auto",
        build_preset="Fit-curvy",
        shoulders="Auto",
        waist="Auto",
        hips="Wide",
        thighs="Auto",
        bust="Auto",
        stomach="Auto",
        glutes="Auto",
        arms="Auto",
        calves="Auto",
        outfit="a simple matching black cotton bra and underwear",
        notes="",
        body_notes="",
        face_filename="",
        face_config_json="",
        face_image=None,
        body_sliders_json="",
        use_shape_ref=True,
        shape_ref_filename="",
    ):
        import torch

        width, out_height = BODY_ASPECT_RATIOS.get(aspect_ratio, (1536, 2720))
        loaded_face = face_image if face_image is not None else self._load_input_image(face_filename)
        loaded_shape = self._load_input_image(shape_ref_filename) if (use_shape_ref and shape_ref_filename) else None

        has_face = loaded_face is not None
        has_shape_ref = bool(use_shape_ref and loaded_shape is not None)
        if has_face:
            ref_count = 1
        else:
            ref_count = 0
            loaded_face = torch.zeros((1, 64, 64, 3), dtype=torch.float32)

        depth_map = loaded_shape if has_shape_ref else torch.zeros((1, 64, 64, 3), dtype=torch.float32)

        subject_word = "woman" if gender == "WOMAN" else "man"
        chest_label = "bust" if gender == "WOMAN" else "chest"
        possessive = "her" if gender == "WOMAN" else "his"

        sliders = {}
        if body_sliders_json:
            try:
                parsed = json.loads(body_sliders_json)
                if isinstance(parsed, dict):
                    sliders = {k: float(v) for k, v in parsed.items() if isinstance(v, (int, float))}
            except (json.JSONDecodeError, ValueError, TypeError):
                sliders = {}

        def _slider_phrase(key, label_word, low_word, high_word, extreme_word, preset_val="Auto"):
            sv = sliders.get(key)
            if sv is None or abs(sv - 100.0) < 10.0:
                return ""
            if sv <= 55:
                return f"extremely {low_word} {label_word}"
            if sv < 90:
                return f"{low_word} {label_word}"
            # Respect toned/athletic/sculpted presets (110..145) instead of calling them "thick heavy"
            if sv <= 145:
                if preset_val and preset_val != "Auto":
                    return f"{preset_val.lower()} {label_word}"
                return f"slightly fuller {label_word}"
            if sv >= 700:
                return f"colossal, hyper-voluminous, massively oversized {extreme_word} {label_word}"
            if sv >= 450:
                return f"hugely oversized, very heavy, hyper-voluminous {extreme_word} {label_word}"
            if sv >= 260:
                return f"dramatically oversized, very heavy, {extreme_word} {label_word}"
            if sv >= 185:
                return f"very large, heavy, {high_word} {label_word}"
            return f"{high_word} {label_word}"

        # Concrete front-loaded body summary for diffusion models (which weight
        # early concrete visual descriptions heavily over buried adjectives).
        bsv = sliders.get("build_preset")
        heavy_build = (bsv is not None and bsv >= 185) or ("obese" in (build_preset or "").lower())
        extreme_clauses = []
        if bsv is not None and bsv >= 450:
            extreme_clauses.append(f"extremely obese, massively heavy, very large plus-size {subject_word} with a huge round belly, thick heavy waist, wide heavy hips, very thick thighs, and heavy upper arms")
        elif bsv is not None and bsv >= 260:
            extreme_clauses.append(f"very obese, heavily overweight, full-bodied {subject_word} with a large round protruding belly, wide thick waist, wide heavy hips, thick full thighs, and soft heavy arms")
        elif heavy_build:
            extreme_clauses.append(f"obese, heavy, plus-size {subject_word} with substantial body weight, soft round belly, thick wide waist, wide hips, thick full thighs, and full upper arms")

        bust_sv = sliders.get("bust")
        if bust_sv is not None and bust_sv >= 700:
            extreme_clauses.append(
                f"extremely colossal, maximally oversized {chest_label} dramatically wider than {possessive} ribcage and projecting very far forward "
                f"with natural rounded shape and uniform skin tone matching {possessive} torso and face"
            )
        elif bust_sv is not None and bust_sv >= 450:
            extreme_clauses.append(
                f"hugely oversized, hyper-voluminous, dramatically large and heavy {chest_label} clearly much wider than {possessive} waist and ribcage "
                f"with natural rounded anatomy and exact matching skin tone and texture (no pale patches, no plastic spheres)"
            )
        elif bust_sv is not None and bust_sv >= 260:
            extreme_clauses.append(
                f"very large, heavy, prominently oversized {chest_label} clearly much larger than {possessive} ribcage "
                f"with natural rounded shape and uniform matching skin tone"
            )
        elif bust_sv is not None and bust_sv >= 185:
            extreme_clauses.append(f"very full, heavy, large {chest_label} with natural shape and matching skin tone")

        hips_sv = sliders.get("hips")
        if hips_sv is not None and hips_sv >= 220:
            extreme_clauses.append("dramatically wide, heavy, voluptuous hips")
        st_sv = sliders.get("stomach")
        if st_sv is not None and st_sv >= 200:
            extreme_clauses.append("large, round, heavy protruding stomach and soft midsection")

        traits = []
        if build_preset and build_preset != "Custom" and not heavy_build:
            traits.append(f"{build_preset.lower()} build")
        elif bsv is not None and bsv <= 45 and "slim" not in (build_preset or "").lower():
            traits.append("extremely slender ultra-lean body")

        if height and height != "Auto":
            traits.append(f"{height} tall")
        for key, label, val, lo_w, hi_w, ex_w in [
            ("shoulders", "shoulders", shoulders, "narrow", "broad", "broad heavy"),
            ("waist", "waist", waist, "slim", "thick wide", "thick heavy"),
            ("hips", "hips", hips, "narrow", "wide heavy", "wide voluptuous"),
            ("thighs", "thighs", thighs, "slender", "thick heavy", "thick massive"),
            ("bust", chest_label, bust, "small", "full heavy", "large full"),
            ("stomach", "stomach", stomach, "flat taut", "soft rounded", "large heavy protruding"),
            ("glutes", "glutes", glutes, "slim flat", "full heavy", "large full"),
            ("arms", "arms", arms, "slender", "thick heavy", "thick massive"),
            ("calves", "calves", calves, "slim", "thick heavy", "thick massive"),
        ]:
            # Don't let stale "slim waist" / "flat stomach" cancel out an obese build!
            if heavy_build and key in ("waist", "stomach", "thighs", "arms") and (sliders.get(key) or 100) <= 105:
                continue
            sp = _slider_phrase(key, label, lo_w, hi_w, ex_w, preset_val=val)
            if sp:
                traits.append(sp)
            elif val and val != "Auto":
                traits.append(f"{val.lower()} {label}")

        ref_token = (
            "<image1>"
            if model_preset == "Qwen-Image 2.1 (Local)"
            else ("<Picture 1>" if str(model_preset).startswith("MiniMax H3") else "Image 1")
        )
        raw_outfit = outfit.strip() if outfit and outfit.strip().lower() != "auto" else ""
        clean_body_notes = body_notes.strip() if body_notes and body_notes.strip().lower() != "auto" else ""
        clean_notes = notes.strip() if notes and notes.strip().lower() != "auto" else ""

        # Respect the user's exact 02 OUTFIT input without forcing default underwear
        # over a blank field when body_notes/notes already describe the attire.
        if raw_outfit:
            lo = raw_outfit.lower()
            if lo.startswith("wearing "):
                outfit_clause = raw_outfit
            elif lo in ("none", "no clothes", "no outfit", "unclothed", "nude", "naked"):
                outfit_clause = raw_outfit
            else:
                if "bikini" in lo and not any(k in lo for k in ("top", "bottom", "no top", "topless")):
                    outfit_clause = f"wearing {raw_outfit} (matching bikini top and bottoms both clearly worn)"
                else:
                    outfit_clause = f"wearing {raw_outfit}"
        elif not clean_body_notes and not clean_notes:
            outfit_clause = "wearing a simple matching black cotton bra and underwear"
        else:
            outfit_clause = ""

        if mode == "EDIT":
            parts = [f"Edit {ref_token}: keep the exact same face, identity, expression, hair, and natural youthful skin tone, and adjust only the body proportions to " + (", ".join(traits) if traits else "match target build")]
            if outfit_clause:
                parts.append(outfit_clause)
            if clean_body_notes:
                parts.append(clean_body_notes)
            if clean_notes:
                parts.append(clean_notes)
            parts.append("clean seamless light-grey studio background, soft even studio lighting, natural photographic realism")
        else:
            # Lead strongly with full-length camera distance so close-up face references
            # NEVER hijack framing into a tight chest-up portrait.
            parts = [
                f"Wide full-length head-to-toe studio photograph of a {subject_word} standing straight facing the camera, "
                f"camera positioned far back capturing the entire body from the top of {possessive} head all the way down to {possessive} bare feet standing flat on the studio floor, "
                f"with clear empty space above {possessive} head and visible floor beneath {possessive} feet",
            ]
            if ref_count > 0:
                parts.append(
                    f"use the exact same {subject_word} from {ref_token}: preserve {possessive} exact face, identity, youthful age, "
                    f"eye shape and exact eye color, eyebrows, nose, exact natural freckles or beauty marks if present on {ref_token}, "
                    f"full lips, soft jawline, exact hair color, hair texture, bangs, parting, and full loose hair length draping freely over {possessive} forehead, neck, and shoulders, "
                    f"and the exact skin tone, brightness, undertone, and soft matte natural skin texture of {ref_token} uniformly matched from face through neck, chest, arms, torso, and legs — "
                    f"matte dry skin with zero oiliness, zero gloss, zero sweat sheen, zero tanning, zero bronzing, zero orange cast, "
                    f"do NOT tie {possessive} hair back or up, do NOT darken or lighten {possessive} hair or skin, do NOT remove {possessive} freckles or unique facial marks, "
                    f"and do NOT copy the close-up portrait framing or crop of {ref_token}"
                )
            if has_shape_ref and model_preset == "Qwen-Image 2.1 (Local)":
                parts.append(
                    f"follow the torso, bust, waist, hip, and leg proportions of the ControlNet depth guide, "
                    f"while keeping the exact face, matte skin tone, freckles, hair color, bangs, and full loose hairstyle from {ref_token}, and the requested outfit"
                )
            if extreme_clauses:
                parts.append("IMPORTANT body shape: " + "; ".join(extreme_clauses))
            if traits:
                parts.append("body structure and proportions: " + ", ".join(traits))
            if outfit_clause:
                parts.append(outfit_clause)
            if clean_body_notes:
                parts.append(clean_body_notes)
            if clean_notes:
                parts.append(clean_notes)
            parts.append(
                f"clean seamless light-grey cyclorama studio background and floor, arms relaxed naturally at {possessive} sides, "
                "natural human anatomy, soft flat overcast-style diffused lighting matching the exact cool-neutral skin color and matte texture of the reference face with no harsh specular highlights, "
                "sharp focus head to bare feet, 35mm full-body studio photograph"
            )

        body_prompt = ". ".join(parts)
        negative_prompt = (
            "close-up, portrait crop, head and shoulders, waist-up, cropped head, cropped legs, cropped feet, "
            "different face, altered facial features, tied hair, ponytail, bun, slicked back hair, wrong hair color, "
            "oily skin, shiny skin, glossy skin, sweaty skin, tan, bronzed skin, orange skin tone, "
            "aged skin, wrinkled, plastic skin, doll-like, CGI, 3d render, "
            "deformed anatomy, extra limbs, blurry, oversaturated"
        )

        face_meta = {}
        if face_config_json:
            try:
                face_meta = json.loads(face_config_json)
            except json.JSONDecodeError:
                pass

        config = {
            "character_name": character_name or face_meta.get("character_name", "character"),
            "gender": gender,
            "mode": mode,
            "model_preset": model_preset,
            "aspect_ratio": aspect_ratio,
            "width": width,
            "height": out_height,
            "num_generations": num_generations,
            "regions": {
                "height": height,
                "build_preset": build_preset,
                "shoulders": shoulders,
                "waist": waist,
                "hips": hips,
                "thighs": thighs,
                chest_label: bust,
                "stomach": stomach,
                "glutes": glutes,
                "arms": arms,
                "calves": calves,
            },
            "sliders": sliders,
            "outfit": outfit.strip(),
            "notes": notes.strip(),
            "body_notes": body_notes.strip(),
            "body_prompt": body_prompt,
        }

        return (
            body_prompt,
            negative_prompt,
            width,
            out_height,
            num_generations,
            loaded_face,
            ref_count,
            json.dumps(config, indent=2),
            depth_map,
        )
