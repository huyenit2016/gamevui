"""Giao diện chung cho nhà cung cấp tạo ảnh / video."""
from dataclasses import dataclass, field


class ProviderUnavailable(RuntimeError):
    """Nhà cung cấp chưa cấu hình hoặc không kết nối được. Không bao giờ giả vờ thành công."""


@dataclass
class ImageRequest:
    prompt: str
    negative: str = ""
    width: int = 1920
    height: int = 1080
    seed: int = 0
    scene: str = "rainy_night_developer"
    style: str = "anime_lofi"
    quality: str = "standard"


@dataclass
class ImageResult:
    png_bytes: bytes
    meta: dict = field(default_factory=dict)  # ví dụ window_rect cho mặt nạ mưa


class ImageProvider:
    key = "base"
    label = "Base"
    kind = "image"
    offline = False

    def status(self) -> dict:
        """Trả về {available: bool, configured: bool, message: str}."""
        raise NotImplementedError

    def generate(self, req: ImageRequest) -> ImageResult:
        raise NotImplementedError
