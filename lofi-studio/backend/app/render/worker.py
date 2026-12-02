"""Hàng đợi render chạy nền (1 luồng, lần lượt từng job). Theo dõi tiến độ qua `-progress pipe:1`,
huỷ được giữa chừng, lưu 4000 ký tự cuối của log lỗi. Không giữ video trong RAM: FFmpeg ghi thẳng ra đĩa."""
import os
import queue
import shutil
import subprocess
import threading
import traceback
from datetime import datetime, timezone
from pathlib import Path

from ..config import CACHE_DIR, OUTPUT_DIR
from ..db import SessionLocal
from .. import media, models as M
from . import builder

_q: "queue.Queue[str]" = queue.Queue()
_procs: dict[str, subprocess.Popen] = {}
_cancel: set[str] = set()
_lock = threading.Lock()
_thread: threading.Thread | None = None


def now():
    return datetime.now(timezone.utc)


def start():
    global _thread
    if _thread and _thread.is_alive():
        return
    # job đang dở khi máy chủ tắt → đánh dấu lỗi để người dùng render lại
    with SessionLocal() as db:
        for j in db.query(M.RenderJob).filter(M.RenderJob.status.in_(["running"])).all():
            j.status, j.error = "failed", "Máy chủ khởi động lại khi đang render. Bấm Render lại."
        for j in db.query(M.RenderJob).filter(M.RenderJob.status == "queued").all():
            _q.put(j.id)
        db.commit()
    _thread = threading.Thread(target=_loop, name="render-worker", daemon=True)
    _thread.start()


def enqueue(job_id: str):
    _q.put(job_id)


def cancel(job_id: str) -> bool:
    with _lock:
        _cancel.add(job_id)
        p = _procs.get(job_id)
    if p and p.poll() is None:
        p.terminate()
    return True


def _loop():
    while True:
        jid = _q.get()
        try:
            _run(jid)
        except Exception:  # không để luồng chết
            traceback.print_exc()


def _set(db, job, **kw):
    for k, v in kw.items():
        setattr(job, k, v)
    db.commit()


def output_name(snap: dict) -> str:
    scene = "".join(ch for ch in (snap.get("scene") or snap.get("name") or "Lofi").title() if ch.isalnum())[:40] or "Lofi"
    D = snap["duration"]
    tag = f"{int(D // 3600)}H" if D >= 3600 and D % 3600 == 0 else (f"{int(D // 60)}M" if D % 60 == 0 else f"{int(D)}S")
    return f"HuyenIT_{scene}_{tag}"


def _run(jid: str):
    with SessionLocal() as db:
        job = db.get(M.RenderJob, jid)
        if not job or job.status != "queued":
            return
        if jid in _cancel:
            _set(db, job, status="cancelled", finished_at=now())
            return
        snap = job.snapshot
        workdir = CACHE_DIR / "jobs" / jid
        base = output_name(snap)
        out = OUTPUT_DIR / f"{base}_{jid[:8]}.mp4"
        tmp = out.with_suffix(".part.mp4")
        _set(db, job, status="running", started_at=now(), progress=0.0, error="")
        log_path = workdir / "ffmpeg.log"
        try:
            steps = builder.build(snap, str(workdir), str(tmp))
            job.command = "\n\n".join(" ".join(s["cmd"]) for s in steps)
            notes = sum((s.get("notes") or [] for s in steps), [])
            db.commit()
            done = 0.0
            for s in steps:
                if jid in _cancel:
                    break
                with open(log_path, "ab") as logf:
                    p = subprocess.Popen(s["cmd"], stdout=subprocess.PIPE, stderr=logf, text=True, bufsize=1)
                    with _lock:
                        _procs[jid] = p
                    last = 0.0
                    for line in p.stdout:
                        if line.startswith("out_time_us=") or line.startswith("out_time_ms="):
                            try:
                                t = int(line.split("=", 1)[1]) / 1e6
                            except ValueError:
                                continue
                            pr = done + s["weight"] * min(1.0, t / max(0.1, s["duration"]))
                            if pr - last >= 0.002:
                                last = pr
                                job.progress = round(min(0.995, pr), 4)
                                db.commit()
                    rc = p.wait()
                    with _lock:
                        _procs.pop(jid, None)
                if jid in _cancel:
                    break
                if rc != 0:
                    raise RuntimeError(f"FFmpeg dừng với mã {rc} ở bước “{s['label']}”.")
                done += s["weight"]
            if jid in _cancel:
                tmp.unlink(missing_ok=True)
                _set(db, job, status="cancelled", finished_at=now())
                return
            os.replace(tmp, out)
            info = media.probe(str(out))
            thumb = media.video_thumb(str(out), f"render_{jid}", at=min(5.0, snap["duration"] / 2))
            db.add(M.VideoRender(project_id=job.project_id, job_id=jid, file_path=str(out), width=snap["width"],
                                 height=snap["height"], duration=info["duration"], size_bytes=out.stat().st_size,
                                 preset=job.preset, status="ready"))
            proj = db.get(M.Project, job.project_id)
            if proj and thumb and not proj.thumbnail_path:
                proj.thumbnail_path = thumb
            _set(db, job, status="done", progress=1.0, output_path=str(out), finished_at=now(),
                 error="\n".join(notes))
            shutil.rmtree(workdir, ignore_errors=True)
        except Exception as e:
            tail = ""
            if log_path.exists():
                tail = log_path.read_text(errors="replace")[-4000:]
            tmp.unlink(missing_ok=True)
            _set(db, job, status="failed", finished_at=now(), error=f"{e}\n\n{tail}".strip())
        finally:
            with _lock:
                _cancel.discard(jid)
                _procs.pop(jid, None)
