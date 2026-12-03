"""Bộ vẽ cảnh thủ tục (offline). KHÔNG phải AI: vẽ phòng lofi bằng hình khối theo seed,
dùng khi chưa có nhà cung cấp AI nào. Trả về toạ độ cửa sổ để làm mặt nạ hiệu ứng mưa/tuyết."""
import io
import math
import random

from PIL import Image, ImageDraw, ImageFilter, ImageFont

from .base import ImageProvider, ImageRequest, ImageResult
from ..config import FONT_SANS

# Cảnh → (thời tiết ngoài cửa sổ, bảng màu trời, kiểu phong cảnh)
SCENE_LOOK = {
    "rainy_night_developer": ("rain", ((12, 14, 48), (58, 30, 108)), "city"),
    "cozy_study_room": ("rain", ((20, 18, 50), (70, 40, 90)), "city"),
    "night_city_apartment": ("none", ((10, 12, 40), (70, 36, 110)), "city"),
    "japanese_rainy_cafe": ("rain", ((16, 22, 50), (60, 50, 90)), "street"),
    "mountain_cabin": ("none", ((24, 32, 64), (110, 90, 140)), "mountains"),
    "beach_sunset": ("none", ((60, 40, 110), (240, 140, 120)), "ocean"),
    "forest_cabin": ("none", ((20, 30, 50), (90, 80, 120)), "forest"),
    "space_station": ("none", ((4, 6, 20), (20, 16, 60)), "space"),
    "winter_bedroom": ("snow", ((18, 24, 56), (80, 90, 140)), "city"),
    "library_midnight": ("none", ((10, 14, 40), (40, 40, 90)), "moon"),
    "cyberpunk_bedroom": ("rain", ((14, 8, 40), (110, 30, 120)), "city"),
    "coffee_shop_night": ("rain", ((16, 16, 40), (60, 40, 80)), "street"),
    "autumn_window": ("leaves", ((40, 30, 60), (180, 110, 90)), "forest"),
    "fireplace_room": ("snow", ((18, 20, 44), (60, 60, 100)), "forest"),
    "ocean_view_room": ("none", ((8, 14, 40), (40, 40, 100)), "ocean"),
}


def _lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def _glow(base: Image.Image, draw_fn, radius: int, crisp: bool = True):
    """Vẽ lên một lớp riêng, làm mờ, rồi phủ lên ảnh gốc (giả lập quầng sáng neon).
    crisp=False: chỉ giữ phần mờ (quầng sáng mềm, không viền cứng)."""
    layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
    draw_fn(ImageDraw.Draw(layer))
    base.alpha_composite(layer.filter(ImageFilter.GaussianBlur(radius)))
    if crisp:
        base.alpha_composite(layer)


