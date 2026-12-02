"""HUYENIT Chill Lofi Video Studio – API (FastAPI).
Chạy: uvicorn app.main:app --reload --port 8000"""
import io
import os
import random
import shutil
import uuid
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from PIL import Image
from pydantic import BaseModel, Field
from sqlalchemy import or_
from sqlalchemy.orm import Session

from . import media, models as M, prompts as PR
from .config import ASSET_DIR, CORS_ORIGINS, DATA_DIR
from .db import Base, engine, get_db
from .providers import IMAGE_PROVIDERS, VIDEO_PROVIDERS, all_status
from .providers.base import ImageRequest, ProviderUnavailable
from .render import audio as AU
from .render import effects as EF
from .render import worker
from .timeline import DEFAULT_SETTINGS, PRESETS, TRACKS, ensure_timeline, merged, snapshot, track

MUSIC_CATEGORIES = {"chill_lofi": "Chill Lofi", "study": "Study", "sleep": "Sleep", "jazz": "Jazz", "piano": "Piano",
                    "ambient": "Ambient", "rain": "Rain", "nature": "Nature", "custom": "Custom"}
LIGHTING_KINDS = {"lightning": "Tia chớp", "fire_glow": "Ánh lửa lò sưởi", "neon_flicker": "Đèn neon chập chờn", "lamp_breath": "Đèn bàn thở nhẹ"}
EFFECT_LABELS = {"rain": "Mưa", "droplets": "Giọt nước trên kính", "snow": "Tuyết", "dust": "Bụi lơ lửng", "fireflies": "Đom đóm",
                 "leaves": "Lá rơi", "embers": "Tàn lửa", "steam": "Hơi nước / khói", "clouds": "Mây trôi", "shimmer": "Sóng lấp lánh"}
MAX_UPLOAD = 600 * 1024 * 1024


def seed_defaults():
    from .db import SessionLocal
    with SessionLocal() as db:
        if not db.query(M.User).first():
            db.add(M.User(name="Local user"))
        if not db.query(M.SoundEffect).filter(M.SoundEffect.source == "procedural").first():
            for k, (label, _) in AU.AMBIENCE.items():
                db.add(M.SoundEffect(name=label, category="rain" if k.startswith("rain") else k, source="procedural", settings={"kind": k}))
            db.add(M.SoundEffect(name="Sấm xa (tổng hợp, khớp tia chớp)", category="thunder", source="procedural", settings={"kind": "thunder"}))
        for key, p in {**IMAGE_PROVIDERS, **VIDEO_PROVIDERS}.items():
            if not db.query(M.AIProvider).filter_by(key=key).first():
                db.add(M.AIProvider(key=key, kind=p.kind, enabled=True, settings={}))
        if not db.query(M.Template).first():
            for t in TEMPLATES:
                db.add(M.Template(**t))
        db.commit()


TEMPLATES = [
    {"name": "Rainy Night Developer · 1 giờ", "description": "Mưa trong cửa sổ, giọt nước trên kính, chớp xa + sấm, đếm ngược 01:00:00",
     "scene": "rainy_night_developer", "style": "anime_lofi", "duration": 3600,
     "settings": {"effects": [{"track": "rain", "kind": "rain", "intensity": 0.7, "opacity": 0.85, "region": "window"},
                              {"track": "rain", "kind": "droplets", "intensity": 0.5, "opacity": 0.7, "region": "window"},
                              {"track": "environment", "kind": "dust", "intensity": 0.4, "opacity": 0.5, "region": "full"}],
                  "lighting": [{"kind": "lightning", "strength": 0.7, "region": "window"}, {"kind": "lamp_breath", "strength": 0.8, "region": "full"}],
                  "sounds": [{"track": "rain_sound", "kind": "rain", "volume": 0.5}, {"track": "thunder_sound", "kind": "thunder", "volume": 0.8}],
                  "countdown": {"format": "HH:MM:SS", "position": "bottom_right", "size": 0.05, "glow": 1, "bg_opacity": 0.2}}},
    {"name": "Winter Bedroom · tuyết rơi 3 giờ", "description": "Tuyết rơi ngoài cửa sổ, tiếng gió nhẹ, cho giấc ngủ",
     "scene": "winter_bedroom", "style": "cozy_illustration", "duration": 10800,
     "settings": {"effects": [{"track": "environment", "kind": "snow", "intensity": 0.6, "opacity": 0.9, "region": "window"}],
                  "lighting": [{"kind": "lamp_breath", "strength": 0.6, "region": "full"}],
                  "sounds": [{"track": "rain_sound", "kind": "wind", "volume": 0.35}],
                  "countdown": {"format": "HH:MM:SS", "position": "bottom_center", "size": 0.045, "glow": 0.8}}},
    {"name": "Fireplace Room · 2 giờ", "description": "Ánh lửa lập loè, tàn lửa bay, tiếng lò sưởi lách tách",
     "scene": "fireplace_room", "style": "cozy_illustration", "duration": 7200,
     "settings": {"effects": [{"track": "environment", "kind": "embers", "intensity": 0.5, "opacity": 0.8, "region": "full"}],
                  "lighting": [{"kind": "fire_glow", "strength": 1.0, "region": "full"}],
                  "sounds": [{"track": "rain_sound", "kind": "fireplace", "volume": 0.6}],
                  "countdown": {"format": "HH:MM:SS", "position": "top_right", "size": 0.04}}},
    {"name": "Ocean View · ngủ 1 giờ", "description": "Sóng lấp lánh dưới trăng, tiếng sóng biển",
     "scene": "ocean_view_room", "style": "minimal_ambient", "duration": 3600,
     "settings": {"effects": [{"track": "environment", "kind": "shimmer", "intensity": 0.6, "opacity": 0.8, "region": "window"}],
                  "lighting": [], "sounds": [{"track": "rain_sound", "kind": "ocean", "volume": 0.5}],
                  "countdown": {"format": "HH:MM:SS", "position": "bottom_right", "size": 0.04}}},
    {"name": "Cyberpunk Rain · Shorts 60 giây", "description": "Video dọc 9:16 cho Shorts/TikTok, mưa + neon chập chờn",
     "scene": "cyberpunk_bedroom", "style": "cyberpunk_lofi", "duration": 60,
     "settings": {"preset": "youtube_shorts",
                  "effects": [{"track": "rain", "kind": "rain", "intensity": 0.8, "opacity": 0.85, "region": "window"}],
                  "lighting": [{"kind": "neon_flicker", "strength": 0.8, "region": "full"}],
                  "sounds": [{"track": "rain_sound", "kind": "rain_heavy", "volume": 0.5}],
                  "countdown": {"format": "MM:SS", "position": "bottom_center", "size": 0.04}}},
]


