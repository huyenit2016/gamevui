# HUYENIT Chill Lofi Video Studio

Ứng dụng web tạo video lofi / study / sleep / rain dài (1 phút → 3 giờ hoặc tuỳ chỉnh, 720p → 4K)
từ ảnh (AI, procedural hoặc ảnh của bạn) + nhạc của bạn, có mưa động, chớp + sấm khớp nhau,
đồng hồ đếm ngược theo từng khung hình và logo **huyenit**. Render bằng FFmpeg trên máy của bạn.

> Thư mục này là ứng dụng riêng (Next.js + FastAPI), **không** nằm trong site tĩnh GameVui/OMNIHUB
> và không được deploy lên GitHub Pages (cần máy chủ Python + FFmpeg).

## Cấu trúc

```
lofi-studio/
  backend/   FastAPI + SQLAlchemy + SQLite (đổi sang PostgreSQL bằng biến môi trường) + hàng đợi render FFmpeg
    app/main.py            API
    app/models.py          15 bảng (UUID, created_at/updated_at, status, JSON)
    app/prompts.py         9 phong cách × 15 chủ đề, sinh 4–8 prompt cùng bộ nhận diện
    app/providers/         procedural (offline) · ComfyUI · Hugging Face · OpenAI · (Kling/Seedance/Runway/Wan: chưa tích hợp)
    app/render/effects.py  clip hạt lặp liền mạch (mưa, giọt nước, tuyết, bụi, đom đóm, lá, tàn lửa, hơi nước, mây, sóng), mặt nạ vùng, lịch chớp/sấm
    app/render/audio.py    tiếng môi trường tổng hợp (mưa, gió, sóng, lò sưởi, đêm), sấm, vòng nhạc demo, làm vòng lặp liền mạch
    app/render/builder.py  dựng filter_complex FFmpeg
    app/render/worker.py   hàng đợi, tiến độ, huỷ, log lỗi
    tests/test_api.py      pytest (có render thật + ffprobe)
  frontend/  Next.js 14 (App Router) + TypeScript + Tailwind + component kiểu shadcn + Framer Motion + Zustand
  e2e/workflow-a.mjs       kiểm thử Playwright toàn bộ Workflow A
```

## Cài đặt & chạy

Yêu cầu: Python 3.11+, Node 20+, **FFmpeg** (có libx264, drawtext) trong PATH.

```bash
# Backend
cd lofi-studio/backend
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --port 8000

# Frontend (cửa sổ khác)
cd lofi-studio/frontend
npm install
npm run build && npm start        # hoặc: npm run dev
# mở http://localhost:3000
```

Frontend chuyển tiếp `/api/*` sang `http://127.0.0.1:8000` (đổi bằng `LOFI_API_URL` lúc build).

### Biến môi trường (backend) — không có khoá nào viết cứng trong mã

| Biến | Ý nghĩa |
|---|---|
| `LOFI_DATA_DIR` | thư mục dữ liệu (ảnh, nhạc, cache hiệu ứng, video). Mặc định `backend/data` |
| `LOFI_DATABASE_URL` | mặc định SQLite; PostgreSQL: `postgresql+psycopg://user:pass@host/db` (cài thêm `psycopg[binary]`) |
| `FFMPEG_BIN`, `FFPROBE_BIN` | đường dẫn FFmpeg |
| `LOFI_FONT_SANS`, `LOFI_FONT_MONO`… | font cho logo/đồng hồ (mặc định Inter / JetBrains Mono / DejaVu nếu có) |
| `COMFYUI_URL`, `COMFYUI_CHECKPOINT` | ComfyUI cục bộ (SDXL) – tạo ảnh AI offline |
| `HF_TOKEN`, `HF_IMAGE_MODEL` | Hugging Face Inference |
| `OPENAI_API_KEY`, `OPENAI_IMAGE_MODEL` | OpenAI Images |
| `LOFI_CORS` | các origin được gọi API trực tiếp |

Nhà cung cấp chưa cấu hình sẽ báo **“chưa cấu hình / không kết nối được”** – app không bao giờ giả vờ đã tạo ảnh AI.
“Procedural” là bộ vẽ hình khối chạy offline, **không phải AI**, dùng để thử quy trình.

## Quy trình (Workflow A)

