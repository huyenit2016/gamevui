// Phương án dự phòng khi WebCodecs không dùng được: MediaRecorder ghi canvas.captureStream()
// cùng âm thanh từ MediaStreamAudioDestinationNode. Chạy THEO THỜI GIAN THỰC nên phải giữ tab mở.
import { renderFrame, prepareBackground } from './renderer.js';

/** Chọn định dạng mà MediaRecorder hỗ trợ (ưu tiên MP4 nếu trình duyệt có, ví dụ Safari). */
function pickMime() {
  const opts = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  for (const m of opts) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) return m;
  }
  return '';
}

/**
 * @returns {{promise: Promise<{blob: Blob, ext: string, mode: string}>, cancel: () => void}}
 */
export function startMediaRecorderExport({ w, h, fps, duration, channels, sampleRate, data, onProgress }) {
  let cancelled = false, stopFn = null;
  let resolveFn, rejectFn;
  const promise = new Promise((res, rej) => { resolveFn = res; rejectFn = rej; });

  (async () => {
    if (typeof MediaRecorder === 'undefined') throw new Error('Trình duyệt không có MediaRecorder');
    // Phải là canvas HTML thường: captureStream() không có trên OffscreenCanvas
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const drawData = { ...data, w, h, bg: prepareBackground({ ...data, w, h }) };

    // Âm thanh: nạp PCM vào AudioBuffer, phát qua một node đích để thu vào stream
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    const dest = ac.createMediaStreamDestination();
    const buf = ac.createBuffer(channels.length, channels[0].length, sampleRate);
    channels.forEach((c, i) => buf.copyToChannel(c, i));
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.connect(dest);

    const stream = new MediaStream([...canvas.captureStream(fps).getVideoTracks(), ...dest.stream.getAudioTracks()]);
    const mime = pickMime();
    const rec = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: 8e6 });
    const chunks = [];
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    const stopped = new Promise(r => { rec.onstop = r; });
    stopFn = () => { cancelled = true; };

    const total = Math.max(1, Math.round(duration * fps));
    rec.start(1000);
    src.start(0);
    const t0 = ac.currentTime;
    // Vẽ theo đồng hồ âm thanh để hình khớp với tiếng
    await new Promise(resolve => {
      let last = -1;
      const tick = () => {
        const t = ac.currentTime - t0;
        const frame = Math.min(total, Math.floor(t * fps));
        if (frame !== last) {
          last = frame;
          renderFrame(ctx, frame / fps, drawData);
          if (onProgress) onProgress(frame, total);
        }
        if (cancelled || t >= duration) return resolve();
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    try { src.stop(); } catch (_) {}
    if (rec.state !== 'inactive') rec.stop();
    await stopped;
    ac.close().catch(() => {});
    stream.getTracks().forEach(tr => tr.stop());
    if (cancelled) {
      const err = new Error('Đã hủy');
      err.cancelled = true;
      throw err;
    }
    const type = mime && mime.startsWith('video/mp4') ? 'video/mp4' : 'video/webm';
    resolveFn({ blob: new Blob(chunks, { type }), ext: type === 'video/mp4' ? 'mp4' : 'webm', mode: 'mediarecorder' });
  })().catch(rejectFn);

  return {
    promise,
    cancel() { if (stopFn) stopFn(); },
  };
}