@asynccontextmanager
async def lifespan(app):
    Base.metadata.create_all(engine)
    seed_defaults()
    worker.start()
    yield


app = FastAPI(title="HUYENIT Chill Lofi Video Studio", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_methods=["*"], allow_headers=["*"])


def get_or_404(db: Session, model, id_: str):
    obj = db.get(model, id_)
    if not obj or obj.status == "deleted":
        raise HTTPException(404, f"Không tìm thấy {model.__name__} {id_}")
    return obj


def file_url(kind: str, id_: str) -> str:
    return f"/api/files/{kind}/{id_}"


# ------------------------------------------------------------------ serializers

def ser_image(i: M.GeneratedImage) -> dict:
    return {"id": i.id, "provider": i.provider, "prompt": i.prompt, "seed": i.seed, "width": i.width, "height": i.height,
            "favorite": i.favorite, "meta": i.meta or {}, "created_at": i.created_at.isoformat(),
            "url": file_url("image", i.id), "thumb": file_url("image_thumb", i.id)}


def ser_music(t: M.MusicTrack) -> dict:
    return {"id": t.id, "title": t.title, "artist": t.artist, "category": t.category, "license": t.license,
            "duration": t.duration, "sample_rate": t.sample_rate, "channels": t.channels, "favorite": t.favorite,
            "loop_info": t.loop_info or {}, "created_at": t.created_at.isoformat(), "url": file_url("music", t.id)}


def ser_sfx(s: M.SoundEffect) -> dict:
    return {"id": s.id, "name": s.name, "category": s.category, "source": s.source, "settings": s.settings or {},
            "url": file_url("sfx", s.id)}


def ser_clip(c: M.TimelineClip) -> dict:
    return {"id": c.id, "asset_kind": c.asset_kind, "asset_id": c.asset_id, "start": c.start, "duration": c.duration,
            "in_point": c.in_point, "opacity": c.opacity, "volume": c.volume, "loop": c.loop, "crossfade": c.crossfade,
            "settings": c.settings or {}}


def ser_timeline(tl: M.VideoTimeline) -> dict:
    return {"id": tl.id, "duration": tl.duration, "settings": merged(DEFAULT_SETTINGS, tl.settings),
            "tracks": [{"id": t.id, "kind": t.kind, "name": t.name, "position": t.position, "muted": t.muted,
                        "volume": t.volume, "settings": t.settings or {}, "clips": [ser_clip(c) for c in t.clips]}
                       for t in tl.tracks]}


def ser_project(p: M.Project, db: Session, full: bool = False) -> dict:
    d = {"id": p.id, "name": p.name, "scene": p.scene, "style": p.style, "duration": p.duration, "status": p.status,
         "settings": p.settings or {}, "created_at": p.created_at.isoformat(), "updated_at": p.updated_at.isoformat(),
         "thumb": file_url("project_thumb", p.id) if p.thumbnail_path else None}
    renders = db.query(M.VideoRender).filter_by(project_id=p.id).order_by(M.VideoRender.created_at.desc()).all()
    d["renders"] = [ser_render(r) for r in renders if r.status != "deleted"]
    if full:
        d["timeline"] = ser_timeline(ensure_timeline(db, p))
    return d


def ser_job(j: M.RenderJob) -> dict:
    return {"id": j.id, "project_id": j.project_id, "status": j.status, "progress": j.progress, "preset": j.preset,
            "error": j.error, "output": file_url("render_file", j.id) if j.status == "done" else None,
            "duration": (j.snapshot or {}).get("duration"), "width": (j.snapshot or {}).get("width"),
            "height": (j.snapshot or {}).get("height"), "created_at": j.created_at.isoformat(),
            "started_at": j.started_at.isoformat() if j.started_at else None,
            "finished_at": j.finished_at.isoformat() if j.finished_at else None}


def ser_render(r: M.VideoRender) -> dict:
    return {"id": r.id, "project_id": r.project_id, "job_id": r.job_id, "width": r.width, "height": r.height,
            "duration": r.duration, "size_bytes": r.size_bytes, "preset": r.preset, "name": Path(r.file_path).name,
            "created_at": r.created_at.isoformat(), "url": file_url("render", r.id), "thumb": file_url("render_thumb", r.id)}


# ------------------------------------------------------------------ meta

@app.get("/api/health")
def health():
    ok = shutil.which(os.environ.get("FFMPEG_BIN", "ffmpeg")) is not None
    return {"ok": True, "ffmpeg": ok, "data_dir": str(DATA_DIR)}


