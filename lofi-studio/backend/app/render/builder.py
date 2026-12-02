"""Dựng lệnh FFmpeg từ "snapshot" của dự án (dict thuần, đường dẫn tuyệt đối).

Hai chế độ:
- loop (nhanh): khi có 1 ảnh nền và mọi hiệu ứng chạy suốt video. Bước 1 dựng một đoạn hình
  dài L giây lặp liền mạch (ảnh + mưa có mặt nạ + chớp + ánh sáng + logo). Bước 2 phát lặp
  đoạn đó tới hết thời lượng, vẽ đồng hồ đếm ngược theo TỪNG KHUNG + chữ + trộn âm thanh.
- full: ảnh nền nhiều đoạn (trình chiếu, chuyển cảnh xfade) hoặc hiệu ứng có khoảng thời gian
  riêng → dựng một lần cho toàn bộ thời lượng.

Snapshot (xem snapshot.py):
{ name, duration, width, height, fps, quality,
  backgrounds: [{path, start, duration, crossfade, img_w, img_h, window_rect, motion}],
  effects: [{kind, intensity, opacity, region, rects, start, duration, seed}],
  lighting: [{kind: lightning|fire_glow|neon_flicker|lamp_breath, strength, region, rects, seed}],
  countdown: {enabled, seconds, format, font, size, position, x, y, color, glow, bg_opacity},
  logo: {enabled, text, tagline, show_tagline, color, size, position, opacity, image, image_width},
  texts: [{text, start, duration, font, size, color, position, x, y, opacity}],
  music: [{path, start, duration, in_point, out_point, volume, loop, fade_in, fade_out, crossfade_loop}],
  sounds: [{kind, path, volume, start, duration}],
  master: {volume, eq_low, eq_mid, eq_high, reverb, compressor, normalize, fade_in, fade_out},
  video_fade: {in, out} }
"""
import math
import os
from dataclasses import dataclass, field
from pathlib import Path

from ..config import FFMPEG
from . import audio as A
from . import effects as E

FONT_CANDIDATES = {
    "sans": ["/usr/share/fonts/opentype/inter/Inter-Bold.otf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"],
    "display": ["/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"],
    "mono": ["/usr/share/fonts/truetype/jetbrains-mono/JetBrainsMono-Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"],
    "serif": ["/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"],
}
QUALITY = {"fast": ("veryfast", 0), "balanced": ("faster", -1), "high": ("medium", -2)}
POSITIONS = ("top_left", "top_center", "top_right", "center", "bottom_left", "bottom_center", "bottom_right", "custom")


def font_path(name: str) -> str:
    if name and os.path.isfile(name):
        return name
    env = os.environ.get("LOFI_FONT_" + (name or "sans").upper())
    if env and os.path.isfile(env):
        return env
    for p in FONT_CANDIDATES.get(name or "sans", []) + FONT_CANDIDATES["sans"]:
        if os.path.isfile(p):
            return p
    raise RuntimeError("Không tìm thấy font. Đặt biến LOFI_FONT_SANS trỏ tới file .ttf/.otf")


def hexcolor(c: str, default: str = "FFFFFF") -> str:
    c = (c or "").lstrip("#")
    if len(c) == 3:
        c = "".join(ch * 2 for ch in c)
    if len(c) != 6 or any(ch not in "0123456789abcdefABCDEF" for ch in c):
        c = default
    return "0x" + c.upper()


def num(v, default: float, lo: float | None = None, hi: float | None = None) -> float:
    try:
        x = float(v)
        if math.isnan(x) or math.isinf(x):
            x = default
    except (TypeError, ValueError):
        x = default
    if lo is not None:
        x = max(lo, x)
    if hi is not None:
        x = min(hi, x)
    return x


def crf_for(w: int, h: int, quality: str) -> int:
    px = w * h
    base = 23 if px >= 3840 * 2160 else 21 if px >= 2560 * 1440 else 20 if px >= 1920 * 1080 else 21
    return base + QUALITY.get(quality, QUALITY["fast"])[1]


