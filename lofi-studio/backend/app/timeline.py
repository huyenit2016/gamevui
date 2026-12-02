"""Timeline mặc định (9 track), preset xuất và chuyển dự án → snapshot để render."""
from sqlalchemy.orm import Session

from . import models as M

PRESETS = {
    "preview": {"label": "Xem thử 640×360", "width": 640, "height": 360, "fps": 30, "quality": "fast"},
    "youtube_720p": {"label": "YouTube 720p", "width": 1280, "height": 720, "fps": 30, "quality": "fast"},
    "youtube_1080p": {"label": "YouTube 1080p", "width": 1920, "height": 1080, "fps": 30, "quality": "fast"},
    "youtube_1440p": {"label": "YouTube 1440p (2K)", "width": 2560, "height": 1440, "fps": 30, "quality": "fast"},
    "youtube_4k": {"label": "YouTube 4K", "width": 3840, "height": 2160, "fps": 30, "quality": "fast"},
    "youtube_shorts": {"label": "YouTube Shorts 9:16", "width": 1080, "height": 1920, "fps": 30, "quality": "fast"},
    "tiktok": {"label": "TikTok 9:16", "width": 1080, "height": 1920, "fps": 30, "quality": "fast"},
    "reels": {"label": "Instagram Reels 9:16", "width": 1080, "height": 1920, "fps": 30, "quality": "fast"},
}

TRACKS = [
    ("background", "Background"), ("rain", "Rain Effects"), ("environment", "Environment Effects"),
    ("lighting", "Lighting"), ("text", "Text"), ("countdown", "Countdown"),
    ("music", "Music"), ("rain_sound", "Rain Sound"), ("thunder_sound", "Thunder Sound"),
]

DEFAULT_SETTINGS = {
    "logo": {"enabled": True, "text": "huyenit", "tagline": "CODE • CREATE • INSPIRE", "show_tagline": True,
             "color": "#B98CFF", "size": 0.034, "position": "top_left", "opacity": 0.85, "glow": 1.0, "image": None},
    "master": {"volume": 1.0, "eq_low": 0, "eq_mid": 0, "eq_high": 0, "reverb": 0, "compressor": True, "normalize": True,
               "fade_in": 2, "fade_out": 4},
    "video_fade": {"in": 2, "out": 3},
    "preset": "youtube_1080p", "quality": "fast",
}


def ensure_timeline(db: Session, project: M.Project) -> M.VideoTimeline:
    if project.timeline:
        return project.timeline
    tl = M.VideoTimeline(project_id=project.id, duration=project.duration, settings=dict(DEFAULT_SETTINGS))
    for i, (kind, name) in enumerate(TRACKS):
        tl.tracks.append(M.TimelineTrack(kind=kind, name=name, position=i, settings={}))
    db.add(tl)
    project.timeline = tl
    db.flush()
    return tl


def track(tl: M.VideoTimeline, kind: str) -> M.TimelineTrack:
    for t in tl.tracks:
        if t.kind == kind:
            return t
    raise KeyError(kind)


def merged(base: dict, over: dict | None) -> dict:
    out = {}
    for k, v in base.items():
        out[k] = merged(v, (over or {}).get(k)) if isinstance(v, dict) else (over or {}).get(k, v)
    for k, v in (over or {}).items():
        out.setdefault(k, v)
    return out


def snapshot(db: Session, project: M.Project, preset: str, duration_override: float | None = None) -> dict:
    """Ảnh chụp cấu hình dự án tại thời điểm bấm render (dict thuần, đường dẫn tuyệt đối)."""
    tl = ensure_timeline(db, project)
    st = merged(DEFAULT_SETTINGS, tl.settings)
    P = PRESETS.get(preset) or PRESETS["youtube_1080p"]
    D = float(duration_override or tl.duration or project.duration)
    snap = {"name": project.name, "project_id": project.id, "preset": preset, "duration": D,
            "width": P["width"], "height": P["height"], "fps": P["fps"], "quality": st.get("quality") or P["quality"],
            "backgrounds": [], "effects": [], "lighting": [], "texts": [], "countdown": {"enabled": False},
            "music": [], "sounds": [], "logo": st["logo"], "master": st["master"], "video_fade": st["video_fade"]}
    for tr in tl.tracks:
        if tr.muted:
            continue
        for c in tr.clips:
            cs = c.settings or {}
            if tr.kind == "background":
                img = db.get(M.GeneratedImage, c.asset_id) if c.asset_id else None
                if not img:
                    continue
                snap["backgrounds"].append({"path": img.file_path, "start": c.start, "duration": c.duration,
                                            "crossfade": c.crossfade or 1.5, "img_w": img.width, "img_h": img.height,
                                            "window_rect": (img.meta or {}).get("window_rect"), "motion": cs.get("motion", "none")})
            elif tr.kind in ("rain", "environment"):
                snap["effects"].append({"kind": cs.get("kind", "rain"), "intensity": cs.get("intensity", 0.6),
                                        "opacity": c.opacity, "region": cs.get("region", "window" if tr.kind == "rain" else "full"),
                                        "rects": cs.get("rects"), "start": c.start, "duration": c.duration, "seed": cs.get("seed", 1)})
            elif tr.kind == "lighting":
                snap["lighting"].append({"kind": cs.get("kind", "lightning"), "strength": cs.get("strength", 0.6),
                                         "region": cs.get("region", "window"), "rects": cs.get("rects"), "seed": cs.get("seed", 1)})
            elif tr.kind == "text":
                snap["texts"].append(dict(cs, start=c.start, duration=c.duration, opacity=c.opacity))
            elif tr.kind == "countdown":
                snap["countdown"] = dict(cs, enabled=True, seconds=cs.get("seconds") or D)
            elif tr.kind == "music":
                mt = db.get(M.MusicTrack, c.asset_id) if c.asset_id else None
                if not mt:
                    continue
                snap["music"].append({"path": mt.file_path, "src_duration": mt.duration, "start": c.start, "duration": c.duration,
                                      "in_point": c.in_point, "out_point": cs.get("out_point") or mt.duration,
                                      "volume": c.volume * tr.volume, "loop": c.loop, "fade_in": cs.get("fade_in", 2),
                                      "fade_out": cs.get("fade_out", 3), "crossfade_loop": cs.get("crossfade_loop", 2)})
            elif tr.kind in ("rain_sound", "thunder_sound"):
                sfx = db.get(M.SoundEffect, c.asset_id) if c.asset_id else None
                kind = (sfx.settings or {}).get("kind") if sfx and sfx.source == "procedural" else ("file" if sfx else cs.get("kind"))
                kind = kind or ("thunder" if tr.kind == "thunder_sound" else "rain")
                snap["sounds"].append({"kind": kind, "path": sfx.file_path if sfx else None,
                                       "src_duration": (sfx.settings or {}).get("duration") if sfx else None,
                                       "volume": c.volume * tr.volume, "start": c.start, "duration": c.duration, "seed": cs.get("seed", 3)})
    return snap