@app.get("/api/meta")
def meta():
    return {"styles": [{"key": k, "label": v[0]} for k, v in PR.STYLES.items()],
            "scenes": [{"key": k, "label": v[0]} for k, v in PR.SCENES.items()],
            "presets": [{"key": k, **v} for k, v in PRESETS.items()],
            "tracks": [{"kind": k, "name": n} for k, n in TRACKS],
            "effects": [{"key": k, "label": EFFECT_LABELS[k]} for k in EF.PARTICLE_KINDS],
            "lighting": [{"key": k, "label": v} for k, v in LIGHTING_KINDS.items()],
            "ambience": [{"key": k, "label": v[0]} for k, v in AU.AMBIENCE.items()] + [{"key": "thunder", "label": "Sấm (khớp tia chớp)"}],
            "music_categories": [{"key": k, "label": v} for k, v in MUSIC_CATEGORIES.items()],
            "fonts": ["sans", "display", "mono", "serif"],
            "positions": ["top_left", "top_center", "top_right", "center", "bottom_left", "bottom_center", "bottom_right", "custom"],
            "durations": [60, 300, 900, 1800, 3600, 7200, 10800]}


# ------------------------------------------------------------------ projects

class ProjectIn(BaseModel):
    name: str = Field("Dự án lofi mới", max_length=200)
    scene: str = "rainy_night_developer"
    style: str = "anime_lofi"
    duration: float = Field(3600, ge=10, le=36000)
    template_id: str | None = None


class ProjectPatch(BaseModel):
    name: str | None = Field(None, max_length=200)
    scene: str | None = None
    style: str | None = None
    duration: float | None = Field(None, ge=10, le=36000)
    settings: dict | None = None
    status: str | None = None


@app.get("/api/projects")
def list_projects(q: str = "", db: Session = Depends(get_db)):
    qs = db.query(M.Project).filter(M.Project.status != "deleted")
    if q:
        qs = qs.filter(M.Project.name.ilike(f"%{q}%"))
    return [ser_project(p, db) for p in qs.order_by(M.Project.updated_at.desc()).all()]


def apply_template(db: Session, p: M.Project, t: M.Template):
    tl = ensure_timeline(db, p)
    s = t.settings or {}
    D = p.duration
    for e in s.get("effects", []):
        track(tl, e.get("track", "environment")).clips.append(M.TimelineClip(
            asset_kind="effect", start=0, duration=D, opacity=e.get("opacity", 0.8),
            settings={k: e[k] for k in ("kind", "intensity", "region") if k in e}))
    for li in s.get("lighting", []):
        track(tl, "lighting").clips.append(M.TimelineClip(asset_kind="effect", start=0, duration=D, settings=dict(li, seed=random.randint(1, 999))))
    for so in s.get("sounds", []):
        sfx = db.query(M.SoundEffect).filter(M.SoundEffect.source == "procedural").all()
        ref = next((x for x in sfx if (x.settings or {}).get("kind") == so["kind"]), None)
        track(tl, so["track"]).clips.append(M.TimelineClip(asset_kind="sfx", asset_id=ref.id if ref else None, start=0, duration=D,
                                                           volume=so.get("volume", 0.6), settings={"kind": so["kind"]}))
    if s.get("countdown"):
        track(tl, "countdown").clips.append(M.TimelineClip(asset_kind="text", start=0, duration=D, settings=dict(s["countdown"], seconds=D)))
    if s.get("preset"):
        tl.settings = dict(tl.settings or {}, preset=s["preset"])


@app.post("/api/projects")
def create_project(body: ProjectIn, db: Session = Depends(get_db)):
    p = M.Project(name=body.name.strip() or "Dự án lofi", scene=body.scene, style=body.style, duration=body.duration, settings={})
    db.add(p)
    db.flush()
    tl = ensure_timeline(db, p)
    us = db.query(M.UserSettings).first()
    if us and us.settings:
        tl.settings = dict(tl.settings or {}, preset=us.settings.get("default_preset", "youtube_1080p"), quality=us.settings.get("quality", "fast"))
    if body.template_id:
        t = get_or_404(db, M.Template, body.template_id)
        p.scene, p.style = t.scene, t.style
        apply_template(db, p, t)
    db.commit()
    return ser_project(p, db, full=True)


@app.get("/api/projects/{pid}")
def get_project(pid: str, db: Session = Depends(get_db)):
    p = get_or_404(db, M.Project, pid)
    out = ser_project(p, db, full=True)
    db.commit()
    return out


@app.patch("/api/projects/{pid}")
def patch_project(pid: str, body: ProjectPatch, db: Session = Depends(get_db)):
    p = get_or_404(db, M.Project, pid)
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(p, k, v)
    if body.duration:
        tl = ensure_timeline(db, p)
        old = tl.duration
        tl.duration = body.duration
        # clip đang phủ hết thời lượng cũ thì kéo dài theo
        for t in tl.tracks:
            for c in t.clips:
                if c.start <= 0.01 and abs(c.duration - old) < 0.5:
                    c.duration = body.duration
                if t.kind == "countdown" and abs(float((c.settings or {}).get("seconds") or 0) - old) < 0.5:
                    c.settings = dict(c.settings or {}, seconds=body.duration)
    db.commit()
    return ser_project(p, db, full=True)


@app.delete("/api/projects/{pid}")
def delete_project(pid: str, db: Session = Depends(get_db)):
    p = get_or_404(db, M.Project, pid)
    p.status = "deleted"
    db.commit()
    return {"ok": True}


