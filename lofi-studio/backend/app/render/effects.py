"""Tạo tài nguyên cho hiệu ứng động:
- Clip hạt lặp liền mạch (mưa, tuyết, bụi, đom đóm, lá, tàn lửa, hơi nước, mây, sóng lấp lánh).
  Mỗi hạt chuyển động tuần hoàn với chu kỳ đúng bằng độ dài clip, nên clip lặp không bị giật.
- Mặt nạ vùng (để mưa chỉ rơi trong cửa sổ, hơi nước chỉ bốc trên cốc...).
- Lịch chớp + sấm theo chu kỳ, dùng chung cho hình và tiếng để luôn khớp nhau.
Mọi thứ được cache theo tham số trong CACHE_DIR."""
import hashlib
import json
import math
import random
import subprocess

from PIL import Image, ImageDraw, ImageFilter

from ..config import CACHE_DIR, FFMPEG

LOOP_SECONDS = 4.0
PARTICLE_KINDS = ("rain", "droplets", "snow", "dust", "fireflies", "leaves", "embers", "steam", "clouds", "shimmer")


def _key(*parts) -> str:
    return hashlib.sha1(json.dumps(parts, sort_keys=True).encode()).hexdigest()[:16]


def _particles(kind: str, w: int, h: int, intensity: float, rng: random.Random) -> list[dict]:
    """Sinh danh sách hạt. Tốc độ chọn sao cho sau đúng 1 chu kỳ hạt quay về chỗ cũ."""
    k = max(0.05, min(1.0, intensity))
    n = {"rain": 900, "droplets": 70, "snow": 380, "dust": 140, "fireflies": 40, "leaves": 34, "embers": 120, "steam": 26, "clouds": 9, "shimmer": 160}[kind]
    n = max(3, int(n * k))
    ps = []
    for _ in range(n):
        p = {"x": rng.uniform(0, w), "y": rng.uniform(0, h), "ph": rng.uniform(0, 2 * math.pi), "z": rng.uniform(0.4, 1.0)}
        # số vòng đi hết chiều cao trong một chu kỳ (số nguyên → lặp liền mạch)
        p["laps"] = {"rain": rng.randint(5, 8), "droplets": 1, "snow": 1, "dust": 0, "fireflies": 0, "leaves": 1,
                     "embers": rng.randint(1, 2), "steam": 1, "clouds": 0, "shimmer": 0}[kind]
        ps.append(p)
    return ps


