"""Âm thanh: tạo tiếng môi trường bằng thuật toán (không dùng file có bản quyền) và
làm bản nhạc lặp liền mạch (cắt khoảng lặng + nối đuôi vào đầu bằng crossfade)."""
import hashlib
import json
import os
import subprocess

from ..config import CACHE_DIR, FFMPEG

SR = 48000
AMBIENCE_SECONDS = 60
XF = 3.0  # độ dài đoạn nối khi làm vòng lặp liền mạch

# Công thức nguồn tiếng (lavfi). Mỗi loại là nhiễu đã lọc + điều biến chậm.
AMBIENCE = {
    "rain": ("Mưa (tổng hợp)",
             "anoisesrc=d={d}:c=pink:r={sr}:a=0.55:seed={s},highpass=f=350,lowpass=f=9000,"
             "volume='0.85+0.15*sin(2*PI*t/{d}*3)':eval=frame"),
    "rain_heavy": ("Mưa lớn (tổng hợp)",
                   "anoisesrc=d={d}:c=pink:r={sr}:a=0.8:seed={s},highpass=f=180,lowpass=f=11000,"
                   "volume='0.9+0.1*sin(2*PI*t/{d}*5)':eval=frame"),
    "wind": ("Gió (tổng hợp)",
             "anoisesrc=d={d}:c=pink:r={sr}:a=0.6:seed={s},bandpass=f=500:width_type=q:w=0.7,"
             "volume='0.35+0.3*(0.5+0.5*sin(2*PI*t/{d}*4))*(0.6+0.4*sin(2*PI*t/{d}*7))':eval=frame"),
    "ocean": ("Sóng biển (tổng hợp)",
              "anoisesrc=d={d}:c=brown:r={sr}:a=0.9:seed={s},lowpass=f=1400,"
              "volume='0.15+0.85*pow(0.5+0.5*sin(2*PI*t/{d}*6),3)':eval=frame"),
    "fireplace": ("Lò sưởi (tổng hợp)",
                  "anoisesrc=d={d}:c=brown:r={sr}:a=0.6:seed={s},lowpass=f=500,volume=0.7"),
    "night": ("Đêm yên (tổng hợp)",
              "anoisesrc=d={d}:c=brown:r={sr}:a=0.3:seed={s},lowpass=f=300,volume=0.6"),
}
# lách tách lửa: xung ngẫu nhiên thưa, cộng thêm vào lò sưởi
CRACKLE = "aevalsrc='if(lt(random(0),0.00035),(random(1)*2-1)*0.9,0)':s={sr}:d={d},highpass=f=1200,lowpass=f=6000"


def _key(*parts) -> str:
    return hashlib.sha1(json.dumps(parts, sort_keys=True, default=str).encode()).hexdigest()[:16]


def _run(cmd: list[str]):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError("FFmpeg lỗi: " + r.stderr[-800:])


def ambience(kind: str, seed: int = 7) -> str:
    """File WAV stereo 60 s lặp liền mạch cho loại tiếng môi trường `kind`."""
    if kind not in AMBIENCE:
        raise ValueError(f"Không có tiếng môi trường: {kind}")
    out = CACHE_DIR / f"amb_{kind}_{_key(kind, seed, AMBIENCE_SECONDS, 2)}.wav"
    if out.exists():
        return str(out)
    d = AMBIENCE_SECONDS + XF
    src = AMBIENCE[kind][1].format(d=d, sr=SR, s=seed)
    raw = out.with_suffix(".raw.wav")
    if kind == "fireplace":
        graph = f"{src}[a];{CRACKLE.format(sr=SR, d=d)}[b];[a][b]amix=inputs=2:normalize=0,pan=stereo|c0=c0|c1=c0[o]"
    else:
        graph = f"{src},pan=stereo|c0=c0|c1=c0[o]"
    _run([FFMPEG, "-y", "-loglevel", "error", "-filter_complex", graph, "-map", "[o]", "-ar", str(SR), "-c:a", "pcm_s16le", str(raw)])
    try:
        seamless(str(raw), 0, d, str(out), xf=XF)
    finally:
        raw.unlink(missing_ok=True)
    return str(out)