@app.post("/api/projects/{pid}/duplicate")
def duplicate_project(pid: str, db: Session = Depends(get_db)):
    p = get_or_404(db, M.Project, pid)
    tl = ensure_timeline(db, p)
    q = M.Project(name=p.name + " (bản sao)", scene=p.scene, style=p.style, duration=p.duration, settings=dict(p.settings or {}))
    db.add(q)
    db.flush()
    nt = M.VideoTimeline(project_id=q.id, duration=tl.duration, settings=dict(tl.settings or {}))
    for t in tl.tracks:
        tt = M.TimelineTrack(kind=t.kind, name=t.name, position=t.position, muted=t.muted, volume=t.volume, settings=dict(t.settings or {}))
        for c in t.clips:
            tt.clips.append(M.TimelineClip(**{k: getattr(c, k) for k in ("asset_kind", "asset_id", "start", "duration", "in_point",
                                                                          "opacity", "volume", "loop", "crossfade")}, settings=dict(c.settings or {})))
        nt.tracks.append(tt)
    db.add(nt)
    db.commit()
    return ser_project(q, db, full=True)


class ClipIn(BaseModel):
    id: str | None = None
    asset_kind: str = ""
    asset_id: str | None = None
    start: float = Field(0, ge=0)
    duration: float = Field(10, gt=0)
    in_point: float = Field(0, ge=0)
    opacity: float = Field(1, ge=0, le=1)
    volume: float = Field(1, ge=0, le=4)
    loop: bool = True
    crossfade: float = Field(0, ge=0, le=30)
    settings: dict = {}


class TrackIn(BaseModel):
    id: str | None = None
    kind: str
    muted: bool = False
    volume: float = Field(1, ge=0, le=4)
    settings: dict = {}
    clips: list[ClipIn] = []


class TimelineIn(BaseModel):
    duration: float | None = Field(None, ge=10, le=36000)
    settings: dict | None = None
    tracks: list[TrackIn] | None = None


@app.put("/api/projects/{pid}/timeline")
def save_timeline(pid: str, body: TimelineIn, db: Session = Depends(get_db)):
    """Lưu toàn bộ timeline (thay danh sách clip của từng track gửi lên)."""
    p = get_or_404(db, M.Project, pid)
    tl = ensure_timeline(db, p)
    if body.duration:
        tl.duration = p.duration = body.duration
    if body.settings is not None:
        tl.settings = merged(DEFAULT_SETTINGS, body.settings)
    for ti in body.tracks or []:
        try:
            t = track(tl, ti.kind)
        except KeyError:
            raise HTTPException(400, f"Track không hợp lệ: {ti.kind}")
        t.muted, t.volume, t.settings = ti.muted, ti.volume, ti.settings
        keep = {c.id: c for c in t.clips}
        t.clips.clear()
        db.flush()
        for ci in ti.clips:
            data = ci.model_dump(exclude={"id"})
            if t.kind in ("rain", "environment") and (data["settings"].get("kind") not in EF.PARTICLE_KINDS):
                raise HTTPException(400, f"Hiệu ứng không hỗ trợ: {data['settings'].get('kind')}")
            if t.kind == "lighting" and data["settings"].get("kind") not in LIGHTING_KINDS:
                raise HTTPException(400, f"Ánh sáng không hỗ trợ: {data['settings'].get('kind')}")
            t.clips.append(M.TimelineClip(id=ci.id if ci.id in keep else str(uuid.uuid4()), **data))
    db.commit()
    db.refresh(tl)
    return ser_timeline(tl)


# ------------------------------------------------------------------ prompts & images

class PromptGenIn(BaseModel):
    style: str = "anime_lofi"
    scene: str = "rainy_night_developer"
    count: int = Field(4, ge=4, le=8)
    seed: int | None = None
    aspect: str = "16:9"
    lighting: str = "mixed"
    camera: str | None = None
    extra: str = Field("", max_length=600)
    save: bool = True


@app.post("/api/prompts/generate")
def prompts_generate(body: PromptGenIn, db: Session = Depends(get_db)):
    if body.style not in PR.STYLES or body.scene not in PR.SCENES:
        raise HTTPException(400, "Style hoặc scene không hợp lệ")
    items = PR.generate_prompts(body.style, body.scene, body.count, body.seed, body.aspect, body.lighting, body.camera, body.extra)
    if body.save:
        for it in items:
            row = M.ImagePrompt(style=body.style, scene=body.scene, text=it["prompt"], negative=it["negative"],
                                settings={"aspect": body.aspect, "lighting": body.lighting, "camera": it["camera"]})
            db.add(row)
            db.flush()
            it["id"] = row.id
        db.commit()
    return items


class RefineIn(BaseModel):
    prompt: str = Field(..., max_length=4000)
    instruction: str = Field(..., max_length=600)


@app.post("/api/prompts/refine")
def prompts_refine(body: RefineIn):
    return {"prompt": PR.refine_prompt(body.prompt, body.instruction),
            "note": "Trợ lý gợi ý theo luật từ khoá (chạy cục bộ, không gọi AI)."}


ASPECTS = {"16:9": (1920, 1080), "9:16": (1080, 1920), "1:1": (1440, 1440)}
QUALITY_SCALE = {"draft": 0.5, "standard": 1.0, "high": 1.0, "ultra": 2.0}


class ImageGenIn(BaseModel):
    provider: str = "procedural"
    prompts: list[str] = Field(..., min_length=1, max_length=8)
    prompt_ids: list[str] | None = None
    negative: str = ""
    aspect: str = "16:9"
    quality: str = "standard"
    seed: int | None = None
    scene: str = "rainy_night_developer"
    style: str = "anime_lofi"
    project_id: str | None = None


def save_png(png: bytes, name: str) -> tuple[str, int, int]:
    path = ASSET_DIR / f"{name}.png"
    with Image.open(io.BytesIO(png)) as im:
        im = im.convert("RGB")
        im.save(path, "PNG", optimize=False)
        return str(path), im.width, im.height