def _draw_frame(kind: str, ps: list[dict], w: int, h: int, f: float, scale: float) -> Image.Image:
    """Vẽ một khung tại pha f ∈ [0,1). Nền đen, hạt sáng (dùng để trộn kiểu 'screen')."""
    img = Image.new("RGB", (w, h), (0, 0, 0))
    d = ImageDraw.Draw(img)
    TAU = 2 * math.pi
    for p in ps:
        z = p["z"]
        if kind == "rain":
            y = (p["y"] + p["laps"] * h * f) % (h + 60 * scale) - 30 * scale
            x = p["x"] - (y * 0.08)
            L = (18 + 26 * z) * scale
            c = int(110 + 120 * z)
            d.line([(x, y), (x - 0.12 * L, y + L)], fill=(int(c * 0.85), int(c * 0.9), c), width=max(1, int(1.4 * scale * z + 0.5)))
        elif kind == "droplets":
            # giọt nước bám kính: trượt chậm, có vệt mờ phía trên và điểm sáng phản chiếu
            y = (p["y"] + h * f) % (h + 40 * scale) - 20 * scale
            x = p["x"] + 3 * scale * math.sin(TAU * f * 3 + p["ph"])
            r = (2.5 + 4.5 * z) * scale
            trail = (30 + 80 * z) * scale
            d.line([(x, y - trail), (x, y)], fill=(38, 44, 58), width=max(1, int(r * 0.9)))
            d.ellipse([x - r, y - r * 1.15, x + r, y + r * 1.15], fill=(70, 80, 100))
            d.ellipse([x - r * 0.45, y - r * 0.7, x + r * 0.05, y - r * 0.2], fill=(200, 210, 235))
        elif kind == "snow":
            y = (p["y"] + h * f) % h
            x = p["x"] + 14 * scale * math.sin(TAU * f * 2 + p["ph"])
            r = (1.2 + 2.6 * z) * scale
            c = int(170 + 85 * z)
            d.ellipse([x - r, y - r, x + r, y + r], fill=(c, c, c))
        elif kind == "dust":
            x = p["x"] + 18 * scale * math.sin(TAU * f + p["ph"])
            y = p["y"] + 12 * scale * math.cos(TAU * f + p["ph"] * 1.7)
            a = 0.5 + 0.5 * math.sin(TAU * f + p["ph"])
            c = int(60 + 90 * a * z)
            r = 1.3 * scale
            d.ellipse([x - r, y - r, x + r, y + r], fill=(c, c, int(c * 0.9)))
        elif kind == "fireflies":
            x = p["x"] + 30 * scale * math.sin(TAU * f + p["ph"])
            y = p["y"] + 20 * scale * math.sin(TAU * f * 2 + p["ph"])
            a = max(0.0, math.sin(TAU * f + p["ph"]))
            for rr, aa in ((9, 0.12), (5, 0.35), (2.2, 1.0)):
                r = rr * scale
                d.ellipse([x - r, y - r, x + r, y + r], fill=(int(200 * a * aa), int(255 * a * aa), int(120 * a * aa)))
        elif kind == "leaves":
            y = (p["y"] + h * f) % h
            x = p["x"] + 40 * scale * math.sin(TAU * f + p["ph"])
            ang = TAU * f * 2 + p["ph"]
            r = (6 + 6 * z) * scale
            pts = [(x + r * math.cos(ang), y + r * 0.5 * math.sin(ang)), (x - r * math.cos(ang), y - r * 0.5 * math.sin(ang))]
            d.line(pts, fill=(int(200 * z), int(110 * z), 40), width=max(2, int(5 * scale)))
        elif kind == "embers":
            y = h - ((h - p["y"]) + p["laps"] * h * f) % h
            x = p["x"] + 10 * scale * math.sin(TAU * f * 3 + p["ph"])
            a = 0.6 + 0.4 * math.sin(TAU * f * 4 + p["ph"])
            r = 1.6 * scale
            d.ellipse([x - r, y - r, x + r, y + r], fill=(int(255 * a), int(140 * a), int(40 * a)))
        elif kind == "steam":
            t = (f + p["ph"] / TAU) % 1.0
            y = h * (1 - t)
            x = w / 2 + (p["x"] / w - 0.5) * w * 0.3 + 0.15 * w * math.sin(TAU * t + p["ph"])
            r = (0.08 + 0.18 * t) * w
            c = int(70 * math.sin(math.pi * t))
            d.ellipse([x - r, y - r * 0.6, x + r, y + r * 0.6], fill=(c, c, c))
        elif kind == "clouds":
            x = (p["x"] + w * f) % (w * 1.4) - w * 0.2
            y = p["y"] * 0.4
            r = (90 + 120 * z) * scale
            c = int(40 + 30 * z)
            d.ellipse([x - r * 1.8, y - r * 0.6, x + r * 1.8, y + r * 0.6], fill=(c, c, int(c * 1.1)))
        elif kind == "shimmer":
            a = max(0.0, math.sin(TAU * f * 2 + p["ph"]))
            x, y = p["x"], p["y"]
            L = 26 * scale * z
            c = int(160 * a)
            d.line([(x - L, y), (x + L, y)], fill=(c, c, int(c * 0.85)), width=max(1, int(2 * scale)))
    if kind in ("steam", "clouds"):
        img = img.filter(ImageFilter.GaussianBlur(radius=max(4, int(w * 0.02))))
    elif kind in ("fireflies", "embers"):
        img = img.filter(ImageFilter.GaussianBlur(radius=max(1, int(1.2 * scale))))
    return img


