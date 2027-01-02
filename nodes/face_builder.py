import json

ATTRIBUTE_TAGS = [
    "None",
    "Face",
    "Face shape",
    "Eyes",
    "Eye color",
    "Eye shape",
    "Eyebrows",
    "Nose",
    "Lips",
    "Lip size",
    "Cheekbones",
    "Jawline",
    "Hairstyle",
    "Hair color",
    "Hair texture",
    "Skin tone",
    "Skin texture",
    "Freckles & moles",
    "Expression",
    "Makeup",
    "Custom",
]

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

TRAIT_PHRASES = {
    "lips": "exact lip shape, cupid's bow, and mouth contour",
    "lip size": "exact lip fullness, thickness, and volume",
    "eyes": "exact eye anatomy and gaze",
    "eye color": "exact iris color and hue",
    "eye shape": "exact almond/eyelid shape and tilt",
    "hairstyle": "exact hairstyle, parting, and silhouette",
}

ASPECT_RATIOS = {
    "1:1 Square (1024x1024)": (1024, 1024),
    "4:5 Social (896x1120)": (896, 1120),
    "3:4 Portrait (896x1152)": (896, 1152),
    "2:3 Portrait (832x1248)": (832, 1248),
    "9:16 Vertical (768x1344)": (768, 1344),
    "16:9 Landscape (1344x768)": (1344, 768),
}