@app.post("/api/images/generate")
def images_generate(body: ImageGenIn, db: Session = Depends(get_db)):
    prov = IMAGE_PROVIDERS.get(body.provider)
    if not prov:
        raise HTTPException(400, f"Nhà cung cấp không tồn tại: {body.provider}")
    row = db.query(M.AIProvider).filter_by(key=body.provider).first()
    if row and not row.enabled:
        raise HTTPException(400, f"{prov.label} đang bị tắt trong trang AI Providers")
    st = prov.status()
    if not st.get("available"):
        raise HTTPException(503, f"{prov.label} chưa sẵn sàng: {st.get('message')}")
    w, h = ASPECTS.get(body.aspect, ASPECTS["16:9"])
    k = QUALITY_SCALE.get(body.quality, 1.0)
    w, h = int(w * k) // 8 * 8, int(h * k) // 8 * 8
    out = []
    base_seed = body.seed if body.seed is not None else random.randint(1, 2_000_000_000)
    for i, ptxt in enumerate(body.prompts):
        seed = base_seed + i * 101
        try:
            res = prov.generate(ImageRequest(prompt=ptxt, negative=body.negative or PR.NEGATIVE, width=w, height=h, seed=seed,
                                             scene=body.scene, style=body.style, quality=body.quality))
        except ProviderUnavailable as e:
            raise HTTPException(503, str(e))
        iid = str(uuid.uuid4())
        path, iw, ih = save_png(res.png_bytes, iid)
        thumb = media.image_thumb(path, f"img_{iid}")
        pid = (body.prompt_ids or [None] * 8)[i] if body.prompt_ids and i < len(body.prompt_ids) else None
        img = M.GeneratedImage(id=iid, prompt_id=pid, provider=body.provider, prompt=ptxt, seed=seed, width=iw, height=ih,
                               file_path=path, thumb_path=thumb, meta=dict(res.meta, scene=body.scene, style=body.style, aspect=body.aspect))
        db.add(img)
        if body.project_id:
            db.add(M.ProjectAsset(project_id=body.project_id, kind="image", ref_id=iid))
        out.append(img)
    db.commit()
    return [ser_image(i) for i in out]


@app.get("/api/images")
def list_images(favorite: bool | None = None, project_id: str | None = None, db: Session = Depends(get_db)):
    qs = db.query(M.GeneratedImage).filter(M.GeneratedImage.status != "deleted")
    if favorite is not None:
        qs = qs.filter(M.GeneratedImage.favorite == favorite)
    if project_id:
        ids = [a.ref_id for a in db.query(M.ProjectAsset).filter_by(project_id=project_id, kind="image")]
        qs = qs.filter(M.GeneratedImage.id.in_(ids))
    return [ser_image(i) for i in qs.order_by(M.GeneratedImage.created_at.desc()).limit(500)]


class ImagePatch(BaseModel):
    favorite: bool | None = None
    window_rect: list[float] | None = Field(None, min_length=4, max_length=4)


@app.patch("/api/images/{iid}")
def patch_image(iid: str, body: ImagePatch, db: Session = Depends(get_db)):
    img = get_or_404(db, M.GeneratedImage, iid)
    if body.favorite is not None:
        img.favorite = body.favorite
    if body.window_rect is not None:
        x, y, w, h = [max(0.0, min(1.0, float(v))) for v in body.window_rect]
        img.meta = dict(img.meta or {}, window_rect=[x, y, min(w, 1 - x), min(h, 1 - y)])
    db.commit()
    return ser_image(img)


@app.delete("/api/images/{iid}")
def delete_image(iid: str, db: Session = Depends(get_db)):
    img = get_or_404(db, M.GeneratedImage, iid)
    img.status = "deleted"
    db.commit()
    return {"ok": True}


@app.post("/api/images/upload")
async def upload_image(file: UploadFile = File(...), project_id: str | None = Form(None), db: Session = Depends(get_db)):
    ext = media.safe_ext(file.filename, media.IMAGE_EXT) if file.filename else ".png"
    data = await file.read()
    if len(data) > 60 * 1024 * 1024:
        raise HTTPException(413, "Ảnh quá lớn (tối đa 60 MB)")
    try:
        with Image.open(io.BytesIO(data)) as im:
            im.verify()
    except Exception:
        raise HTTPException(400, f"File {ext} không phải ảnh hợp lệ")
    iid = str(uuid.uuid4())
    path, w, h = save_png(data, iid)
    img = M.GeneratedImage(id=iid, provider="upload", prompt=file.filename or "", seed=0, width=w, height=h, file_path=path,
                           thumb_path=media.image_thumb(path, f"img_{iid}"), meta={"uploaded": True})
    db.add(img)
    if project_id:
        db.add(M.ProjectAsset(project_id=project_id, kind="image", ref_id=iid))
    db.commit()
    return ser_image(img)


@app.post("/api/images/{iid}/upscale")
def upscale_image(iid: str, db: Session = Depends(get_db)):
    """Phóng to 2× bằng Lanczos + làm nét nhẹ (KHÔNG phải siêu phân giải AI)."""
    src = get_or_404(db, M.GeneratedImage, iid)
    from PIL import ImageFilter
    with Image.open(src.file_path) as im:
        if im.width * 2 > 7680:
            raise HTTPException(400, "Ảnh đã đủ lớn (tối đa 7680 px)")
        big = im.convert("RGB").resize((im.width * 2, im.height * 2), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 40, 2))
        buf = io.BytesIO()
        big.save(buf, "PNG")
    nid = str(uuid.uuid4())
    path, w, h = save_png(buf.getvalue(), nid)
    img = M.GeneratedImage(id=nid, prompt_id=src.prompt_id, provider=src.provider, prompt=src.prompt, seed=src.seed, width=w, height=h,
                           file_path=path, thumb_path=media.image_thumb(path, f"img_{nid}"),
                           meta=dict(src.meta or {}, upscaled_from=src.id, upscale="lanczos2x"))
    db.add(img)
    db.commit()
    return ser_image(img)


