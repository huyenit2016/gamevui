"""Kiểm thử API + render thật (FFmpeg). Chạy: cd backend && .venv/bin/pytest -q"""
import json
import os
import subprocess
import tempfile
import time

os.environ["LOFI_DATA_DIR"] = tempfile.mkdtemp(prefix="lofi_test_")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def c():
    with TestClient(app) as client:
        yield client


def wait_job(c, jid, timeout=240):
    t0 = time.time()
    while time.time() - t0 < timeout:
        j = c.get(f"/api/jobs/{jid}").json()
        if j["status"] in ("done", "failed", "cancelled"):
            return j
        time.sleep(0.5)
    raise AssertionError("render quá lâu")


def ffprobe(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-print_format", "json", "-show_streams", "-show_format", path], capture_output=True, text=True)
    return json.loads(r.stdout)


def test_meta_and_health(c):
    assert c.get("/api/health").json()["ffmpeg"] is True
    m = c.get("/api/meta").json()
    assert len(m["scenes"]) == 15 and len(m["styles"]) == 9 and len(m["tracks"]) == 9
    assert any(p["key"] == "youtube_4k" and p["width"] == 3840 for p in m["presets"])


def test_providers_honest(c):
    ps = {p["key"]: p for p in c.get("/api/providers").json()}
    assert ps["procedural"]["available"] is True
    # không cấu hình khoá → phải báo chưa sẵn sàng, không giả vờ
    for k in ("huggingface", "openai", "kling", "runway"):
        assert ps[k]["available"] is False, k
    r = c.post("/api/images/generate", json={"provider": "openai", "prompts": ["x"]})
    assert r.status_code == 503


def test_prompts(c):
    items = c.post("/api/prompts/generate", json={"style": "anime_lofi", "scene": "rainy_night_developer", "count": 6, "seed": 5}).json()
    assert len(items) == 6 and len({i["prompt"] for i in items}) == 6
    assert all("huyenit" in i["prompt"] for i in items)
    r = c.post("/api/prompts/refine", json={"prompt": items[0]["prompt"], "instruction": "thêm mèo và tuyết"}).json()
    assert "snowfall" in r["prompt"]


def test_upload_rejects_bad_files(c):
    r = c.post("/api/music/upload", files={"file": ("x.exe", b"MZ....", "application/octet-stream")})
    assert r.status_code == 400
    r = c.post("/api/music/upload", files={"file": ("x.mp3", b"not audio", "audio/mpeg")})
    assert r.status_code == 400
    r = c.post("/api/images/upload", files={"file": ("a.png", b"nope", "image/png")})
    assert r.status_code == 400


def test_workflow_render(c):
    tpl = next(t for t in c.get("/api/templates").json() if t["scene"] == "rainy_night_developer")
    p = c.post("/api/projects", json={"name": "Test", "duration": 3600, "template_id": tpl["id"]}).json()
    kinds = {t["kind"]: t for t in p["timeline"]["tracks"]}
    assert len(kinds["rain"]["clips"]) == 2 and len(kinds["countdown"]["clips"]) == 1
    prompts = c.post("/api/prompts/generate", json={"style": "anime_lofi", "scene": "rainy_night_developer", "count": 4}).json()
    imgs = c.post("/api/images/generate", json={"provider": "procedural", "prompts": [x["prompt"] for x in prompts],
                                                "quality": "draft", "project_id": p["id"]}).json()
    assert len(imgs) == 4 and imgs[0]["meta"]["window_rect"]
    assert c.get(imgs[0]["thumb"]).status_code == 200
    mus = c.post("/api/music/synth", json={"mood": "chill", "bpm": 72}).json()
    assert mus["duration"] > 20
    assert len(c.get(f"/api/music/{mus['id']}/waveform").json()["peaks"]) > 100
    tl = p["timeline"]
    tracks = []
    for t in tl["tracks"]:
        clips = t["clips"]
        if t["kind"] == "background":
            clips = [{"asset_kind": "image", "asset_id": imgs[1]["id"], "start": 0, "duration": 3600, "settings": {"motion": "none"}}]
        if t["kind"] == "music":
            clips = [{"asset_kind": "music", "asset_id": mus["id"], "start": 0, "duration": 3600, "volume": 0.8, "loop": True,
                      "settings": {"fade_in": 1, "fade_out": 1}}]
        tracks.append({"kind": t["kind"], "muted": t["muted"], "volume": t["volume"], "settings": t["settings"], "clips": clips})
    tl2 = c.put(f"/api/projects/{p['id']}/timeline", json={"tracks": tracks}).json()
    assert tl2["tracks"][0]["clips"][0]["asset_id"] == imgs[1]["id"]
    # xem thử 5 giây 640x360
    j = c.post(f"/api/projects/{p['id']}/preview?seconds=5").json()
    j = wait_job(c, j["id"])
    assert j["status"] == "done", j["error"]
    renders = c.get("/api/renders").json()
    assert renders and renders[0]["width"] == 640
    r = c.get(renders[0]["url"])
    assert r.status_code == 200 and r.headers["content-type"] == "video/mp4"
    path = os.path.join(os.environ["LOFI_DATA_DIR"], "renders", renders[0]["name"])
    info = ffprobe(path)
    v = next(s for s in info["streams"] if s["codec_type"] == "video")
    a = next(s for s in info["streams"] if s["codec_type"] == "audio")
    assert v["codec_name"] == "h264" and a["codec_name"] == "aac" and v["pix_fmt"] == "yuv420p"
    assert abs(float(info["format"]["duration"]) - 5) < 0.2
    assert renders[0]["name"].startswith("HuyenIT_RainyNightDeveloper_5S")
    # render lại từ snapshot
    j2 = c.post(f"/api/jobs/{j['id']}/rerender").json()
    assert wait_job(c, j2["id"])["status"] == "done"


def test_cancel(c):
    p = c.post("/api/projects", json={"name": "Cancel", "duration": 600}).json()
    img = c.post("/api/images/generate", json={"provider": "procedural", "prompts": ["x"], "quality": "draft"}).json()[0]
    tracks = [{"kind": "background", "clips": [{"asset_kind": "image", "asset_id": img["id"], "start": 0, "duration": 600}]}]
    c.put(f"/api/projects/{p['id']}/timeline", json={"tracks": tracks})
    j = c.post(f"/api/projects/{p['id']}/render", json={"preset": "youtube_1080p"}).json()
    t0 = time.time()
    while c.get(f"/api/jobs/{j['id']}").json()["status"] == "queued" and time.time() - t0 < 60:
        time.sleep(0.2)
    time.sleep(1.5)
    c.post(f"/api/jobs/{j['id']}/cancel")
    assert wait_job(c, j["id"], 30)["status"] == "cancelled"


def test_invalid_effect_rejected(c):
    p = c.post("/api/projects", json={"name": "Bad"}).json()
    r = c.put(f"/api/projects/{p['id']}/timeline", json={"tracks": [{"kind": "rain", "clips": [{"settings": {"kind": "lava"}}]}]})
    assert r.status_code == 400
