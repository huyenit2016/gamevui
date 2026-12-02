"""Các bảng dữ liệu. Khoá chính UUID (chuỗi 36 ký tự để chạy được cả SQLite lẫn PostgreSQL),
mọi bảng có created_at / updated_at, cột status và JSON cho cấu hình linh hoạt."""
import uuid
from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def new_id() -> str:
    return str(uuid.uuid4())


def now() -> datetime:
    return datetime.now(timezone.utc)


class TimestampMixin:
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)
    status: Mapped[str] = mapped_column(String(32), default="active")


class User(TimestampMixin, Base):
    __tablename__ = "users"
    name: Mapped[str] = mapped_column(String(120), default="Local user")
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)


class Project(TimestampMixin, Base):
    __tablename__ = "projects"
    user_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    name: Mapped[str] = mapped_column(String(200))
    scene: Mapped[str] = mapped_column(String(80), default="rainy_night_developer")
    style: Mapped[str] = mapped_column(String(80), default="anime_lofi")
    duration: Mapped[float] = mapped_column(Float, default=3600.0)  # giây
    thumbnail_path: Mapped[str | None] = mapped_column(Text, nullable=True)
    settings: Mapped[dict] = mapped_column(JSON, default=dict)
    timeline: Mapped["VideoTimeline"] = relationship(back_populates="project", uselist=False, cascade="all, delete-orphan")


class ProjectAsset(TimestampMixin, Base):
    __tablename__ = "project_assets"
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"))
    kind: Mapped[str] = mapped_column(String(32))  # image | music | sfx | logo
    ref_id: Mapped[str] = mapped_column(String(36))  # id trong GeneratedImages / MusicTracks / SoundEffects


class ImagePrompt(TimestampMixin, Base):
    __tablename__ = "image_prompts"
    style: Mapped[str] = mapped_column(String(80))
    scene: Mapped[str] = mapped_column(String(80))
    text: Mapped[str] = mapped_column(Text)
    negative: Mapped[str] = mapped_column(Text, default="")
    settings: Mapped[dict] = mapped_column(JSON, default=dict)


class GeneratedImage(TimestampMixin, Base):
    __tablename__ = "generated_images"
    prompt_id: Mapped[str | None] = mapped_column(ForeignKey("image_prompts.id"), nullable=True)
    provider: Mapped[str] = mapped_column(String(40))  # procedural | comfyui | huggingface | openai | upload
    prompt: Mapped[str] = mapped_column(Text, default="")
    seed: Mapped[int] = mapped_column(Integer, default=0)
    width: Mapped[int] = mapped_column(Integer, default=1920)
    height: Mapped[int] = mapped_column(Integer, default=1080)
    file_path: Mapped[str] = mapped_column(Text)
    thumb_path: Mapped[str | None] = mapped_column(Text, nullable=True)
    favorite: Mapped[bool] = mapped_column(Boolean, default=False)
    meta: Mapped[dict] = mapped_column(JSON, default=dict)


class MusicTrack(TimestampMixin, Base):
    __tablename__ = "music_tracks"
    title: Mapped[str] = mapped_column(String(200))
    artist: Mapped[str] = mapped_column(String(200), default="")
    category: Mapped[str] = mapped_column(String(60), default="chill_lofi")
    license: Mapped[str] = mapped_column(String(200), default="user-owned")
    file_path: Mapped[str] = mapped_column(Text)
    duration: Mapped[float] = mapped_column(Float, default=0.0)
    sample_rate: Mapped[int] = mapped_column(Integer, default=0)
    channels: Mapped[int] = mapped_column(Integer, default=0)
    waveform: Mapped[list] = mapped_column(JSON, default=list)  # các đỉnh 0..1
    loop_info: Mapped[dict] = mapped_column(JSON, default=dict)  # khoảng lặng đầu/cuối, gợi ý cắt
    favorite: Mapped[bool] = mapped_column(Boolean, default=False)


class SoundEffect(TimestampMixin, Base):
    __tablename__ = "sound_effects"
    name: Mapped[str] = mapped_column(String(200))
    category: Mapped[str] = mapped_column(String(60))  # rain | thunder | fireplace | ocean | ...
    source: Mapped[str] = mapped_column(String(40), default="procedural")  # procedural | upload
    file_path: Mapped[str | None] = mapped_column(Text, nullable=True)
    settings: Mapped[dict] = mapped_column(JSON, default=dict)