@app.post("/api/images/{iid}/variations")
def image_variations(iid: str, count: int = 4, db: Session = Depends(get_db)):
    src = get_or_404(db, M.GeneratedImage, iid)
    if src.provider == "upload":
        raise HTTPException(400, "Ảnh tải lên không có prompt để tạo biến thể")
    m = src.meta or {}
    body = ImageGenIn(provider=src.provider, prompts=[src.prompt] * max(1, min(8, count)), aspect=m.get("aspect", "16:9"),
                      seed=src.seed + 7, scene=m.get("scene", "rainy_night_developer"), style=m.get("style", "anime_lofi"))
    return images_generate(body, db)


# ------------------------------------------------------------------ music & sfx

async def store_upload(file: UploadFile, allowed: set) -> tuple[str, str]:
    ext = media.safe_ext(file.filename or "", allowed)
    fid = str(uuid.uuid4())
    path = ASSET_DIR / f"{fid}{ext}"
    size = 0
    with open(path, "wb") as f:
        while chunk := await file.read(1024 * 1024):
            size += len(chunk)
            if size > MAX_UPLOAD:
                f.close()
                path.unlink(missing_ok=True)
                raise HTTPException(413, "File quá lớn (tối đa 600 MB)")
            f.write(chunk)
    return fid, str(path)


@app.post("/api/music/upload")
async def upload_music(file: UploadFile = File(...), title: str = Form(""), artist: str = Form(""),
                       category: str = Form("chill_lofi"), license: str = Form("user-owned"), db: Session = Depends(get_db)):
    try:
        fid, path = await store_upload(file, media.AUDIO_EXT)
    except ValueError as e:
        raise HTTPException(400, str(e))
    try:
        info = media.probe(path)
        if not info.get("sample_rate"):
            raise ValueError("File không có luồng âm thanh")
    except ValueError as e:
        Path(path).unlink(missing_ok=True)
        raise HTTPException(400, str(e))
    tags = info.get("tags", {})
    t = M.MusicTrack(id=fid, title=(title or tags.get("title") or Path(file.filename).stem)[:200], artist=(artist or tags.get("artist", ""))[:200],
                     category=category if category in MUSIC_CATEGORIES else "custom", license=license[:200] or "user-owned",
                     file_path=path, duration=info["duration"], sample_rate=info["sample_rate"], channels=info.get("channels", 2),
                     waveform=media.waveform(path), loop_info=media.loop_info(path, info["duration"]))
    db.add(t)
    db.commit()
    return ser_music(t)


class SynthIn(BaseModel):
    mood: str = "chill"
    bpm: int = Field(72, ge=50, le=110)
    title: str = ""


@app.post("/api/music/synth")
def synth_music(body: SynthIn, db: Session = Depends(get_db)):
    """Tạo vòng nhạc demo bằng thuật toán (không bản quyền) để thử quy trình khi chưa có nhạc riêng."""
    if body.mood not in AU.PROGRESSIONS:
        raise HTTPException(400, "Mood không hợp lệ")
    src = AU.synth_lofi(body.mood, body.bpm, seed=random.randint(1, 9999))
    fid = str(uuid.uuid4())
    path = str(ASSET_DIR / f"{fid}.wav")
    shutil.copyfile(src, path)
    info = media.probe(path)
    t = M.MusicTrack(id=fid, title=body.title or f"Demo {body.mood} {body.bpm} BPM", artist="HUYENIT synth",
                     category={"chill": "chill_lofi", "sleep": "sleep", "study": "study"}[body.mood], license="Tạo bằng thuật toán – tự do sử dụng",
                     file_path=path, duration=info["duration"], sample_rate=info["sample_rate"], channels=info.get("channels", 2),
                     waveform=media.waveform(path), loop_info={"suggest_in": 0, "suggest_out": info["duration"], "loopable": True,
                                                               "lead_silence": 0, "tail_silence": 0, "crossfade": 0.5})
    db.add(t)
    db.commit()
    return ser_music(t)


@app.get("/api/music")
def list_music(category: str | None = None, q: str = "", favorite: bool | None = None, db: Session = Depends(get_db)):
    qs = db.query(M.MusicTrack).filter(M.MusicTrack.status != "deleted")
    if category:
        qs = qs.filter(M.MusicTrack.category == category)
    if favorite is not None:
        qs = qs.filter(M.MusicTrack.favorite == favorite)
    if q:
        qs = qs.filter(or_(M.MusicTrack.title.ilike(f"%{q}%"), M.MusicTrack.artist.ilike(f"%{q}%")))
    return [ser_music(t) for t in qs.order_by(M.MusicTrack.created_at.desc()).all()]


@app.get("/api/music/{mid}/waveform")
def music_waveform(mid: str, db: Session = Depends(get_db)):
    return {"peaks": get_or_404(db, M.MusicTrack, mid).waveform or []}


class MusicPatch(BaseModel):
    title: str | None = Field(None, max_length=200)
    artist: str | None = Field(None, max_length=200)
    category: str | None = None
    license: str | None = Field(None, max_length=200)
    favorite: bool | None = None