def place(pos: str, x: float, y: float, margin: float = 0.04) -> tuple[str, str]:
    """Biểu thức x/y cho drawtext/overlay (w,h = khung; tw,th = chữ hoặc overlay_w/h)."""
    m = f"h*{margin}"
    table = {
        "top_left": (m, m), "top_center": ("(w-tw)/2", m), "top_right": (f"w-tw-{m}", m),
        "center": ("(w-tw)/2", "(h-th)/2"),
        "bottom_left": (m, f"h-th-{m}"), "bottom_center": ("(w-tw)/2", f"h-th-{m}"), "bottom_right": (f"w-tw-{m}", f"h-th-{m}"),
    }
    if pos in table:
        return table[pos]
    return (f"w*{num(x, 0.5, 0, 1):.4f}-tw/2", f"h*{num(y, 0.5, 0, 1):.4f}-th/2")


@dataclass
class Graph:
    inputs: list = field(default_factory=list)  # mỗi phần tử là list tham số trước -i và đường dẫn
    lines: list = field(default_factory=list)
    n: int = 0
    notes: list = field(default_factory=list)

    def inp(self, path: str, pre: list | None = None) -> int:
        self.inputs.append((pre or []) + ["-i", path])
        return len(self.inputs) - 1

    def lab(self, p: str = "x") -> str:
        self.n += 1
        return f"{p}{self.n}"

    def add(self, s: str):
        self.lines.append(s)

    def args(self) -> list:
        out = []
        for a in self.inputs:
            out += a
        return out


class Job:
    """Thư mục làm việc của một lần render (file chữ cho drawtext, script filter)."""

    def __init__(self, workdir: str):
        self.dir = Path(workdir)
        self.dir.mkdir(parents=True, exist_ok=True)
        self.k = 0

    def textfile(self, text: str) -> str:
        self.k += 1
        p = self.dir / f"t{self.k}.txt"
        p.write_text(text, encoding="utf-8")
        return str(p)


def esc_path(p: str) -> str:
    """Escape đường dẫn để đặt trong tham số filter (dấu : \\ ' ,)."""
    return p.replace("\\", "/").replace(":", "\\:").replace("'", "\\'").replace(",", "\\,")


# ---------------------------------------------------------------- hình

def resolve_rects(snap: dict, item: dict) -> list | None:
    """Vùng áp hiệu ứng theo toạ độ khung xuất. None = toàn khung."""
    W, H = snap["width"], snap["height"]
    region = item.get("region") or "window"
    if region == "full":
        return None
    bg = (snap.get("backgrounds") or [{}])[0]
    iw, ih = bg.get("img_w") or W, bg.get("img_h") or H
    if region == "custom" and item.get("rects"):
        return [E.cover_rect(r, iw, ih, W, H) for r in item["rects"]]
    if region == "window" and bg.get("window_rect"):
        return [E.cover_rect(bg["window_rect"], iw, ih, W, H)]
    if region in ("window", "custom"):
        # Ảnh không có thông tin cửa sổ và người dùng chưa vẽ vùng: chỉ áp phần trên khung, có ghi chú
        return [[0.0, 0.0, 1.0, 0.55]]
    return None


