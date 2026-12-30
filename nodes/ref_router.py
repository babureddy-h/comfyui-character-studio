import json
import torch
import torch.nn.functional as F


def _resize_tensor(img: torch.Tensor, target_h: int, target_w: int, mode: str = "center_crop") -> torch.Tensor:
    """Resize a (B, H, W, C) float32 ComfyUI image tensor to (B, target_h, target_w, 3)."""
    if img.dim() == 3:
        img = img.unsqueeze(0)
    img = img[..., :3].float()
    b, h, w, c = img.shape
    x = img.permute(0, 3, 1, 2)  # (B, C, H, W)

    if mode == "stretch":
        x = F.interpolate(x, size=(target_h, target_w), mode="bilinear", align_corners=False)
    elif mode == "pad_black":
        scale = min(target_w / w, target_h / h)
        nw, nh = max(1, int(round(w * scale))), max(1, int(round(h * scale)))
        x_scaled = F.interpolate(x, size=(nh, nw), mode="bilinear", align_corners=False)
        canvas = torch.zeros((b, c, target_h, target_w), dtype=x.dtype, device=x.device)
        y0 = (target_h - nh) // 2
        x0 = (target_w - nw) // 2
        canvas[:, :, y0:y0 + nh, x0:x0 + nw] = x_scaled
        x = canvas
    elif mode == "pad_neutral":
        scale = min(target_w / w, target_h / h)
        nw, nh = max(1, int(round(w * scale))), max(1, int(round(h * scale)))
        x_scaled = F.interpolate(x, size=(nh, nw), mode="bilinear", align_corners=False)
        canvas = torch.full((b, c, target_h, target_w), 0.5, dtype=x.dtype, device=x.device)
        y0 = (target_h - nh) // 2
        x0 = (target_w - nw) // 2
        canvas[:, :, y0:y0 + nh, x0:x0 + nw] = x_scaled
        x = canvas
    else:  # center_crop (top-biased vertically for portraits)
        scale = max(target_w / w, target_h / h)
        nw, nh = max(target_w, int(round(w * scale))), max(target_h, int(round(h * scale)))
        x_scaled = F.interpolate(x, size=(nh, nw), mode="bilinear", align_corners=False)
        y0 = max(0, (nh - target_h) // 4)
        x0 = (nw - target_w) // 2
        x = x_scaled[:, :, y0:y0 + target_h, x0:x0 + target_w]

    return x.permute(0, 2, 3, 1).contiguous()


class CharacterStudioRefRouter:
    """
    Reference Image Tensor Router.
    Normalizes and batches up to 6 reference image tensors into a single
    (N, H, W, 3) IMAGE tensor for downstream multi-reference encoders
    (FLUX Kontext, Qwen-Image-Edit, IP-Adapter, PuLID, etc.).
    """

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "target_size": ([512, 768, 896, 1024], {"default": 1024}),
                "resize_mode": (["center_crop", "pad_neutral", "pad_black", "stretch"], {"default": "center_crop"}),
            },
            "optional": {
                "face_config_json": ("STRING", {"forceInput": True}),
                "ref_image_1": ("IMAGE",),
                "ref_image_2": ("IMAGE",),
                "ref_image_3": ("IMAGE",),
                "ref_image_4": ("IMAGE",),
                "ref_image_5": ("IMAGE",),
                "ref_image_6": ("IMAGE",),
            },
        }

    RETURN_TYPES = ("IMAGE", "IMAGE", "INT", "STRING")
    RETURN_NAMES = ("ref_batch", "primary_ref", "ref_count", "ref_index_json")
    FUNCTION = "route_refs"
    CATEGORY = "Character Studio"

    def route_refs(
        self,
        target_size=1024,
        resize_mode="center_crop",
        face_config_json="",
        ref_image_1=None,
        ref_image_2=None,
        ref_image_3=None,
        ref_image_4=None,
        ref_image_5=None,
        ref_image_6=None,
    ):
        tag_map = {}
        if face_config_json:
            try:
                cfg = json.loads(face_config_json)
                for entry in cfg.get("active_references", []):
                    tag_map[entry["slot"]] = entry["tag"]
            except (json.JSONDecodeError, KeyError, TypeError):
                pass

        slots = [
            (1, ref_image_1),
            (2, ref_image_2),
            (3, ref_image_3),
            (4, ref_image_4),
            (5, ref_image_5),
            (6, ref_image_6),
        ]

        tensors = []
        index_meta = []
        primary = None

        for slot_idx, img in slots:
            if img is None:
                continue
            resized = _resize_tensor(img, target_size, target_size, resize_mode)
            batch_pos = len(tensors)
            tensors.append(resized[:1])
            tag = tag_map.get(slot_idx, f"Reference {slot_idx}")
            index_meta.append({"batch_index": batch_pos, "slot": slot_idx, "tag": tag})
            if primary is None or tag.lower() == "face":
                primary = resized[:1]

        if not tensors:
            blank = torch.zeros((1, target_size, target_size, 3), dtype=torch.float32)
            return (blank, blank, 0, json.dumps([], indent=2))

        ref_batch = torch.cat(tensors, dim=0)
        return (ref_batch, primary, len(tensors), json.dumps(index_meta, indent=2))