def particle_loop(kind: str, w: int, h: int, intensity: float = 0.6, seed: int = 1, fps: int = 30) -> str:
    """Trả về đường dẫn clip MP4 lặp liền mạch LOOP_SECONDS giây (nền đen, hạt sáng).
    Clip tạo ở tối đa 1920 px chiều rộng rồi FFmpeg phóng lên lúc render (đỡ tốn thời gian)."""
    if kind not in PARTICLE_KINDS:
        raise ValueError(f"Hiệu ứng không hỗ trợ: {kind}")
    k = min(1.0, 1920 / max(w, h))
    gw, gh = max(2, int(w * k) // 2 * 2), max(2, int(h * k) // 2 * 2)
    out = CACHE_DIR / f"fx_{kind}_{_key(kind, gw, gh, round(intensity, 2), seed, fps)}.mp4"
    if out.exists() and out.stat().st_size > 0:
        return str(out)
    rng = random.Random(seed)
    ps = _particles(kind, gw, gh, intensity, rng)
    frames = int(LOOP_SECONDS * fps)
    scale = min(gw, gh) / 1080
    tmp = out.with_suffix(".part.mp4")
    cmd = [FFMPEG, "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{gw}x{gh}", "-r", str(fps),
           "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-pix_fmt", "yuv420p", "-g", str(fps), str(tmp)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    try:
        for i in range(frames):
            proc.stdin.write(_draw_frame(kind, ps, gw, gh, i / frames, scale).tobytes())
        proc.stdin.close()
        err = proc.stderr.read().decode(errors="replace")
        if proc.wait() != 0:
            raise RuntimeError(f"Tạo clip hiệu ứng {kind} lỗi: {err[-500:]}")
    finally:
        if proc.poll() is None:
            proc.kill()
    tmp.replace(out)
    return str(out)


def region_mask(w: int, h: int, rects: list[list[float]] | None, feather: float = 0.012) -> str:
    """Ảnh mặt nạ xám: trắng = áp hiệu ứng, đen = giữ nguyên. rects theo toạ độ 0..1 của KHUNG XUẤT.
    rects rỗng/None = toàn khung. Viền làm mềm để không lộ đường cắt."""
    out = CACHE_DIR / f"mask_{_key(w, h, rects, feather)}.png"
    if out.exists():
        return str(out)
    if not rects:
        Image.new("L", (w, h), 255).save(out)
        return str(out)
    m = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(m)
    for x, y, rw, rh in rects:
        d.rectangle([x * w, y * h, (x + rw) * w, (y + rh) * h], fill=255)
    m = m.filter(ImageFilter.GaussianBlur(radius=max(1, int(feather * max(w, h)))))
    m.save(out)
    return str(out)


def cover_rect(rect: list[float], img_w: int, img_h: int, out_w: int, out_h: int) -> list[float]:
    """Đổi vùng chuẩn hoá theo ẢNH nền sang toạ độ chuẩn hoá của KHUNG XUẤT, khi ảnh được
    co giãn kiểu cover (cắt giữa). Dùng khi xuất dọc 9:16 từ ảnh ngang chẳng hạn."""
    s = max(out_w / img_w, out_h / img_h)
    sw, sh = img_w * s, img_h * s
    ox, oy = (sw - out_w) / 2, (sh - out_h) / 2
    x0 = (rect[0] * sw - ox) / out_w
    y0 = (rect[1] * sh - oy) / out_h
    x1 = ((rect[0] + rect[2]) * sw - ox) / out_w
    y1 = ((rect[1] + rect[3]) * sh - oy) / out_h
    x0, y0, x1, y1 = max(0, x0), max(0, y0), min(1, x1), min(1, y1)
    return [x0, y0, max(0, x1 - x0), max(0, y1 - y0)]


def storm_schedule(seed: int, period: float = 96.0, flashes: int = 3, thunder_delay: tuple = (1.5, 4.0)) -> dict:
    """Lịch chớp trong một chu kỳ `period` giây (lặp lại suốt video). Mỗi chớp có độ sáng và
    thời điểm tiếng sấm tương ứng (đến muộn vài giây như ngoài đời)."""
    rng = random.Random(seed * 7919 + 13)
    times = sorted(rng.uniform(4, period - 6) for _ in range(flashes))
    ev = []
    for t in times:
        ev.append({"t": round(t, 2), "power": round(rng.uniform(0.5, 1.0), 2),
                   "thunder": round(t + rng.uniform(*thunder_delay), 2), "loud": round(rng.uniform(0.5, 1.0), 2)})
    return {"period": period, "events": ev}


def flash_expr(sched: dict, strength: float) -> str:
    """Biểu thức FFmpeg độ sáng chớp theo t (dùng cho eq brightness). Mỗi chớp gồm 2 nháy sát nhau rồi tắt dần."""
    L = sched["period"]
    m = f"mod(t,{L})"
    terms = []
    for e in sched["events"]:
        a, p = e["t"], e["power"] * strength
        terms.append(f"{p:.3f}*gte({m},{a})*exp(-max(0,{m}-{a})*14)")
        terms.append(f"{p * 0.7:.3f}*gte({m},{a + 0.18:.2f})*exp(-max(0,{m}-{a + 0.18:.2f})*9)")
    return "+".join(terms) if terms else "0"


def thunder_expr(sched: dict) -> str:
    """Biểu thức đường bao âm lượng tiếng sấm (cho bộ lọc volume, eval=frame)."""
    L = sched["period"]
    m = f"mod(t,{L})"
    terms = []
    for e in sched["events"]:
        b, v = e["thunder"], e["loud"]
        terms.append(f"{v:.3f}*gte({m},{b})*(1-exp(-max(0,{m}-{b})*5))*exp(-max(0,{m}-{b})*0.8)")
    return "+".join(terms) if terms else "0"