def visual(g: Graph, job: Job, snap: dict, dur: float, timed: bool) -> str:
    """Thêm chuỗi lọc hình vào g; trả nhãn đầu ra (định dạng gbrp). timed=False: bỏ qua start/duration."""
    W, H, fps = snap["width"], snap["height"], snap["fps"]
    L = dur
    bgs = snap.get("backgrounds") or []
    if not bgs:
        raise ValueError("Dự án chưa có ảnh nền (track Background trống)")
    # --- nền
    segs = []
    for i, b in enumerate(bgs):
        d = dur if len(bgs) == 1 else num(b.get("duration"), dur, 1)
        k = g.inp(b["path"])
        lab = g.lab("bg")
        if b.get("motion") == "breathe":
            W2, H2 = int(W * 1.04) // 2 * 2, int(H * 1.04) // 2 * 2
            P = L if len(bgs) == 1 else d
            chain = (f"scale={W2}:{H2}:force_original_aspect_ratio=increase:flags=lanczos,crop={W2}:{H2},format=yuv444p,{still(fps, d)},"
                     f"crop={W}:{H}:x='(iw-ow)/2*(1+0.7*sin(2*PI*t/{P:.3f}))':y='(ih-oh)/2*(1+0.7*cos(2*PI*t/{P:.3f}))'")
        else:
            chain = f"scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H},format=yuv444p,{still(fps, d)}"
        g.add(f"[{k}:v]{chain},setsar=1[{lab}]")
        segs.append((lab, d, num(b.get("crossfade"), 1.5, 0, 10)))
    cur, acc = segs[0][0], segs[0][1]
    for lab, d, xf in segs[1:]:
        out = g.lab("xf")
        xf = min(xf, d / 2, acc / 2) or 0.04
        g.add(f"[{cur}][{lab}]xfade=transition=fade:duration={xf:.3f}:offset={acc - xf:.3f}[{out}]")
        cur, acc = out, acc + d - xf
    if len(segs) > 1 and acc < dur:
        out = g.lab("pad")
        g.add(f"[{cur}]tpad=stop_mode=clone:stop_duration={dur - acc + 1:.3f}[{out}]")
        cur = out
    # --- ánh sáng (eq theo thời gian, tuần hoàn để lặp được)
    for li in snap.get("lighting") or []:
        expr_full, expr_reg = lighting_exprs(li, L if not timed else 96.0)
        rects = resolve_rects(snap, li)
        a, b2 = g.lab("la"), g.lab("lb")
        if rects is None:
            out = g.lab("li")
            g.add(f"[{cur}]eq=brightness='{expr_reg}':eval=frame[{out}]")
            cur = out
            continue
        mk = mask_input(g, snap, rects, dur)
        out = g.lab("li")
        g.add(f"[{cur}]split[{a}][{b2}]")
        fa = f"eq=brightness='{expr_full}':eval=frame," if expr_full != "0" else ""
        g.add(f"[{a}]{fa}format=gbrp[{a}g];[{b2}]eq=brightness='{expr_reg}':eval=frame,format=gbrp[{b2}g]")
        g.add(f"[{a}g][{b2}g][{mk}]maskedmerge,format=yuv444p[{out}]")
        cur = out
    out = g.lab("rgb")
    g.add(f"[{cur}]format=gbrp[{out}]")
    cur = out
    # --- hạt (mưa, giọt nước, tuyết...) trộn screen trong vùng mặt nạ
    for i, fx in enumerate(snap.get("effects") or []):
        kind = fx.get("kind")
        clip = E.particle_loop(kind, W, H, num(fx.get("intensity"), 0.6, 0.05, 1), int(num(fx.get("seed"), i + 1)), fps)
        k = g.inp(clip, ["-stream_loop", "-1", "-t", f"{dur + 1:.3f}"])
        p = g.lab("fx")
        g.add(f"[{k}:v]scale={W}:{H},setsar=1,fps={fps},format=gbrp,trim=duration={dur:.3f},setpts=PTS-STARTPTS[{p}]")
        op = num(fx.get("opacity"), 0.8, 0, 1)
        en = ""
        if timed and (num(fx.get("start"), 0) > 0 or num(fx.get("duration"), dur) < dur):
            s0 = num(fx.get("start"), 0, 0)
            en = f":enable='between(t,{s0:.3f},{s0 + num(fx.get('duration'), dur, 0):.3f})'"
        rects = resolve_rects(snap, fx)
        if rects is None:
            out = g.lab("fo")
            g.add(f"[{cur}][{p}]blend=all_mode=screen:all_opacity={op:.3f}{en}[{out}]")
        else:
            mk = mask_input(g, snap, rects, dur)
            b1, b2, sc, out = g.lab("b"), g.lab("b"), g.lab("sc"), g.lab("fo")
            g.add(f"[{cur}]split[{b1}][{b2}]")
            g.add(f"[{b1}][{p}]blend=all_mode=screen:all_opacity={op:.3f}{en}[{sc}]")
            g.add(f"[{b2}][{sc}][{mk}]maskedmerge[{out}]")
        cur = out
    # --- logo tĩnh
    cur = add_logo(g, job, snap, cur, dur)
    return cur


