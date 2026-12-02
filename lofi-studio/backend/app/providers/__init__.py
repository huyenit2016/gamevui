"""Danh sách nhà cung cấp."""
from .base import ImageRequest, ImageResult, ProviderUnavailable  # noqa: F401
from .procedural import ProceduralProvider
from .remote import ComfyUIProvider, HuggingFaceProvider, OpenAIImageProvider, VideoProviderStub

IMAGE_PROVIDERS = {p.key: p for p in (ProceduralProvider(), ComfyUIProvider(), HuggingFaceProvider(), OpenAIImageProvider())}
VIDEO_PROVIDERS = {p.key: p for p in (
    VideoProviderStub("kling", "Kling", "KLING_API_KEY"),
    VideoProviderStub("seedance", "Seedance", "SEEDANCE_API_KEY"),
    VideoProviderStub("runway", "Runway", "RUNWAY_API_KEY"),
    VideoProviderStub("wan", "Wan", "WAN_API_KEY"),
)}


def all_status() -> list[dict]:
    out = []
    for p in IMAGE_PROVIDERS.values():
        out.append({"key": p.key, "label": p.label, "kind": "image", "offline": p.offline, **p.status()})
    for p in VIDEO_PROVIDERS.values():
        out.append({"key": p.key, "label": p.label, "kind": "video", "offline": False, **p.status()})
    return out