class VideoTimeline(TimestampMixin, Base):
    __tablename__ = "video_timelines"
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"), unique=True)
    duration: Mapped[float] = mapped_column(Float, default=3600.0)
    settings: Mapped[dict] = mapped_column(JSON, default=dict)  # hiệu ứng, đếm ngược, logo, xuất
    project: Mapped[Project] = relationship(back_populates="timeline")
    tracks: Mapped[list["TimelineTrack"]] = relationship(back_populates="timeline", cascade="all, delete-orphan", order_by="TimelineTrack.position")


class TimelineTrack(TimestampMixin, Base):
    __tablename__ = "timeline_tracks"
    timeline_id: Mapped[str] = mapped_column(ForeignKey("video_timelines.id", ondelete="CASCADE"))
    kind: Mapped[str] = mapped_column(String(40))  # background | rain | environment | lighting | text | countdown | music | rain_sound | thunder_sound
    name: Mapped[str] = mapped_column(String(120))
    position: Mapped[int] = mapped_column(Integer, default=0)
    muted: Mapped[bool] = mapped_column(Boolean, default=False)
    volume: Mapped[float] = mapped_column(Float, default=1.0)
    settings: Mapped[dict] = mapped_column(JSON, default=dict)
    timeline: Mapped[VideoTimeline] = relationship(back_populates="tracks")
    clips: Mapped[list["TimelineClip"]] = relationship(back_populates="track", cascade="all, delete-orphan", order_by="TimelineClip.start")


class TimelineClip(TimestampMixin, Base):
    __tablename__ = "timeline_clips"
    track_id: Mapped[str] = mapped_column(ForeignKey("timeline_tracks.id", ondelete="CASCADE"))
    asset_kind: Mapped[str] = mapped_column(String(32), default="")  # image | music | sfx | effect | text
    asset_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    start: Mapped[float] = mapped_column(Float, default=0.0)
    duration: Mapped[float] = mapped_column(Float, default=10.0)
    in_point: Mapped[float] = mapped_column(Float, default=0.0)  # cắt đầu file nguồn
    opacity: Mapped[float] = mapped_column(Float, default=1.0)
    volume: Mapped[float] = mapped_column(Float, default=1.0)
    loop: Mapped[bool] = mapped_column(Boolean, default=True)
    crossfade: Mapped[float] = mapped_column(Float, default=0.0)
    settings: Mapped[dict] = mapped_column(JSON, default=dict)
    track: Mapped[TimelineTrack] = relationship(back_populates="clips")


class VideoRender(TimestampMixin, Base):
    __tablename__ = "video_renders"
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"))
    job_id: Mapped[str] = mapped_column(String(36))
    file_path: Mapped[str] = mapped_column(Text)
    width: Mapped[int] = mapped_column(Integer)
    height: Mapped[int] = mapped_column(Integer)
    duration: Mapped[float] = mapped_column(Float)
    size_bytes: Mapped[int] = mapped_column(Integer, default=0)
    preset: Mapped[str] = mapped_column(String(40))


class RenderJob(TimestampMixin, Base):
    __tablename__ = "render_jobs"
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.id", ondelete="CASCADE"))
    # status: queued | running | done | failed | cancelled
    progress: Mapped[float] = mapped_column(Float, default=0.0)
    preset: Mapped[str] = mapped_column(String(40), default="youtube_1080p")
    snapshot: Mapped[dict] = mapped_column(JSON, default=dict)  # cấu hình dự án lúc bấm render (để render lại)
    output_path: Mapped[str | None] = mapped_column(Text, nullable=True)
    command: Mapped[str] = mapped_column(Text, default="")
    error: Mapped[str] = mapped_column(Text, default="")
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class AIProvider(TimestampMixin, Base):
    __tablename__ = "ai_providers"
    key: Mapped[str] = mapped_column(String(40), unique=True)
    kind: Mapped[str] = mapped_column(String(20))  # image | video
    enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    settings: Mapped[dict] = mapped_column(JSON, default=dict)  # KHÔNG lưu khoá API ở đây


class Template(TimestampMixin, Base):
    __tablename__ = "templates"
    name: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(Text, default="")
    scene: Mapped[str] = mapped_column(String(80))
    style: Mapped[str] = mapped_column(String(80))
    duration: Mapped[float] = mapped_column(Float)
    settings: Mapped[dict] = mapped_column(JSON, default=dict)


class UserSettings(TimestampMixin, Base):
    __tablename__ = "user_settings"
    user_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    settings: Mapped[dict] = mapped_column(JSON, default=dict)