class CharacterStudioFaceBuilder:
    """
    Multi-reference Face Builder node.
    Accepts up to 6 reference images, each with an attribute tag describing
    exactly which feature to pull from that reference, plus optional extra
    prompt details, similarity strength, aspect ratio, and targeted edits.
    Outputs a structured multi-reference prompt, dimensions, primary image,
    reference batch/list metadata, and JSON config for downstream workflows.
    """

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "character_name": ("STRING", {"default": "my_character"}),
                "mode": (["CREATE", "EDIT"], {"default": "CREATE"}),
                "model_preset": (MODEL_PRESETS, {"default": "Qwen-Image 2.1 (Local)"}),
                "aspect_ratio": (list(ASPECT_RATIOS.keys()), {"default": "1:1 Square (1024x1024)"}),
                "similarity": ("INT", {"default": 85, "min": 10, "max": 100, "step": 5}),
                "num_generations": ("INT", {"default": 1, "min": 1, "max": 8, "step": 1}),
                "ref1_tag": (ATTRIBUTE_TAGS, {"default": "Face"}),
                "ref2_tag": (ATTRIBUTE_TAGS, {"default": "Hairstyle"}),
                "ref3_tag": (ATTRIBUTE_TAGS, {"default": "Skin tone"}),
                "ref4_tag": (ATTRIBUTE_TAGS, {"default": "Eye color"}),
                "ref5_tag": (ATTRIBUTE_TAGS, {"default": "None"}),
                "ref6_tag": (ATTRIBUTE_TAGS, {"default": "None"}),
                "ref_custom_tags_json": (
                    "STRING",
                    {
                        "default": "{}",
                        "multiline": False,
                    },
                ),
                "ref_filenames_json": (
                    "STRING",
                    {
                        "default": "{}",
                        "multiline": False,
                    },
                ),
                "extra_details": (
                    "STRING",
                    {
                        "default": "",
                        "multiline": True,
                        "placeholder": "Optional extra details (e.g. subtle freckles, natural skin texture, soft daylight)",
                    },
                ),
                "targeted_edit": (
                    "STRING",
                    {
                        "default": "",
                        "multiline": True,
                        "placeholder": "Optional targeted facial edit (e.g. slightly sharper jawline, softer eyebrows)",
                    },
                ),
            },
            "optional": {
                "ref_image_1": ("IMAGE",),
                "ref_image_2": ("IMAGE",),
                "ref_image_3": ("IMAGE",),
                "ref_image_4": ("IMAGE",),
                "ref_image_5": ("IMAGE",),
                "ref_image_6": ("IMAGE",),
            },
        }

    RETURN_TYPES = ("STRING", "STRING", "INT", "INT", "FLOAT", "INT", "IMAGE", "IMAGE", "INT", "STRING")
    RETURN_NAMES = (
        "routing_prompt",
        "negative_prompt",
        "width",
        "height",
        "similarity_weight",
        "batch_size",
        "primary_face_ref",
        "ref_batch",
        "ref_count",
        "face_config_json",
    )
    FUNCTION = "build_face"
    CATEGORY = "Character Studio"

    def build_face(
        self,
        character_name,
        mode,
        model_preset,
        aspect_ratio,
        similarity,
        num_generations,
        ref1_tag,
        ref2_tag,
        ref3_tag,
        ref4_tag,
        ref5_tag,
        ref6_tag,
        ref_custom_tags_json,
        ref_filenames_json,
        extra_details,
        targeted_edit,
        ref_image_1=None,
        ref_image_2=None,
        ref_image_3=None,
        ref_image_4=None,
        ref_image_5=None,
        ref_image_6=None,
    ):
        try:
            custom_tags = json.loads(ref_custom_tags_json) if ref_custom_tags_json.strip() else {}
        except json.JSONDecodeError:
            custom_tags = {}

        try:
            ref_filenames = json.loads(ref_filenames_json) if ref_filenames_json.strip() else {}
        except json.JSONDecodeError:
            ref_filenames = {}

        def _load_input_image(fname: str):
            if not fname:
                return None
            import os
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

        slots = [
            (1, ref_image_1 if ref_image_1 is not None else _load_input_image(ref_filenames.get("1", "")), ref1_tag),
            (2, ref_image_2 if ref_image_2 is not None else _load_input_image(ref_filenames.get("2", "")), ref2_tag),
            (3, ref_image_3 if ref_image_3 is not None else _load_input_image(ref_filenames.get("3", "")), ref3_tag),
            (4, ref_image_4 if ref_image_4 is not None else _load_input_image(ref_filenames.get("4", "")), ref4_tag),
            (5, ref_image_5 if ref_image_5 is not None else _load_input_image(ref_filenames.get("5", "")), ref5_tag),
            (6, ref_image_6 if ref_image_6 is not None else _load_input_image(ref_filenames.get("6", "")), ref6_tag),
        ]

        active_refs = []
        directives = []
        primary_ref = None

        width, height = ASPECT_RATIOS.get(aspect_ratio, (896, 1152))

        from .ref_router import _resize_tensor
        import torch

        batch_tensors = []
        seq_idx = 0
        for idx, img, tag in slots:
            if img is None:
                continue
            seq_idx += 1
            if primary_ref is None or tag == "Face":
                primary_ref = img

            raw_entry = custom_tags.get(str(idx))
            slot_tags = []
            if isinstance(raw_entry, list):
                slot_tags = [str(t).strip() for t in raw_entry if str(t).strip() and str(t).strip() != "None"]
            elif isinstance(raw_entry, str) and raw_entry.strip() and tag == "Custom":
                slot_tags = [raw_entry.strip()]

            if not slot_tags and tag and tag not in ("None", "Custom"):
                slot_tags = [tag]
            elif tag and tag not in ("None", "Custom") and tag not in slot_tags:
                slot_tags.insert(0, tag)

            if slot_tags:
                if "Face" in slot_tags:
                    primary_ref = img
                for t in slot_tags:
                    active_refs.append({"slot": idx, "seq": seq_idx, "tag": t})
                joined = " and ".join(TRAIT_PHRASES.get(t.lower(), t.lower()) for t in slot_tags)
                if model_preset == "Qwen-Image 2.1 (Local)":
                    ref_token = f"<image{seq_idx}>"
                elif str(model_preset).startswith("MiniMax H3"):
                    ref_token = f"<Picture {seq_idx}>"
                else:
                    ref_token = f"Image {seq_idx}"
                directives.append(f"take the exact {joined} from {ref_token}")

            if isinstance(img, torch.Tensor):
                batch_tensors.append(_resize_tensor(img[:1], height, width, "center_crop"))

        if primary_ref is None:
            primary_ref = torch.zeros((1, 64, 64, 3), dtype=torch.float32)

        if batch_tensors:
            ref_batch = torch.cat(batch_tensors, dim=0)
            ref_count = len(batch_tensors)
        else:
            ref_batch = primary_ref
            ref_count = 0

        similarity_weight = round(similarity / 100.0, 2)
        if similarity >= 85:
            sim_phrase = "closely preserve exact identity and facial structure"
        elif similarity >= 40:
            sim_phrase = "blend features naturally while keeping strong resemblance"
        else:
            sim_phrase = "create a fresh face loosely inspired by the references"

        if mode == "EDIT":
            parts = [f"Edit {('<image1>' if model_preset == 'Qwen-Image 2.1 (Local)' else 'Image 1')}:"]
            if targeted_edit.strip():
                parts.append(targeted_edit.strip())
            if extra_details.strip():
                parts.append(extra_details.strip())
            parts.append("keep everything else identical, unretouched 85mm portrait, real human skin pores")
        else:
            parts = [
                f"Generate a brand-new front-facing studio headshot portrait of a new person ({character_name or 'subject'}) "
                f"against a clean neutral soft-daylight studio backdrop, new pose and new framing (do not copy any reference background or pose)",
            ]
            if directives:
                parts.append(f"{sim_phrase} by combining: " + "; ".join(directives))
            if extra_details.strip():
                parts.append(extra_details.strip())
            if targeted_edit.strip():
                parts.append(f"additional details: {targeted_edit.strip()}")
            parts.append(
                "blend all selected features seamlessly into one cohesive realistic face, "
                "real human skin pores, micro-texture, natural skin tone variation, subtle vellus hair, "
                "authentic natural daylight, crisp eye catchlights, raw photo realism, no beauty filter"
            )

        routing_prompt = ", ".join(parts)
        negative_prompt = (
            "plastic skin, smooth airbrushed skin, doll-like, wax figure, beauty filter, over-smoothed, "
            "CGI, 3d render, illustration, anime, deformed face, asymmetric eyes, blurry, oversaturated, uncanny valley"
        )

        config = {
            "character_name": character_name,
            "aspect_ratio": aspect_ratio,
            "width": width,
            "height": height,
            "similarity": similarity,
            "similarity_weight": similarity_weight,
            "num_generations": num_generations,
            "active_references": active_refs,
            "extra_details": extra_details.strip(),
            "targeted_edit": targeted_edit.strip(),
            "routing_prompt": routing_prompt,
        }

        return (
            routing_prompt,
            negative_prompt,
            width,
            height,
            similarity_weight,
            num_generations,
            primary_ref,
            ref_batch,
            ref_count,
            json.dumps(config, indent=2),
        )