def still(fps: int, dur: float) -> str:
    """Biến 1 ảnh tĩnh (đã co giãn) thành luồng khung hình: chỉ giải mã + co giãn MỘT lần."""
    return f"loop=loop=-1:size=1:start=0,settb=1/{fps},setpts=N,trim=duration={dur:.3f}"


def mask_input(g: Graph, snap: dict, rects: list, dur: float) -> str:
    W, H, fps = snap["width"], snap["height"], snap["fps"]
    k = g.inp(E.region_mask(W, H, rects))
    lab = g.lab("mk")
    g.add(f"[{k}:v]format=gbrp,{still(fps, dur)}[{lab}]")
    return lab


def lighting_exprs(li: dict, L: float) -> tuple[str, str]:
    """(biểu thức cho toàn khung, biểu thức cho vùng). Mọi dao động có chu kỳ chia hết L."""
    kind = li.get("kind")
    s = num(li.get("strength"), 0.6, 0, 1.5)
    if kind == "lightning":
        sched = E.storm_schedule(int(num(li.get("seed"), 1)), period=L)
        e = E.flash_expr(sched, 0.55 * s)
        return (f"({e})*0.35", e)
    if kind == "fire_glow":
        P = 8.0
        e = f"{0.06 * s:.3f}*(sin(2*PI*t*3/{P})*0.5+sin(2*PI*t*7/{P}+1.3)*0.3+sin(2*PI*t*13/{P}+0.4)*0.2)+{0.03 * s:.3f}"
        return ("0", e)
    if kind == "neon_flicker":
        P = 8.0
        m = f"mod(t,{P})"
        e = f"-{0.35 * s:.3f}*(between({m},1.20,1.28)+between({m},1.40,1.46)+between({m},5.10,5.16))"
        return ("0", e)
    if kind == "lamp_breath":
        P = 8.0
        return ("0", f"{0.05 * s:.3f}*sin(2*PI*t/{P})")
    raise ValueError(f"Hiệu ứng ánh sáng không hỗ trợ: {kind}")


