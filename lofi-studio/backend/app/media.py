"""Đọc thông tin media bằng ffprobe, tạo dạng sóng (đọc luồng, không nạp cả file vào RAM),
phát hiện khoảng lặng đầu/cuối để gợi ý điểm lặp, tạo ảnh thu nhỏ."""
import json
import re
import subprocess
from array import array
from pathlib import Path

from PIL import Image

from .config import FFMPEG, FFPROBE, THUMB_DIR

AUDIO_EXT = {".mp3", ".wav", ".flac", ".m4a", ".ogg", ".aac"}
IMAGE_EXT = {".png", ".jpg", ".jpeg", ".webp"}


def probe(path: str) -> dict:
    r = subprocess.run([FFPROBE, "-v", "error", "-print_format", "json", "-show_format", "-show_streams", path],
                       capture_output=True, text=True)
    if r.returncode != 0:
        raise ValueError("Không đọc được file media: " + r.stderr[-300:])
    data = json.loads(r.stdout or "{}")
    fmt = data.get("format", {})
    out = {"duration": float(fmt.get("duration") or 0), "format": fmt.get("format_name", ""),
           "tags": {k.lower(): v for k, v in (fmt.get("tags") or {}).items()}}
    for s in data.get("streams", []):
        if s.get("codec_type") == "audio" and "sample_rate" not in out:
            out.update(sample_rate=int(s.get("sample_rate") or 0), channels=int(s.get("channels") or 0), audio_codec=s.get("codec_name"))
        if s.get("codec_type") == "video" and "width" not in out:
            out.update(width=int(s.get("width") or 0), height=int(s.get("height") or 0), video_codec=s.get("codec_name"))
    return out


def waveform(path: str, points: int = 600) -> list[float]:
    """Đỉnh biên độ 0..1 chia đều `points` cột. Giải mã mono 4 kHz qua ống, xử lý từng khối."""
    dur = probe(path)["duration"] or 1
    sr = 4000
    per = max(1, int(dur * sr / points))
    proc = subprocess.Popen([FFMPEG, "-v", "error", "-i", path, "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
                            stdout=subprocess.PIPE)
    peaks, rest = [], array("h")
    try:
        while True:
            buf = proc.stdout.read(65536)
            if not buf:
                break
            a = array("h")
            a.frombytes(buf[: len(buf) // 2 * 2])
            rest.extend(a)
            i = 0
            while len(rest) - i >= per:
                seg = rest[i:i + per]
                peaks.append(max(max(seg), -min(seg)) / 32768)
                i += per
            rest = rest[i:]
    finally:
        proc.stdout.close()
        proc.wait()
    if len(rest):
        peaks.append(max(max(rest), -min(rest)) / 32768)
    m = max(peaks) if peaks else 1
    return [round(p / m, 3) if m else 0 for p in peaks[:points]]


def loop_info(path: str, duration: float) -> dict:
    """Khoảng lặng đầu/cuối (< -45 dB, ≥ 0.25 s) → gợi ý in/out để lặp liền mạch."""
    r = subprocess.run([FFMPEG, "-v", "info", "-i", path, "-af", "silencedetect=n=-45dB:d=0.25", "-f", "null", "-"],
                       capture_output=True, text=True)
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", r.stderr)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", r.stderr)]
    lead = ends[0] if starts and starts[0] < 0.05 and ends else 0.0
    tail = 0.0
    if starts and (len(ends) < len(starts) or (ends and ends[-1] >= duration - 0.05)):
        tail = max(0.0, duration - starts[-1])
    in_p, out_p = round(lead, 3), round(duration - tail, 3)
    return {"lead_silence": round(lead, 3), "tail_silence": round(tail, 3), "suggest_in": in_p, "suggest_out": out_p,
            "loopable": (out_p - in_p) > 6, "crossfade": 2.0 if (out_p - in_p) > 20 else 0.5}


def image_thumb(src: str, name: str, size: int = 480) -> str:
    out = THUMB_DIR / f"{name}.webp"
    with Image.open(src) as im:
        im = im.convert("RGB")
        im.thumbnail((size, size))
        im.save(out, "WEBP", quality=82)
    return str(out)


def video_thumb(src: str, name: str, at: float = 3.0) -> str | None:
    out = THUMB_DIR / f"{name}.webp"
    r = subprocess.run([FFMPEG, "-y", "-v", "error", "-ss", f"{at}", "-i", src, "-frames:v", "1", "-vf", "scale=480:-2", str(out)],
                       capture_output=True)
    return str(out) if r.returncode == 0 and out.exists() else None


def safe_ext(filename: str, allowed: set) -> str:
    ext = Path(filename or "").suffix.lower()
    if ext not in allowed:
        raise ValueError(f"Định dạng không hỗ trợ: {ext or '(không có)'}; cho phép {', '.join(sorted(allowed))}")
    return ext
