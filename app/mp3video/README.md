# Tạo video từ nhạc MP3

Web app chạy **100% trên trình duyệt** (HTML + CSS + JavaScript thuần, ES modules, không framework, không backend).
Chọn file MP3 + ảnh nền (tuỳ chọn) + lời .lrc/.srt (tuỳ chọn), chọn hiệu ứng, xem trước, rồi xuất MP4 có hình động theo nhạc.

## Chạy

Từ thư mục gốc của repo:

```bash
npx serve .            # hoặc: python -m http.server
```

Mở `http://localhost:…/app/mp3video/`. Cần chạy qua HTTP (không mở trực tiếp file `index.html`) vì Worker và module ES không chạy từ `file://`.

## Cấu trúc

| File | Vai trò |
|---|---|
| `index.html`, `style.css` | Giao diện: bảng điều khiển bên trái, khung xem trước giữ đúng tỉ lệ bên phải |
| `js/main.js` | Gắn UI, quản lý trạng thái, điều phối xuất |
| `js/audio-loader.js` | Giải mã MP3 bằng `AudioContext.decodeAudioData`, trả về PCM, duration, sampleRate |
| `js/analyzer.js` | FFT radix-2 tự viết, cửa sổ Hann, fftSize 2048, 64 dải tần theo thang log, làm mượt tăng nhanh/giảm chậm. Tính trước phổ và dạng sóng cho từng frame (30 fps) |
| `js/renderer.js` | `renderFrame(ctx, t, data)` là hàm thuần theo thời gian; bốn kiểu hiệu ứng là bốn hàm riêng |
| `js/lyrics.js` | Parse `.lrc` (nhiều mốc, thẻ `offset`) và `.srt`; `lyricAt(lines, t)` |
| `js/preview.js` | Xem trước: `<audio>` làm đồng hồ, rAF vẽ lại theo `audio.currentTime` |
| `js/exporter-webcodecs.js` | Chọn codec bằng `isConfigSupported`, khởi động Worker xuất |
| `js/export-worker.js` | Worker: vẽ `OffscreenCanvas`, mã hoá `VideoEncoder` + `AudioEncoder`, ghép file bằng mediabunny |
| `js/exporter-mediarecorder.js` | Phương án dự phòng: `canvas.captureStream()` + `MediaStreamAudioDestinationNode` |
| `vendor/mediabunny.min.mjs` | Thư viện mediabunny 1.66.5 (MPL-2.0), phục vụ cục bộ theo quy tắc của repo |
| `test/` | Kiểm thử FFT và parser lời (`node --test`) |

Nguyên tắc: **timestamp lấy từ chỉ số khung** (`i / fps`), không dùng đồng hồ thật, nên hình và tiếng không lệch theo thời gian. Analyzer chạy một lần, cả preview lẫn xuất file dùng cùng dữ liệu nên hình khớp nhau.

## Kiểm thử

```bash
node --test app/mp3video/test/fft.test.mjs app/mp3video/test/lyrics.test.mjs
```

- FFT: sóng sin 440 Hz cho đỉnh đúng dải; kết quả khớp DFT trực tiếp.
- Lời: LRC/SRT, nhiều mốc trên một dòng, thẻ offset, tra cứu theo thời gian.

Kiểm thử trình duyệt (Playwright) đã chạy ở thư mục tạm, không đưa vào repo.

## Trình duyệt hỗ trợ

- **Xuất nhanh (WebCodecs):** Chrome, Edge (phiên bản mới). Ưu tiên MP4 H.264 + AAC; nếu trình duyệt không có AAC thì dùng Opus trong MP4; nếu không có H.264 thì dùng WebM VP9 + Opus.
- **Dự phòng (MediaRecorder):** Firefox, Safari và các trình duyệt không có WebCodecs. Xuất theo **thời gian thực**: phải giữ tab mở cho đến khi xong.
- Xem trước và chọn file: mọi trình duyệt hiện đại. Giải mã MP3 phụ thuộc trình duyệt.

## Kết quả đã đo (Chromium headless, GPU phần mềm)

| Thử nghiệm | Kết quả |
|---|---|
| Bài 180 s, 1080×1920 (9:16), WebCodecs | 52,8 s (nhanh hơn thời gian thực khoảng 3,4 lần); ffprobe: H.264 1080×1920, 5400 khung, 180,02 s |
| Bài 8 s, 720p, WebCodecs | 1,4 s; 240 khung đúng 8,0 s, âm thanh Opus 8,0 s; giải mã không lỗi |
| Dự phòng MediaRecorder, 8 s | 8,1 s (thời gian thực); VP9 1920×1080, giải mã không lỗi |
| Hủy giữa chừng; xuất 4 lần liên tiếp | Hủy hoạt động; heap JS không tăng |

Chưa kiểm tra: phát trong VLC và tải lên YouTube (cần thử thủ công với file tải về), GPU và trình duyệt thật ngoài Chromium headless.

## Giới hạn đã biết

- Dải âm thanh tối đa 2 kênh (mono hoặc stereo); kênh thứ ba trở lên bị gộp về stereo.
- Video xuất ở 30 fps. Bài rất dài (hơn 10 phút) cần nhiều bộ nhớ vì mediabunny giữ file trong RAM trước khi tải về.
- Font chữ dùng font của hệ thống (không tải font từ ngoài) để không phụ thuộc mạng.
- Chưa có kiểu hiệu ứng theo mùa, chèn logo, hay xuất nhiều file một lúc.
