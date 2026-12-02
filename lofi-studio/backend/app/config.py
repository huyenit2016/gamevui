"""Cấu hình đọc từ biến môi trường. Không có khoá API nào được viết cứng trong mã."""
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.environ.get("LOFI_DATA_DIR", BASE_DIR / "data")).resolve()
ASSET_DIR = DATA_DIR / "assets"        # file người dùng tải lên + ảnh đã tạo
THUMB_DIR = DATA_DIR / "thumbs"
CACHE_DIR = DATA_DIR / "cache"         # clip hiệu ứng lặp, mặt nạ
OUTPUT_DIR = DATA_DIR / "renders"
for d in (ASSET_DIR, THUMB_DIR, CACHE_DIR, OUTPUT_DIR):
    d.mkdir(parents=True, exist_ok=True)

DATABASE_URL = os.environ.get("LOFI_DATABASE_URL", f"sqlite:///{DATA_DIR / 'studio.db'}")
FFMPEG = os.environ.get("FFMPEG_BIN", "ffmpeg")
FFPROBE = os.environ.get("FFPROBE_BIN", "ffprobe")

# Font cho chữ đếm ngược / logo (có thể đổi bằng biến môi trường)
FONT_SANS = os.environ.get("LOFI_FONT", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")
FONT_MONO = os.environ.get("LOFI_FONT_MONO", "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf")

# Nhà cung cấp AI: chỉ đọc từ môi trường
COMFYUI_URL = os.environ.get("COMFYUI_URL", "http://127.0.0.1:8188")
HF_TOKEN = os.environ.get("HF_TOKEN", "")
HF_IMAGE_MODEL = os.environ.get("HF_IMAGE_MODEL", "black-forest-labs/FLUX.1-schnell")
OPENAI_API_KEY = os.environ.get("OPENAI_API_KEY", "")
OPENAI_IMAGE_MODEL = os.environ.get("OPENAI_IMAGE_MODEL", "gpt-image-1")
CORS_ORIGINS = os.environ.get("LOFI_CORS", "http://localhost:3000,http://127.0.0.1:3000").split(",")