def seamless(src: str, start: float, end: float, out: str | None = None, xf: float = XF) -> str:
    """Tạo file lặp liền mạch từ đoạn [start, end] của `src`:
    kết quả = [đuôi mờ dần + đầu rõ dần] + thân. Khi phát lặp, cuối thân nối khớp vào đoạn trộn đầu file.
    Độ dài kết quả = (end - start) - xf."""
    L = end - start
    xf = max(0.0, min(xf, L / 3))
    if out is None:
        st = os.stat(src)
        out = str(CACHE_DIR / f"loop_{_key(src, st.st_mtime, st.st_size, round(start, 3), round(end, 3), xf)}.wav")
    if os.path.exists(out):
        return out
    if xf < 0.05:
        _run([FFMPEG, "-y", "-loglevel", "error", "-ss", f"{start}", "-t", f"{L}", "-i", src, "-ac", "2", "-ar", str(SR), "-c:a", "pcm_s16le", out])
        return out
    fmt = f"aresample={SR},aformat=sample_fmts=fltp:channel_layouts=stereo,asetpts=PTS-STARTPTS"
    g = (f"[0:a]{fmt},afade=t=in:d={xf}:curve=qsin[h];[1:a]{fmt},afade=t=out:d={xf}:curve=qsin[t];"
         f"[2:a]{fmt}[b];[h][t]amix=inputs=2:normalize=0:duration=longest[m];[m][b]concat=n=2:v=0:a=1[o]")
    _run([FFMPEG, "-y", "-loglevel", "error",
          "-ss", f"{start}", "-t", f"{xf}", "-i", src,
          "-ss", f"{end - xf}", "-t", f"{xf}", "-i", src,
          "-ss", f"{start + xf}", "-t", f"{L - 2 * xf}", "-i", src,
          "-filter_complex", g, "-map", "[o]", "-c:a", "pcm_s16le", out])
    return out


def thunder_graph(duration: float, expr: str, seed: int, volume: float) -> str:
    """Nguồn lavfi tiếng sấm dài `duration` giây, đường bao `expr` khớp lịch chớp."""
    rumble = (f"anoisesrc=d={duration:.3f}:c=brown:r={SR}:a=1:seed={seed},lowpass=f=140,lowpass=f=140,"
              f"volume='2.2*({expr})':eval=frame")
    return rumble + f",pan=stereo|c0=c0|c1=c0,volume={volume:.3f}"


# Vòng hợp âm cho nhạc demo tổng hợp (tần số Hz). Nhạc do thuật toán tạo → không vướng bản quyền.
PROGRESSIONS = {
    "chill": [[130.81, 164.81, 196.0, 246.94], [110.0, 130.81, 164.81, 196.0], [87.31, 110.0, 130.81, 164.81], [98.0, 123.47, 146.83, 174.61]],
    "sleep": [[87.31, 130.81, 174.61, 220.0], [73.42, 110.0, 146.83, 174.61], [65.41, 98.0, 130.81, 164.81], [73.42, 110.0, 146.83, 196.0]],
    "study": [[146.83, 174.61, 220.0, 261.63], [123.47, 146.83, 185.0, 220.0], [98.0, 123.47, 146.83, 185.0], [110.0, 138.59, 164.81, 196.0]],
}


def synth_lofi(mood: str = "chill", bpm: int = 72, bars: int = 8, seed: int = 1) -> str:
    """Tạo một vòng nhạc lofi đơn giản (pad hợp âm + kick + hi-hat + tiếng đĩa than), lặp liền mạch.
    Chỉ là nhạc demo để thử quy trình; người dùng nên dùng nhạc của mình hoặc nhạc có giấy phép."""
    prog = PROGRESSIONS.get(mood, PROGRESSIONS["chill"])
    beat = 60.0 / bpm
    bar = 4 * beat
    L = bar * bars
    out = CACHE_DIR / f"synth_{_key(mood, bpm, bars, seed, 3)}.wav"
    if out.exists():
        return str(out)
    ci = f"mod(floor(t/{bar:.5f}),4)"
    env = f"(0.35+0.65*exp(-mod(t,{bar:.5f})*0.9))"
    pads = []
    for i, ch in enumerate(prog):
        notes = "+".join(f"sin(2*PI*{f:.2f}*t)+0.3*sin(2*PI*{2 * f:.2f}*t)" for f in ch)
        pads.append(f"eq({ci},{i})*({notes})")
    pad = f"0.045*{env}*(" + "+".join(pads) + ")"
    kt = f"mod(t,{2 * beat:.5f})"
    kick = f"0.55*sin(2*PI*(48+70*exp(-{kt}*30))*{kt})*exp(-{kt}*9)"
    ht = f"mod(t+{beat / 2:.5f},{beat:.5f})"
    hat = f"0.05*(random(0)*2-1)*exp(-{ht}*55)"
    expr = f"{pad}+{kick}+{hat}"
    raw = out.with_suffix(".raw.wav")
    g = (f"aevalsrc='{expr}':s={SR}:d={L:.4f},lowpass=f=3800,tremolo=f=0.25:d=0.15,"
         f"aecho=0.8:0.6:{int(beat * 1000 * 0.75)}:0.18[m];"
         f"anoisesrc=d={L:.4f}:c=brown:r={SR}:a=0.03:seed={seed},highpass=f=900[n];"
         f"aevalsrc='if(lt(random(0),0.00012),(random(1)*2-1)*0.35,0)':s={SR}:d={L:.4f},highpass=f=2000[c];"
         f"[m][n][c]amix=inputs=3:normalize=0,pan=stereo|c0=c0|c1=c0,atrim=duration={L:.4f}[o]")
    _run([FFMPEG, "-y", "-loglevel", "error", "-filter_complex", g, "-map", "[o]", "-c:a", "pcm_s16le", str(raw)])
    raw.replace(out)
    return str(out)
