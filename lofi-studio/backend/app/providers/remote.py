"""Adapter cho nhà cung cấp AI bên ngoài. Chỉ báo "available" khi thực sự cấu hình/kết nối được.
Chưa được kiểm thử với dịch vụ thật trong môi trường phát triển (không có khoá/máy ComfyUI)."""
import base64
import io
import os
import random
import time

import httpx
from PIL import Image

from .base import ImageProvider, ImageRequest, ImageResult, ProviderUnavailable
from .. import config


def fit_cover(png: bytes, w: int, h: int) -> bytes:
    """Cắt + co ảnh về đúng kích thước yêu cầu (kiểu object-fit: cover)."""
    im = Image.open(io.BytesIO(png)).convert("RGB")
    s = max(w / im.width, h / im.height)
    im = im.resize((max(w, round(im.width * s)), max(h, round(im.height * s))), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - h) // 2
    out = io.BytesIO()
    im.crop((x, y, x + w, y + h)).save(out, "PNG")
    return out.getvalue()


class ComfyUIProvider(ImageProvider):
    """ComfyUI chạy trên máy (mặc định http://127.0.0.1:8188), dùng workflow SDXL/FLUX dạng API."""
    key = "comfyui"
    label = "ComfyUI (local: SDXL / FLUX)"
    offline = True

    def status(self) -> dict:
        try:
            r = httpx.get(config.COMFYUI_URL + "/system_stats", timeout=1.5)
            ok = r.status_code == 200
            return {"available": ok, "configured": True,
                    "message": f"Đã kết nối ComfyUI tại {config.COMFYUI_URL}" if ok else f"ComfyUI trả mã {r.status_code}"}
        except httpx.HTTPError:
            return {"available": False, "configured": False,
                    "message": f"Không kết nối được ComfyUI tại {config.COMFYUI_URL}. Hãy chạy ComfyUI hoặc đặt COMFYUI_URL."}

    def workflow(self, req: ImageRequest) -> dict:
        ckpt = os.environ.get("COMFYUI_CHECKPOINT", "sd_xl_base_1.0.safetensors")
        # Kích thước sinh: bội số 64, giới hạn ~1.5 MP rồi phóng về kích thước đích bằng fit_cover
        scale = min(1.0, (1536 * 1024 / (req.width * req.height)) ** 0.5)
        gw, gh = max(512, int(req.width * scale) // 64 * 64), max(512, int(req.height * scale) // 64 * 64)
        return {
            "4": {"class_type": "CheckpointLoaderSimple", "inputs": {"ckpt_name": ckpt}},
            "5": {"class_type": "EmptyLatentImage", "inputs": {"width": gw, "height": gh, "batch_size": 1}},
            "6": {"class_type": "CLIPTextEncode", "inputs": {"text": req.prompt, "clip": ["4", 1]}},
            "7": {"class_type": "CLIPTextEncode", "inputs": {"text": req.negative, "clip": ["4", 1]}},
            "3": {"class_type": "KSampler", "inputs": {"seed": req.seed, "steps": 30 if req.quality == "high" else 22, "cfg": 6.5,
                  "sampler_name": "dpmpp_2m", "scheduler": "karras", "denoise": 1.0,
                  "model": ["4", 0], "positive": ["6", 0], "negative": ["7", 0], "latent_image": ["5", 0]}},
            "8": {"class_type": "VAEDecode", "inputs": {"samples": ["3", 0], "vae": ["4", 2]}},
            "9": {"class_type": "SaveImage", "inputs": {"filename_prefix": "huyenit_lofi", "images": ["8", 0]}},
        }

    def generate(self, req: ImageRequest) -> ImageResult:
        if not self.status()["available"]:
            raise ProviderUnavailable("ComfyUI chưa chạy hoặc không kết nối được.")
        base = config.COMFYUI_URL
        r = httpx.post(base + "/prompt", json={"prompt": self.workflow(req), "client_id": "huyenit-lofi"}, timeout=30)
        r.raise_for_status()
        pid = r.json()["prompt_id"]
        deadline = time.time() + 600
        while time.time() < deadline:
            h = httpx.get(f"{base}/history/{pid}", timeout=10).json()
            if pid in h:
                for node in h[pid].get("outputs", {}).values():
                    for im in node.get("images", []):
                        v = httpx.get(base + "/view", params={"filename": im["filename"], "subfolder": im.get("subfolder", ""), "type": im.get("type", "output")}, timeout=60)
                        v.raise_for_status()
                        return ImageResult(fit_cover(v.content, req.width, req.height), {"provider": "comfyui"})
                raise ProviderUnavailable("ComfyUI chạy xong nhưng không trả về ảnh.")
            time.sleep(1.0)
        raise ProviderUnavailable("ComfyUI quá thời gian chờ (10 phút).")


class HuggingFaceProvider(ImageProvider):
    """Hugging Face Inference (mặc định FLUX.1-schnell). Cần biến môi trường HF_TOKEN."""
    key = "huggingface"
    label = "Hugging Face Inference (FLUX / SDXL)"

    def status(self) -> dict:
        if not config.HF_TOKEN:
            return {"available": False, "configured": False, "message": "Chưa đặt HF_TOKEN trong biến môi trường."}
        return {"available": True, "configured": True,
                "message": f"Đã có HF_TOKEN, model {config.HF_IMAGE_MODEL}. Chưa kiểm tra lượt gọi thật; lỗi từ máy chủ sẽ hiện khi tạo ảnh."}

    def generate(self, req: ImageRequest) -> ImageResult:
        if not config.HF_TOKEN:
            raise ProviderUnavailable("Chưa đặt HF_TOKEN.")
        url = f"https://router.huggingface.co/hf-inference/models/{config.HF_IMAGE_MODEL}"
        r = httpx.post(url, headers={"Authorization": f"Bearer {config.HF_TOKEN}"},
                       json={"inputs": req.prompt, "parameters": {"negative_prompt": req.negative, "seed": req.seed}}, timeout=180)
        if r.status_code != 200 or not r.headers.get("content-type", "").startswith("image/"):
            raise ProviderUnavailable(f"Hugging Face trả lỗi {r.status_code}: {r.text[:300]}")
        return ImageResult(fit_cover(r.content, req.width, req.height), {"provider": "huggingface", "model": config.HF_IMAGE_MODEL})


class OpenAIImageProvider(ImageProvider):
    """API tạo ảnh của OpenAI (tính phí riêng, không thuộc gói ChatGPT). Cần OPENAI_API_KEY."""
    key = "openai"
    label = "OpenAI Images API"

    def status(self) -> dict:
        if not config.OPENAI_API_KEY:
            return {"available": False, "configured": False, "message": "Chưa đặt OPENAI_API_KEY trong biến môi trường."}
        return {"available": True, "configured": True,
                "message": f"Đã có OPENAI_API_KEY, model {config.OPENAI_IMAGE_MODEL}. Chưa kiểm tra lượt gọi thật."}

    def generate(self, req: ImageRequest) -> ImageResult:
        if not config.OPENAI_API_KEY:
            raise ProviderUnavailable("Chưa đặt OPENAI_API_KEY.")
        size = "1536x1024" if req.width > req.height else "1024x1536" if req.height > req.width else "1024x1024"
        r = httpx.post("https://api.openai.com/v1/images/generations",
                       headers={"Authorization": f"Bearer {config.OPENAI_API_KEY}"},
                       json={"model": config.OPENAI_IMAGE_MODEL, "prompt": req.prompt, "size": size}, timeout=300)
        if r.status_code != 200:
            raise ProviderUnavailable(f"OpenAI trả lỗi {r.status_code}: {r.text[:300]}")
        item = r.json()["data"][0]
        if item.get("b64_json"):
            png = base64.b64decode(item["b64_json"])
        elif item.get("url"):
            png = httpx.get(item["url"], timeout=120).content
        else:
            raise ProviderUnavailable("OpenAI không trả về dữ liệu ảnh.")
        return ImageResult(fit_cover(png, req.width, req.height), {"provider": "openai", "model": config.OPENAI_IMAGE_MODEL})


class VideoProviderStub:
    """Khung adapter cho AI tạo video. Chưa tích hợp: luôn báo không khả dụng, không giả vờ chạy."""
    kind = "video"

    def __init__(self, key: str, label: str, env: str):
        self.key, self.label, self.env = key, label, env

    def status(self) -> dict:
        has_key = bool(os.environ.get(self.env))
        return {"available": False, "configured": has_key,
                "message": (f"Đã thấy {self.env} nhưng adapter chưa được tích hợp (cần theo tài liệu API chính thức)." if has_key
                            else f"Chưa tích hợp. Khi tích hợp sẽ đọc khoá từ {self.env}.")}

    def generate(self, *_a, **_k):
        raise ProviderUnavailable(f"{self.label}: chưa tích hợp.")


def seed_or_random(seed: int | None) -> int:
    return seed if seed is not None and seed >= 0 else random.randint(0, 2**31 - 1)
