// Xuất video bằng WebCodecs (nhanh hơn thời gian thực) trong Web Worker.
// Phía trang chính: chọn codec được hỗ trợ, khởi động Worker, nhận tiến độ và file kết quả.
// Vòng vẽ + mã hoá + ghép file nằm trong export-worker.js.

/** Bitrate video theo số điểm ảnh: ~8 Mbps cho 1080p, tối thiểu 2 Mbps. */
export function videoBitrate(w, h) {
  const b = Math.round((8e6 * (w * h)) / (1920 * 1080));
  return Math.min(12e6, Math.max(2e6, b));
}

/**
 * Chọn tổ hợp codec được trình duyệt hỗ trợ bằng isConfigSupported.
 * Ưu tiên MP4 (H.264 + AAC); nếu không có H.264 thì WebM (VP9 + Opus).
 * Trả về null nếu không có tổ hợp nào → dùng MediaRecorder.
 */
export async function pickWebCodecs(w, h, sampleRate, numberOfChannels) {
  if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
  const bitrate = videoBitrate(w, h);
  const videoOpts = [
    { codec: 'avc1.640034', container: 'mp4', mb: 'avc' },   // H.264 High, level 5.2 (đủ cho 1080p cả hai chiều)
    { codec: 'avc1.640028', container: 'mp4', mb: 'avc' },   // H.264 High, level 4.0
    { codec: 'vp09.00.40.08', container: 'webm', mb: 'vp9' },
  ];
  let video = null;
  for (const v of videoOpts) {
    try {
      const r = await VideoEncoder.isConfigSupported({ codec: v.codec, width: w, height: h, bitrate, framerate: 30 });
      if (r && r.supported) { video = v; break; }
    } catch (_) { /* codec không được hiểu → thử tiếp */ }
  }
  if (!video) return null;
  const audioOpts = video.container === 'mp4'
    ? [{ codec: 'mp4a.40.2', mb: 'aac' }, { codec: 'opus', mb: 'opus' }]
    : [{ codec: 'opus', mb: 'opus' }];
  const audioBitrate = 192000;
  const nc = Math.max(1, Math.min(2, numberOfChannels));
  let audio = null;
  for (const a of audioOpts) {
    try {
      const r = await AudioEncoder.isConfigSupported({ codec: a.codec, sampleRate, numberOfChannels: nc, bitrate: audioBitrate });
      if (r && r.supported) { audio = a; break; }
    } catch (_) { /* thử tiếp */ }
  }
  if (!audio) return null;
  return {
    video: { ...video, bitrate },
    audio: { ...audio, bitrate: audioBitrate },
    container: video.container,
    ext: video.container === 'mp4' ? 'mp4' : 'webm',
    mime: video.container === 'mp4' ? 'video/mp4' : 'video/webm',
  };
}

/**
 * Bắt đầu xuất trong Worker.
 * @returns {{promise: Promise<{blob: Blob, ext: string, mode: string}>, cancel: () => void}}
 *   promise bị từ chối với lỗi có thuộc tính cancelled=true khi người dùng hủy.
 */
export function startWebCodecsExport(payload, { onProgress } = {}) {
  const worker = new Worker(new URL('./export-worker.js', import.meta.url), { type: 'module' });
  let settled = false;
  let cancelRequested = false;
  let resolveFn, rejectFn;
  const promise = new Promise((res, rej) => { resolveFn = res; rejectFn = rej; });

  const finish = () => { settled = true; worker.terminate(); };

  worker.onmessage = e => {
    const m = e.data;
    if (m.type === 'progress') {
      if (onProgress) onProgress(m.done, m.total);
    } else if (m.type === 'done') {
      finish();
      resolveFn({ blob: new Blob([m.buffer], { type: m.mime }), ext: m.ext, mode: 'webcodecs' });
    } else if (m.type === 'cancelled') {
      finish();
      const err = new Error('Đã hủy');
      err.cancelled = true;
      rejectFn(err);
    } else if (m.type === 'error') {
      finish();
      rejectFn(new Error(m.message || 'Lỗi không rõ khi mã hoá'));
    }
  };
  worker.onerror = e => {
    if (settled) return;
    finish();
    rejectFn(new Error(e.message || 'Worker gặp lỗi'));
  };

  // Chuyển quyền sở hữu các mảng lớn sang Worker
  const transfer = [...payload.channels.map(c => c.buffer), payload.analysis.bands.buffer, payload.analysis.wave.buffer];
  if (payload.cover) transfer.push(payload.cover);
  worker.postMessage({ type: 'start', payload }, transfer);

  return {
    promise,
    cancel() {
      if (settled || cancelRequested) return;
      cancelRequested = true;
      worker.postMessage({ type: 'cancel' });
    },
  };
}