1. Dashboard → **Video mưa đêm 1 giờ** (tạo dự án từ mẫu Rainy Night Developer: mưa trong cửa sổ, giọt nước, bụi, chớp, đèn thở, tiếng mưa, sấm xa, đếm ngược 01:00:00).
2. Image Studio → **Tạo prompt** (4 biến thể) → **Tạo ảnh** → chọn ảnh → **Dùng ảnh này cho dự án**.
3. Music Studio → tải nhạc của bạn (MP3/WAV/FLAC) hoặc tạo vòng nhạc demo → **Áp dụng vào timeline**.
4. Video Studio → xem thử trên canvas, chỉnh clip (kéo/cắt trên timeline 9 track), **Xem thử 10s** (render thật 640×360) → **Render**.

## Render hoạt động thế nào

- **Mưa không phủ toàn ảnh**: mỗi ảnh có `window_rect` (procedural tự biết; ảnh AI/ảnh tải lên thì bạn vẽ vùng cửa sổ trong Video Studio). Hạt được trộn kiểu *screen* rồi `maskedmerge` qua mặt nạ viền mềm.
- **Chớp + sấm**: một lịch sự kiện chu kỳ 96 s dùng chung cho `eq=brightness` (hình) và đường bao âm lượng tiếng sấm (đến trễ 1,5–4 s).
- **Đồng hồ đếm ngược**: `drawtext` với biểu thức `%{eif:…}` tính theo `t` của từng khung → không phải chữ tĩnh.
- **Chế độ lặp (nhanh)**: khi chỉ có 1 ảnh nền, bước 1 dựng một đoạn hình 8/24/96 s lặp liền mạch (hạt có chu kỳ 4 s), bước 2 phát lặp đoạn đó + đồng hồ + chữ + trộn âm thanh. Ảnh tĩnh chỉ giải mã/co giãn một lần (bộ lọc `loop`).
- **Âm thanh**: nhạc được cắt in/out, nối đuôi vào đầu bằng crossfade để lặp liền mạch, fade, EQ 3 dải, reverb (`aecho`), compressor, chuẩn hoá −14 LUFS (`loudnorm`). Xuất H.264 yuv420p + AAC 192 kbps 48 kHz, `+faststart`.
- Tiến độ đọc từ `-progress`, huỷ được, lưu 4000 ký tự cuối log khi lỗi, render lại từ snapshot cấu hình. Tên file `HuyenIT_<Scene>_<1H>_<id>.mp4`.

## Kiểm thử

```bash
cd backend && .venv/bin/pytest -q                 # 7 test, có render thật + ffprobe
# với backend :8000 và frontend :3000 đang chạy:
NODE_PATH=$(npm root -g) node e2e/workflow-a.mjs /tmp   # 20 kiểm tra Workflow A
```

Đã đo trên máy test (4 nhân CPU, không GPU): video 10 phút 1080p có mưa + giọt nước + bụi + chớp + đèn thở + đếm ngược
→ ~8,5 phút (bước dựng đoạn lặp 96 s mất ~3,4 phút, phần còn lại ≈ 2× thời gian thực). Ước tính 1 giờ 1080p ≈ 30–35 phút,
file ≈ 2 GB/giờ (~4,5 Mbps). Xem thử 10 s 640×360 ≈ 8 s.

## Chưa làm / giới hạn

- Chưa thử với ComfyUI, Hugging Face, OpenAI thật (không có khoá/GPU trong môi trường phát triển); Kling/Seedance/Runway/Wan chỉ là chỗ chờ.
- Khung xem trước trên canvas là mô phỏng gần đúng; bản render FFmpeg mới là chuẩn.
- Chưa có đăng nhập nhiều người dùng (bảng `users` có sẵn, mặc định 1 người dùng cục bộ). Hàng đợi chạy 1 job một lúc, trong tiến trình API.
- Chưa render bằng GPU (NVENC) và chưa thử 4K/3 giờ thật (chỉ thử tới 10 phút 1080p).
- Nhạc: chỉ dùng nhạc bạn sở hữu / miễn phí bản quyền / có giấy phép. Vòng nhạc demo do thuật toán tạo, không bản quyền.

## Bản chạy trên trình duyệt (GitHub Pages, miễn phí)

Có bản rút gọn chạy hoàn toàn trên trình duyệt ở `app/lofistudio/` trong site OmniHub
(`https://huyenit2016.github.io/gamevui/app/lofistudio/`): ảnh nền bạn tải lên, cùng bộ hiệu ứng, đồng hồ, logo,
nhạc + tiếng môi trường, xuất MP4 tới 10 phút bằng WebCodecs. Không cần máy chủ; video dài hơn 10 phút hoặc 4K nên dùng bản FastAPI + FFmpeg ở đây.