@app.patch("/api/music/{mid}")
def patch_music(mid: str, body: MusicPatch, db: Session = Depends(get_db)):
    t = get_or_404(db, M.MusicTrack, mid)
    for k, v in body.model_dump(exclude_none=True).items():
        if k == "category" and v not in MUSIC_CATEGORIES:
            raise HTTPException(400, "Thể loại không hợp lệ")
        setattr(t, k, v)
    db.commit()
    return ser_music(t)


@app.delete("/api/music/{mid}")
def delete_music(mid: str, db: Session = Depends(get_db)):
    t = get_or_404(db, M.MusicTrack, mid)
    t.status = "deleted"
    db.commit()
    return {"ok": True}


@app.get("/api/sfx")
def list_sfx(db: Session = Depends(get_db)):
    return [ser_sfx(s) for s in db.query(M.SoundEffect).filter(M.SoundEffect.status != "deleted").order_by(M.SoundEffect.created_at)]


@app.post("/api/sfx/upload")
async def upload_sfx(file: UploadFile = File(...), name: str = Form(""), category: str = Form("custom"), db: Session = Depends(get_db)):
    try:
        fid, path = await store_upload(file, media.AUDIO_EXT)
        info = media.probe(path)
    except ValueError as e:
        raise HTTPException(400, str(e))
    s = M.SoundEffect(id=fid, name=(name or Path(file.filename).stem)[:200], category=category[:60], source="upload", file_path=path,
                      settings={"duration": info["duration"]})
    db.add(s)
    db.commit()
    return ser_sfx(s)


# ------------------------------------------------------------------ templates, providers, settings

@app.get("/api/templates")
def list_templates(db: Session = Depends(get_db)):
    return [{"id": t.id, "name": t.name, "description": t.description, "scene": t.scene, "style": t.style,
             "duration": t.duration, "settings": t.settings} for t in db.query(M.Template).filter(M.Template.status != "deleted")]


class TemplateIn(BaseModel):
    project_id: str
    name: str = Field(..., max_length=200)
    description: str = Field("", max_length=1000)


@app.post("/api/templates")
def save_template(body: TemplateIn, db: Session = Depends(get_db)):
    """Lưu cấu hình hiệu ứng/âm thanh/đếm ngược của một dự án thành mẫu (không kèm ảnh/nhạc)."""
    p = get_or_404(db, M.Project, body.project_id)
    tl = ensure_timeline(db, p)
    s = {"effects": [], "lighting": [], "sounds": [], "preset": (tl.settings or {}).get("preset")}
    for t in tl.tracks:
        for c in t.clips:
            cs = c.settings or {}
            if t.kind in ("rain", "environment"):
                s["effects"].append(dict(cs, track=t.kind, opacity=c.opacity))
            elif t.kind == "lighting":
                s["lighting"].append(dict(cs))
            elif t.kind in ("rain_sound", "thunder_sound"):
                sfx = db.get(M.SoundEffect, c.asset_id) if c.asset_id else None
                k = (sfx.settings or {}).get("kind") if sfx and sfx.source == "procedural" else cs.get("kind")
                if k:
                    s["sounds"].append({"track": t.kind, "kind": k, "volume": c.volume})
            elif t.kind == "countdown":
                s["countdown"] = {k: v for k, v in cs.items() if k != "seconds"}
    t = M.Template(name=body.name, description=body.description, scene=p.scene, style=p.style, duration=p.duration, settings=s)
    db.add(t)
    db.commit()
    return {"id": t.id, "name": t.name}


@app.get("/api/providers")
def providers(db: Session = Depends(get_db)):
    rows = {r.key: r for r in db.query(M.AIProvider)}
    out = all_status()
    for o in out:
        o["enabled"] = rows[o["key"]].enabled if o["key"] in rows else True
    return out


class ProviderPatch(BaseModel):
    enabled: bool


@app.patch("/api/providers/{key}")
def patch_provider(key: str, body: ProviderPatch, db: Session = Depends(get_db)):
    r = db.query(M.AIProvider).filter_by(key=key).first()
    if not r:
        raise HTTPException(404, "Không có nhà cung cấp này")
    r.enabled = body.enabled
    db.commit()
    return {"key": key, "enabled": r.enabled}


@app.get("/api/settings")
def get_settings(db: Session = Depends(get_db)):
    s = db.query(M.UserSettings).first()
    return merged({"default_preset": "youtube_1080p", "default_duration": 3600, "quality": "fast", "logo": DEFAULT_SETTINGS["logo"],
                   "countdown": {"format": "HH:MM:SS", "position": "bottom_right", "size": 0.05, "glow": 1, "bg_opacity": 0.2},
                   "language": "vi"}, s.settings if s else {})


@app.put("/api/settings")
def put_settings(body: dict, db: Session = Depends(get_db)):
    s = db.query(M.UserSettings).first()
    if not s:
        s = M.UserSettings(settings={})
        db.add(s)
    s.settings = body
    db.commit()
    return get_settings(db)


@app.post("/api/logo/upload")
async def upload_logo(file: UploadFile = File(...)):
    try:
        fid, path = await store_upload(file, {".png", ".webp"})
    except ValueError as e:
        raise HTTPException(400, str(e))
    return {"path": path, "url": file_url("logo", fid)}


# ------------------------------------------------------------------ render

class RenderIn(BaseModel):
    preset: str | None = None
    duration: float | None = Field(None, ge=1, le=36000)