def render_scene(scene: str, width: int, height: int, seed: int, sign: bool = False, static_weather: bool = True) -> tuple[Image.Image, dict]:
    """static_weather=False: không vẽ mưa/tuyết tĩnh vào ảnh (dùng khi video tự thêm mưa/tuyết động)."""
    rng = random.Random(seed)
    weather, (sky_top, sky_bot), view = SCENE_LOOK.get(scene, SCENE_LOOK["rainy_night_developer"])
    W, H = width, height
    s = min(W, H) / 1080.0
    portrait = H > W
    img = Image.new("RGBA", (W, H), (14, 10, 30, 255))
    d = ImageDraw.Draw(img)

    # Bố cục: cửa sổ bên phải (ngang) hoặc phía trên (dọc)
    if portrait:
        win = (int(W * 0.06), int(H * 0.05), int(W * 0.94), int(H * 0.5))
    else:
        win = (int(W * 0.46), int(H * 0.0), int(W * 1.0), int(H * 0.68))
    wx0, wy0, wx1, wy1 = win

    # Tường trong phòng: gradient tím tối
    for y in range(H):
        d.line([(0, y), (W, y)], fill=_lerp((26, 16, 48), (12, 8, 24), y / H) + (255,))

    # Bầu trời ngoài cửa sổ
    for y in range(wy0, wy1):
        d.line([(wx0, y), (wx1, y)], fill=_lerp(sky_top, sky_bot, (y - wy0) / max(1, wy1 - wy0)) + (255,))
    ww, wh = wx1 - wx0, wy1 - wy0

    # Phong cảnh
    if view in ("city", "street"):
        x = wx0
        while x < wx1:
            bw = int(rng.uniform(0.05, 0.11) * ww)
            bh = int(rng.uniform(0.25, 0.75) * wh)
            col = _lerp((22, 18, 60), (40, 26, 80), rng.random())
            d.rectangle([x, wy1 - bh, x + bw, wy1], fill=col + (255,))
            for _ in range(int(bw * bh / (900 * s * s)) + 2):
                lx = rng.randint(x + 3, max(x + 4, x + bw - 6))
                ly = rng.randint(wy1 - bh + 4, wy1 - 6)
                if rng.random() < 0.5:
                    c = rng.choice([(255, 210, 130), (180, 140, 255), (120, 200, 255)])
                    d.rectangle([lx, ly, lx + int(5 * s), ly + int(7 * s)], fill=c + (200,))
            x += bw + int(rng.uniform(0, 0.02) * ww)
        tx = wx0 + int(ww * rng.uniform(0.35, 0.65))
        d.polygon([(tx - 18 * s, wy1 - wh * 0.62), (tx, wy1 - wh * 0.92), (tx + 18 * s, wy1 - wh * 0.62)], fill=(150, 100, 255, 255))
        d.rectangle([tx - 26 * s, wy1 - wh * 0.62, tx + 26 * s, wy1], fill=(30, 22, 70, 255))
    elif view == "mountains" or view == "forest":
        pts = [(wx0, wy1)]
        for i in range(9):
            pts.append((wx0 + ww * i / 8, wy1 - wh * rng.uniform(0.25, 0.55)))
        pts.append((wx1, wy1))
        d.polygon(pts, fill=(48, 44, 90, 255))
        if view == "forest":
            for _ in range(28):
                tx = rng.uniform(wx0, wx1)
                th = wh * rng.uniform(0.2, 0.45)
                d.polygon([(tx - th * 0.18, wy1), (tx, wy1 - th), (tx + th * 0.18, wy1)], fill=(18, 30, 36, 255))
    elif view == "ocean":
        hy = wy0 + int(wh * 0.55)
        d.rectangle([wx0, hy, wx1, wy1], fill=(20, 34, 70, 255))
        mx = wx0 + int(ww * 0.62)
        d.rectangle([mx - 40 * s, hy, mx + 40 * s, wy1], fill=(240, 225, 190, 90))
    elif view == "space":
        for _ in range(220):
            px, py = rng.uniform(wx0, wx1), rng.uniform(wy0, wy1)
            d.point((px, py), fill=(255, 255, 255, rng.randint(120, 255)))
        cx, cy, r = wx0 + ww * 0.7, wy1 + wh * 0.3, wh * 0.7
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(40, 90, 170, 255))

    # Trăng / sao
    if view not in ("space",):
        for _ in range(40):
            d.point((rng.uniform(wx0, wx1), rng.uniform(wy0, wy0 + wh * 0.4)), fill=(255, 255, 255, rng.randint(90, 220)))
        if rng.random() < 0.8:
            mx, my, mr = wx0 + ww * rng.uniform(0.6, 0.85), wy0 + wh * 0.18, 34 * s
            d.ellipse([mx - mr, my - mr, mx + mr, my + mr], fill=(255, 244, 214, 255))

    # Thời tiết tĩnh (hiệu ứng động được thêm lúc render)
    if static_weather and weather == "rain":
        for _ in range(int(160 * (ww * wh) / (1000 * 700))):
            x, y = rng.uniform(wx0, wx1), rng.uniform(wy0, wy1)
            d.line([(x, y), (x - 3 * s, y + 22 * s)], fill=(170, 190, 255, 70), width=max(1, int(1.5 * s)))
    elif static_weather and weather == "snow":
        for _ in range(120):
            x, y = rng.uniform(wx0, wx1), rng.uniform(wy0, wy1)
            r = rng.uniform(1.5, 3.5) * s
            d.ellipse([x - r, y - r, x + r, y + r], fill=(240, 245, 255, 200))

    # Khung cửa sổ
    fw = int(14 * s)
    d.rectangle([wx0, wy0, wx1, wy1], outline=(40, 28, 70, 255), width=fw)
    d.line([((wx0 + wx1) // 2, wy0), ((wx0 + wx1) // 2, wy1)], fill=(40, 28, 70, 255), width=fw)

    # Biển neon "huyenit" vẽ thẳng vào ảnh chỉ khi yêu cầu (video đã có lớp logo riêng, tránh trùng)
    try:
        font = ImageFont.truetype(FONT_SANS, int(44 * s))
        font_s = ImageFont.truetype(FONT_SANS, int(16 * s))
    except OSError:
        font = font_s = ImageFont.load_default()
    if sign:
        nx = int(W * 0.06) if not portrait else int(W * 0.08)
        ny = int(H * 0.12) if not portrait else int(H * 0.53)
        _glow(img, lambda g: g.text((nx, ny), "huyenit", font=font, fill=(214, 130, 255, 255)), int(10 * s))
        d = ImageDraw.Draw(img)
        d.text((nx + 2, ny + int(56 * s)), "CODE • CREATE • INSPIRE", font=font_s, fill=(190, 160, 255, 200))

    # Kệ sách
    if not portrait:
        sy = int(H * 0.36)
        d.rectangle([0, sy, int(W * 0.24), sy + int(14 * s)], fill=(44, 30, 64, 255))
        bx = int(W * 0.02)
        for _ in range(9):
            bw = int(rng.uniform(16, 28) * s)
            bh = int(rng.uniform(60, 100) * s)
            d.rectangle([bx, sy - bh, bx + bw, sy], fill=rng.choice([(90, 60, 140), (60, 90, 130), (150, 80, 110), (180, 120, 70)]) + (255,))
            bx += bw + int(4 * s)

    # Bàn
    desk_y = int(H * 0.78) if not portrait else int(H * 0.8)
    d.rectangle([0, desk_y, W, H], fill=(36, 24, 44, 255))
    d.rectangle([0, desk_y, W, desk_y + int(10 * s)], fill=(70, 46, 70, 255))

    # Màn hình hiển thị code
    mw, mh = int(W * (0.3 if not portrait else 0.6)), int(H * (0.26 if not portrait else 0.16))
    mx0 = int(W * 0.1) if not portrait else int(W * 0.2)
    my0 = desk_y - mh - int(40 * s)
    d.rectangle([mx0, my0, mx0 + mw, my0 + mh], fill=(14, 16, 32, 255), outline=(60, 60, 110, 255), width=int(6 * s))
    ly = my0 + int(20 * s)
    while ly < my0 + mh - int(16 * s):
        indent = rng.choice([0, 1, 2, 3]) * int(18 * s)
        ln = int(rng.uniform(0.2, 0.7) * mw)
        col = rng.choice([(120, 160, 255), (200, 140, 255), (120, 220, 200), (255, 190, 120)])
        d.rectangle([mx0 + int(20 * s) + indent, ly, min(mx0 + mw - int(20 * s), mx0 + int(20 * s) + indent + ln), ly + int(7 * s)], fill=col + (210,))
        ly += int(18 * s)
    d.rectangle([mx0 + mw // 2 - int(8 * s), my0 + mh, mx0 + mw // 2 + int(8 * s), desk_y], fill=(30, 26, 50, 255))

    # Đèn bàn và quầng sáng ấm
    lx = int(W * (0.44 if not portrait else 0.82))
    _glow(img, lambda g: g.ellipse([lx - 160 * s, desk_y - 300 * s, lx + 160 * s, desk_y + 40 * s], fill=(255, 200, 120, 90)), int(70 * s), crisp=False)
    d = ImageDraw.Draw(img)
    d.polygon([(lx - 40 * s, desk_y - 200 * s), (lx + 40 * s, desk_y - 200 * s), (lx + 22 * s, desk_y - 250 * s), (lx - 22 * s, desk_y - 250 * s)], fill=(255, 210, 140, 255))
    d.rectangle([lx - 4 * s, desk_y - 200 * s, lx + 4 * s, desk_y], fill=(50, 40, 70, 255))

    # Mèo ngủ
    cx = int(W * (0.05 if not portrait else 0.08)) + int(90 * s)
    cy = desk_y - int(28 * s)
    cat = (224, 132, 66, 255)
    d.ellipse([cx - 90 * s, cy - 40 * s, cx + 70 * s, cy + 30 * s], fill=cat)
    d.ellipse([cx + 40 * s, cy - 62 * s, cx + 104 * s, cy - 2 * s], fill=cat)
    d.polygon([(cx + 48 * s, cy - 50 * s), (cx + 52 * s, cy - 82 * s), (cx + 68 * s, cy - 58 * s)], fill=cat)
    d.polygon([(cx + 82 * s, cy - 58 * s), (cx + 96 * s, cy - 84 * s), (cx + 100 * s, cy - 48 * s)], fill=cat)
    d.arc([cx + 58 * s, cy - 36 * s, cx + 72 * s, cy - 28 * s], 0, 180, fill=(60, 30, 20, 255), width=max(1, int(2 * s)))
    d.arc([cx + 78 * s, cy - 36 * s, cx + 92 * s, cy - 28 * s], 0, 180, fill=(60, 30, 20, 255), width=max(1, int(2 * s)))

    # Cốc cà phê
    kx = int(W * (0.36 if not portrait else 0.6))
    d.rounded_rectangle([kx, desk_y - 70 * s, kx + 56 * s, desk_y], radius=int(8 * s), fill=(40, 30, 64, 255))
    d.text((kx + 10 * s, desk_y - 52 * s), "</>", font=font_s, fill=(200, 140, 255, 255))

    # Cây xanh
    px = int(W * (0.27 if not portrait else 0.42))
    for _ in range(9):
        a = rng.uniform(-2.4, -0.7)
        L = rng.uniform(50, 110) * s
        d.line([(px, desk_y), (px + math.cos(a) * L, desk_y + math.sin(a) * L)], fill=(40, 140, 100, 255), width=max(2, int(10 * s)))
    d.rectangle([px - 22 * s, desk_y - 30 * s, px + 22 * s, desk_y], fill=(110, 70, 80, 255))

    # Vignette nhẹ
    vig = Image.new("L", (W, H), 0)
    ImageDraw.Draw(vig).ellipse([-W * 0.2, -H * 0.2, W * 1.2, H * 1.2], fill=255)
    vig = vig.filter(ImageFilter.GaussianBlur(int(120 * s)))
    dark = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    img = Image.composite(img, dark, vig)

    meta = {"window_rect": [wx0 / W, wy0 / H, ww / W, wh / H], "weather": weather, "procedural": True}
    return img.convert("RGB"), meta


class ProceduralProvider(ImageProvider):
    key = "procedural"
    label = "Procedural (offline, không phải AI)"
    offline = True

    def status(self) -> dict:
        return {"available": True, "configured": True,
                "message": "Vẽ cảnh bằng hình khối theo seed, chạy offline. Không phải AI; dùng khi chưa cấu hình nhà cung cấp AI."}

    def generate(self, req: ImageRequest) -> ImageResult:
        img, meta = render_scene(req.scene, req.width, req.height, req.seed)
        buf = io.BytesIO()
        img.save(buf, "PNG")
        return ImageResult(buf.getvalue(), meta)