def glow_text(cur: str, g: Graph, textfile: str, font: str, size: int, color: str, x: str, y: str,
              opacity: float = 1.0, glow: float = 0.0, box: float = 0.0, enable: str = "") -> str:
    """Chữ có quầng sáng giả lập bằng 2 lớp viền mờ (rẻ hơn làm mờ Gauss mỗi khung)."""
    parts = []
    base = f"fontfile='{esc_path(font)}':textfile='{esc_path(textfile)}':fontsize={size}:x={x}:y={y}{enable}"
    if box > 0:
        pad = max(4, size // 3)
        parts.append(f"drawtext={base}:fontcolor={color}@0:box=1:boxcolor=0x000000@{box:.2f}:boxborderw={pad}")
    if glow > 0:
        parts.append(f"drawtext={base}:fontcolor={color}@{0.05 * glow:.3f}:borderw={max(2, int(size * 0.16))}:bordercolor={color}@{0.10 * glow:.3f}")
        parts.append(f"drawtext={base}:fontcolor={color}@{0.10 * glow:.3f}:borderw={max(1, int(size * 0.07))}:bordercolor={color}@{0.28 * glow:.3f}")
    parts.append(f"drawtext={base}:fontcolor={color}@{opacity:.3f}")
    out = g.lab("tx")
    g.add(f"[{cur}]" + ",".join(parts) + f"[{out}]")
    return out


def add_logo(g: Graph, job: Job, snap: dict, cur: str, dur: float) -> str:
    lg = snap.get("logo") or {}
    if not lg.get("enabled", True):
        return cur
    W, H, fps = snap["width"], snap["height"], snap["fps"]
    pos = lg.get("position") or "top_left"
    op = num(lg.get("opacity"), 0.85, 0, 1)
    if lg.get("image") and os.path.isfile(lg["image"]):
        k = g.inp(lg["image"])
        lw = int(W * num(lg.get("image_width"), 0.08, 0.02, 0.5)) // 2 * 2
        lo, out = g.lab("lg"), g.lab("lo")
        g.add(f"[{k}:v]scale={lw}:-2,format=rgba,colorchannelmixer=aa={op:.3f},{still(fps, dur)}[{lo}]")
        x, y = place(pos, lg.get("x"), lg.get("y"))
        x, y = x.replace("tw", "overlay_w").replace("w-", "main_w-").replace("(w", "(main_w"), y.replace("th", "overlay_h").replace("h-", "main_h-").replace("(h", "(main_h")
        x, y = x.replace("h*", "main_h*").replace("w*", "main_w*"), y.replace("h*", "main_h*").replace("w*", "main_w*")
        g.add(f"[{cur}][{lo}]overlay=x={x}:y={y}:format=gbrp[{out}]")
        return out
    text = (lg.get("text") or "huyenit").strip()[:40]
    size = int(H * num(lg.get("size"), 0.034, 0.01, 0.2))
    color = hexcolor(lg.get("color"), "B98CFF")
    font = font_path(lg.get("font") or "display")
    x, y = place(pos, lg.get("x"), lg.get("y"), 0.035)
    cur = glow_text(cur, g, job.textfile(text), font, size, color, x, y, op, glow=num(lg.get("glow"), 1.0, 0, 2))
    if lg.get("show_tagline", True):
        tag = (lg.get("tagline") or "CODE • CREATE • INSPIRE").strip()[:60]
        ts = max(8, int(size * 0.34))
        tag_sp = " ".join(tag)  # giãn chữ
        # đặt dưới logo, cùng mép
        ty = f"({y})+{int(size * 1.25)}" if "th" not in y else y.replace("h-th-", f"h-th-{int(size * 0.0)}-")
        if pos.startswith("bottom"):
            # logo ở dưới: tagline nằm trên dòng logo → đặt tagline thấp hơn, đẩy logo lên bằng margin đã có
            ty = f"h-th-h*0.035+{int(size * 0.1)}"
        cur = glow_text(cur, g, job.textfile(tag_sp), font_path("sans"), ts, hexcolor(lg.get("tagline_color"), "C9B8FF"),
                        x.replace("tw", "0") if pos.endswith("left") else x, ty, op * 0.75, glow=0.4)
    return cur


def final_video(g: Graph, job: Job, snap: dict, cur: str) -> str:
    """Các lớp phụ thuộc thời gian tuyệt đối: chữ có hẹn giờ, đồng hồ đếm ngược, mờ vào/ra."""
    D, H = snap["duration"], snap["height"]
    for t in snap.get("texts") or []:
        if not (t.get("text") or "").strip():
            continue
        s0 = num(t.get("start"), 0, 0)
        d = num(t.get("duration"), D, 0.1)
        x, y = place(t.get("position") or "center", t.get("x"), t.get("y"))
        cur = glow_text(cur, g, job.textfile(t["text"][:300]), font_path(t.get("font") or "sans"),
                        int(H * num(t.get("size"), 0.05, 0.01, 0.3)), hexcolor(t.get("color"), "F4F4FF"), x, y,
                        num(t.get("opacity"), 1, 0, 1), glow=num(t.get("glow"), 0.5, 0, 2),
                        enable=f":enable='between(t,{s0:.3f},{s0 + d:.3f})'")
    cd = snap.get("countdown") or {}
    if cd.get("enabled"):
        secs = num(cd.get("seconds"), D, 1, 360000)
        r = f"max(0,{secs:.3f}-t)"
        if (cd.get("format") or "HH:MM:SS") == "MM:SS":
            txt = f"%{{eif:trunc({r}/60):d:2}}:%{{eif:mod(trunc({r}),60):d:2}}"
        else:
            txt = f"%{{eif:trunc({r}/3600):d:2}}:%{{eif:mod(trunc({r}/60),60):d:2}}:%{{eif:mod(trunc({r}),60):d:2}}"
        x, y = place(cd.get("position") or "bottom_right", cd.get("x"), cd.get("y"))
        cur = glow_text(cur, g, job.textfile(txt), font_path(cd.get("font") or "mono"),
                        int(H * num(cd.get("size"), 0.05, 0.01, 0.4)), hexcolor(cd.get("color"), "E9DDFF"), x, y,
                        num(cd.get("opacity"), 0.95, 0, 1), glow=num(cd.get("glow"), 1.0, 0, 2), box=num(cd.get("bg_opacity"), 0.0, 0, 1))
    vf = snap.get("video_fade") or {}
    fi, fo = num(vf.get("in"), 2, 0, 30), num(vf.get("out"), 3, 0, 30)
    chain = []
    if fi > 0:
        chain.append(f"fade=t=in:st=0:d={fi:.3f}")
    if fo > 0 and D > fo:
        chain.append(f"fade=t=out:st={D - fo:.3f}:d={fo:.3f}")
    chain.append("format=yuv420p")
    out = g.lab("vout")
    g.add(f"[{cur}]" + ",".join(chain) + f"[{out}]")
    return out


# ---------------------------------------------------------------- âm thanh

def audio_graph(g: Graph, snap: dict) -> str:
    D = snap["duration"]
    fmt = f"aresample={A.SR},aformat=sample_fmts=fltp:channel_layouts=stereo"
    parts = []
    for m in snap.get("music") or []:
        if not m.get("path") or not os.path.isfile(m["path"]):
            g.notes.append(f"Bỏ qua nhạc thiếu file: {m.get('path')}")
            continue
        s0 = num(m.get("start"), 0, 0)
        if s0 >= D:
            continue
        d = min(num(m.get("duration"), D - s0, 0.1), D - s0)
        src_dur = num(m.get("src_duration"), 0, 0)
        a = num(m.get("in_point"), 0, 0)
        b = num(m.get("out_point"), src_dur or 0, 0) or src_dur
        if m.get("loop", True) and b - a > 6:
            path = A.seamless(m["path"], a, b, xf=num(m.get("crossfade_loop"), 2.0, 0, 8))
            k = g.inp(path, ["-stream_loop", "-1"])
        else:
            k = g.inp(m["path"], ["-ss", f"{a:.3f}"])
        lab = g.lab("mu")
        fi, fo = num(m.get("fade_in"), 2, 0, 60), num(m.get("fade_out"), 3, 0, 60)
        ch = [fmt, f"atrim=duration={d:.3f}", "asetpts=PTS-STARTPTS"]
        if fi > 0:
            ch.append(f"afade=t=in:d={min(fi, d / 2):.3f}")
        if fo > 0:
            ch.append(f"afade=t=out:st={max(0, d - fo):.3f}:d={min(fo, d):.3f}")
        ch.append(f"volume={num(m.get('volume'), 1, 0, 4):.3f}")
        if s0 > 0:
            ch.append(f"adelay={int(s0 * 1000)}:all=1")
        g.add(f"[{k}:a]" + ",".join(ch) + f"[{lab}]")
        parts.append(lab)
    sched = None
    for li in snap.get("lighting") or []:
        if li.get("kind") == "lightning":
            sched = E.storm_schedule(int(num(li.get("seed"), 1)), period=num(snap.get("loop_period"), 96))
    for sd in snap.get("sounds") or []:
        kind = sd.get("kind")
        s0 = num(sd.get("start"), 0, 0)
        if s0 >= D:
            continue
        d = min(num(sd.get("duration"), D - s0, 0.1), D - s0)
        vol = num(sd.get("volume"), 0.6, 0, 4)
        lab = g.lab("sf")
        if kind == "thunder":
            if not sched:
                sched = E.storm_schedule(int(num(sd.get("seed"), 1)), period=num(snap.get("loop_period"), 96))
            # tiếng sấm tính theo thời gian tuyệt đối của video → nguồn lavfi có t bắt đầu từ 0
            src = A.thunder_graph(D, E.thunder_expr(sched), int(num(sd.get("seed"), 3)), vol)
            g.add(f"{src},{fmt},atrim={s0:.3f}:{s0 + d:.3f},adelay={int(s0 * 1000)}:all=1[{lab}]" if s0 > 0
                  else f"{src},{fmt},atrim=duration={d:.3f}[{lab}]")
            parts.append(lab)
            continue
        if kind == "file":
            if not sd.get("path") or not os.path.isfile(sd["path"]):
                g.notes.append(f"Bỏ qua hiệu ứng âm thanh thiếu file: {sd.get('path')}")
                continue
            dd = num(sd.get("src_duration"), 0, 0)
            path = A.seamless(sd["path"], 0, dd, xf=1.5) if dd > 6 else sd["path"]
        else:
            path = A.ambience(kind, int(num(sd.get("seed"), 7)))
        k = g.inp(path, ["-stream_loop", "-1"])
        ch = [fmt, f"atrim=duration={d:.3f}", "asetpts=PTS-STARTPTS", f"afade=t=in:d={min(3, d / 2):.3f}",
              f"afade=t=out:st={max(0, d - 3):.3f}:d={min(3, d):.3f}", f"volume={vol:.3f}"]
        if s0 > 0:
            ch.append(f"adelay={int(s0 * 1000)}:all=1")
        g.add(f"[{k}:a]" + ",".join(ch) + f"[{lab}]")
        parts.append(lab)
    out = g.lab("aout")
    if not parts:
        g.add(f"anullsrc=r={A.SR}:cl=stereo,atrim=duration={D:.3f}[{out}]")
        return out
    ms = snap.get("master") or {}
    mix = g.lab("mix")
    if len(parts) == 1:
        g.add(f"[{parts[0]}]anull[{mix}]")
    else:
        g.add("".join(f"[{p}]" for p in parts) + f"amix=inputs={len(parts)}:normalize=0:dropout_transition=0:duration=longest[{mix}]")
    ch = []
    lo, mid, hi = num(ms.get("eq_low"), 0, -12, 12), num(ms.get("eq_mid"), 0, -12, 12), num(ms.get("eq_high"), 0, -12, 12)
    if lo:
        ch.append(f"bass=g={lo:.1f}:f=110")
    if mid:
        ch.append(f"equalizer=f=1000:t=q:w=0.9:g={mid:.1f}")
    if hi:
        ch.append(f"treble=g={hi:.1f}:f=6000")
    rv = num(ms.get("reverb"), 0, 0, 1)
    if rv > 0:
        ch.append(f"aecho=0.8:0.88:43|79|113:{0.32 * rv:.3f}|{0.24 * rv:.3f}|{0.16 * rv:.3f}")
    if ms.get("compressor", True):
        ch.append("acompressor=threshold=0.125:ratio=3:attack=20:release=250:makeup=1.4")
    ch.append(f"volume={num(ms.get('volume'), 1, 0, 4):.3f}")
    if ms.get("normalize", True):
        ch.append("loudnorm=I=-14:TP=-1.5:LRA=11")
    ch.append(f"aresample={A.SR}")
    fi, fo = num(ms.get("fade_in"), 2, 0, 30), num(ms.get("fade_out"), 4, 0, 30)
    ch.append(f"atrim=duration={D:.3f}")
    if fi > 0:
        ch.append(f"afade=t=in:d={fi:.3f}")
    if fo > 0 and D > fo:
        ch.append(f"afade=t=out:st={D - fo:.3f}:d={fo:.3f}")
    g.add(f"[{mix}]" + ",".join(ch) + f"[{out}]")
    return out


# ---------------------------------------------------------------- lệnh

def loop_eligible(snap: dict) -> bool:
    D = snap["duration"]
    if len(snap.get("backgrounds") or []) != 1:
        return False
    for fx in snap.get("effects") or []:
        if num(fx.get("start"), 0) > 0.01 or num(fx.get("duration"), D) < D - 0.01:
            return False
    return True


def loop_period(snap: dict) -> float:
    if any(li.get("kind") == "lightning" for li in snap.get("lighting") or []):
        return 96.0
    if (snap.get("backgrounds") or [{}])[0].get("motion") == "breathe":
        return 24.0
    return 8.0


def encode_args(snap: dict, crf: int | None = None, preset: str | None = None) -> list:
    W, H, fps = snap["width"], snap["height"], snap["fps"]
    q = snap.get("quality") or "fast"
    return ["-c:v", "libx264", "-preset", preset or QUALITY.get(q, QUALITY["fast"])[0],
            "-crf", str(crf if crf is not None else crf_for(W, H, q)), "-pix_fmt", "yuv420p",
            "-r", str(fps), "-g", str(fps * 2)]


def build(snap: dict, workdir: str, output: str) -> list[dict]:
    """Trả danh sách bước [{cmd, duration, weight, label, out}] để worker chạy lần lượt."""
    job = Job(workdir)
    D = float(snap["duration"])
    steps = []
    if loop_eligible(snap) and D > loop_period(snap) * 1.5:
        L = loop_period(snap)
        snap = dict(snap, loop_period=L)
        g1 = Graph()
        v = visual(g1, job, snap, L, timed=False)
        g1.add(f"[{v}]format=yuv444p[vl]")
        s1 = Path(workdir) / "pass1.txt"
        s1.write_text(";\n".join(g1.lines), encoding="utf-8")
        loop_file = str(Path(workdir) / "loop.mp4")
        cmd1 = [FFMPEG, "-y", "-hide_banner", "-nostats", "-progress", "pipe:1"] + g1.args() + [
            "-filter_complex_script", str(s1), "-map", "[vl]", "-t", f"{L:.3f}",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "12", "-pix_fmt", "yuv444p", "-r", str(snap["fps"]),
            "-g", str(snap["fps"]), "-an", loop_file]
        steps.append({"cmd": cmd1, "duration": L, "weight": min(0.25, L / (L + D) * 6), "label": "Dựng đoạn hình lặp", "out": loop_file, "notes": g1.notes})
        g2 = Graph()
        k = g2.inp(loop_file, ["-stream_loop", "-1"])
        g2.add(f"[{k}:v]setpts=N/{snap['fps']}/TB,format=gbrp[base]")
        v = final_video(g2, job, snap, "base")
        a = audio_graph(g2, snap)
    else:
        snap = dict(snap, loop_period=96.0)
        g2 = Graph()
        v = visual(g2, job, snap, D, timed=True)
        v = final_video(g2, job, snap, v)
        a = audio_graph(g2, snap)
    s2 = Path(workdir) / "pass2.txt"
    s2.write_text(";\n".join(g2.lines), encoding="utf-8")
    cmd2 = [FFMPEG, "-y", "-hide_banner", "-nostats", "-progress", "pipe:1"] + g2.args() + [
        "-filter_complex_script", str(s2), "-map", f"[{v}]", "-map", f"[{a}]", "-t", f"{D:.3f}"] + encode_args(snap) + [
        "-c:a", "aac", "-b:a", "192k", "-ar", str(A.SR), "-movflags", "+faststart",
        "-metadata", f"title={snap.get('name', 'huyenit lofi')}", "-metadata", "comment=Made with HUYENIT Chill Lofi Video Studio",
        output]
    steps.append({"cmd": cmd2, "duration": D, "weight": 1.0 - (steps[0]["weight"] if steps else 0), "label": "Xuất video", "out": output, "notes": g2.notes})
    return steps