def queue_render(db: Session, p: M.Project, preset: str, duration: float | None = None) -> M.RenderJob:
    if preset not in PRESETS:
        raise HTTPException(400, f"Preset không hợp lệ: {preset}")
    snap = snapshot(db, p, preset, duration)
    snap["scene"] = PR.SCENES.get(p.scene, (p.scene,))[0]
    if not snap["backgrounds"]:
        raise HTTPException(400, "Chưa có ảnh nền trên track Background")
    j = M.RenderJob(project_id=p.id, preset=preset, snapshot=snap, status="queued", progress=0)
    db.add(j)
    db.commit()
    worker.enqueue(j.id)
    return j


@app.post("/api/projects/{pid}/render")
def render_project(pid: str, body: RenderIn, db: Session = Depends(get_db)):
    p = get_or_404(db, M.Project, pid)
    tl = ensure_timeline(db, p)
    preset = body.preset or (tl.settings or {}).get("preset") or "youtube_1080p"
    return ser_job(queue_render(db, p, preset, body.duration))


@app.post("/api/projects/{pid}/preview")
def preview_project(pid: str, seconds: float = 12, vertical: bool = False, db: Session = Depends(get_db)):
    p = get_or_404(db, M.Project, pid)
    preset = "preview"
    j = queue_render(db, p, preset, max(3, min(60, seconds)))
    if vertical:
        j.snapshot = dict(j.snapshot, width=360, height=640)
        db.commit()
    return ser_job(j)


@app.get("/api/jobs")
def list_jobs(project_id: str | None = None, db: Session = Depends(get_db)):
    qs = db.query(M.RenderJob)
    if project_id:
        qs = qs.filter_by(project_id=project_id)
    return [ser_job(j) for j in qs.order_by(M.RenderJob.created_at.desc()).limit(100)]


@app.get("/api/jobs/{jid}")
def get_job(jid: str, db: Session = Depends(get_db)):
    return ser_job(get_or_404(db, M.RenderJob, jid))


@app.post("/api/jobs/{jid}/cancel")
def cancel_job(jid: str, db: Session = Depends(get_db)):
    j = get_or_404(db, M.RenderJob, jid)
    if j.status in ("done", "failed", "cancelled"):
        return ser_job(j)
    worker.cancel(jid)
    if j.status == "queued":
        j.status = "cancelled"
        db.commit()
    return ser_job(j)


@app.post("/api/jobs/{jid}/rerender")
def rerender_job(jid: str, db: Session = Depends(get_db)):
    """Render lại đúng cấu hình đã lưu của job cũ (snapshot)."""
    old = get_or_404(db, M.RenderJob, jid)
    j = M.RenderJob(project_id=old.project_id, preset=old.preset, snapshot=old.snapshot, status="queued", progress=0)
    db.add(j)
    db.commit()
    worker.enqueue(j.id)
    return ser_job(j)


@app.get("/api/renders")
def list_renders(db: Session = Depends(get_db)):
    rs = db.query(M.VideoRender).filter(M.VideoRender.status != "deleted").order_by(M.VideoRender.created_at.desc()).all()
    names = {p.id: p.name for p in db.query(M.Project)}
    return [dict(ser_render(r), project_name=names.get(r.project_id, "")) for r in rs]


@app.delete("/api/renders/{rid}")
def delete_render(rid: str, db: Session = Depends(get_db)):
    r = get_or_404(db, M.VideoRender, rid)
    r.status = "deleted"
    Path(r.file_path).unlink(missing_ok=True)
    db.commit()
    return {"ok": True}


# ------------------------------------------------------------------ files

@app.get("/api/files/{kind}/{fid}")
def serve_file(kind: str, fid: str, download: bool = False, db: Session = Depends(get_db)):
    path, name, mt = None, None, None
    if kind == "image":
        o = get_or_404(db, M.GeneratedImage, fid); path = o.file_path
    elif kind == "image_thumb":
        o = get_or_404(db, M.GeneratedImage, fid); path = o.thumb_path or o.file_path
    elif kind == "music":
        o = get_or_404(db, M.MusicTrack, fid); path = o.file_path; name = Path(o.file_path).name
    elif kind == "sfx":
        o = get_or_404(db, M.SoundEffect, fid)
        k = (o.settings or {}).get("kind")
        if o.source == "procedural":
            if k == "thunder":
                path = thunder_preview()
            else:
                path = AU.ambience(k)
        else:
            path = o.file_path
    elif kind == "render":
        o = get_or_404(db, M.VideoRender, fid); path = o.file_path; name = Path(o.file_path).name; mt = "video/mp4"
    elif kind == "render_file":
        o = get_or_404(db, M.RenderJob, fid); path = o.output_path; name = Path(o.output_path or "x").name; mt = "video/mp4"
    elif kind == "render_thumb":
        from .config import THUMB_DIR
        o = get_or_404(db, M.VideoRender, fid)
        path = str(THUMB_DIR / f"render_{o.job_id}.webp")
    elif kind == "project_thumb":
        o = get_or_404(db, M.Project, fid); path = o.thumbnail_path
    elif kind == "logo":
        cand = list(ASSET_DIR.glob(f"{fid}.*"))
        path = str(cand[0]) if cand and len(fid) == 36 else None
    if not path or not os.path.isfile(path):
        raise HTTPException(404, "Không có file")
    return FileResponse(path, media_type=mt, filename=name if download else None)


def thunder_preview() -> str:
    from .config import CACHE_DIR, FFMPEG
    import subprocess
    out = CACHE_DIR / "thunder_preview.wav"
    if not out.exists():
        sched = {"period": 12, "events": [{"t": 0.5, "power": 1, "thunder": 1.0, "loud": 1.0}]}
        src = AU.thunder_graph(12, EF.thunder_expr(sched), 3, 1.0)
        subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-filter_complex", src + "[o]", "-map", "[o]", "-c:a", "pcm_s16le", str(out)], check=True)
    return str(out)
