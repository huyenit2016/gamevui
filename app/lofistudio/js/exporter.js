// Chọn codec, chạy Worker xuất video (WebCodecs, nhanh hơn thời gian thực); dự phòng MediaRecorder (thời gian thực).
import { createRenderer } from './render.js';

export function videoBitrate(w, h) {
  return Math.min(12e6, Math.max(2.5e6, Math.round((8e6 * w * h) / (1920 * 1080))));
}

export async function pickCodecs(w, h, sampleRate) {
  if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
  const bitrate = videoBitrate(w, h);
  let video = null;
  for (const v of [
    { codec: 'avc1.640034', container: 'mp4', mb: 'avc' },
    { codec: 'avc1.640028', container: 'mp4', mb: 'avc' },
    { codec: 'avc1.42E034', container: 'mp4', mb: 'avc' },
    { codec: 'vp09.00.40.08', container: 'webm', mb: 'vp9' },
  ]) {
    try { const r = await VideoEncoder.isConfigSupported({ codec: v.codec, width: w, height: h, bitrate, framerate: 30 }); if (r && r.supported) { video = v; break; } } catch (_) {}
  }
  if (!video) return null;
  let audio = null;
  for (const a of video.container === 'mp4' ? [{ codec: 'mp4a.40.2', mb: 'aac' }, { codec: 'opus', mb: 'opus' }] : [{ codec: 'opus', mb: 'opus' }]) {
    try { const r = await AudioEncoder.isConfigSupported({ codec: a.codec, sampleRate, numberOfChannels: 2, bitrate: 192000 }); if (r && r.supported) { audio = a; break; } } catch (_) {}
  }
  if (!audio) return null;
  return { video: { ...video, bitrate }, audio: { ...audio, bitrate: 192000 }, container: video.container,
    ext: video.container === 'mp4' ? 'mp4' : 'webm', mime: video.container === 'mp4' ? 'video/mp4' : 'video/webm' };
}

export function exportWebCodecs(payload, onProgress) {
  const worker = new Worker(new URL('./export-worker.js', import.meta.url), { type: 'module' });
  let settled = false, res, rej;
  const promise = new Promise((a, b) => { res = a; rej = b; });
  const end = () => { settled = true; worker.terminate(); };
  worker.onmessage = (e) => {
    const m = e.data;
    if (m.type === 'progress') onProgress && onProgress(m.done, m.total, m.elapsed);
    else if (m.type === 'done') { end(); res({ blob: new Blob([m.buffer], { type: m.mime }), ext: m.ext, mode: 'WebCodecs' }); }
    else if (m.type === 'cancelled') { end(); const er = new Error('Đã huỷ'); er.cancelled = true; rej(er); }
    else if (m.type === 'error') { end(); rej(new Error(m.message || 'Lỗi mã hoá')); }
  };
  worker.onerror = (e) => { if (!settled) { end(); rej(new Error(e.message || 'Worker lỗi')); } };
  const transfer = payload.channels.map((c) => c.buffer);
  if (payload.bg) transfer.push(payload.bg);
  worker.postMessage({ type: 'start', payload }, transfer);
  return { promise, cancel: () => { if (!settled) worker.postMessage({ type: 'cancel' }); } };
}

/** Dự phòng: ghi theo thời gian thực bằng MediaRecorder (giữ tab mở suốt thời lượng video). */
export function exportRealtime({ W, H, fps, duration, st, bg, mix, onProgress }) {
  let stop = false, res, rej;
  const promise = new Promise((a, b) => { res = a; rej = b; });
  (async () => {
    if (typeof MediaRecorder === 'undefined') throw new Error('Trình duyệt không hỗ trợ ghi video (MediaRecorder).');
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    const render = createRenderer({ W, H, bg, st, duration });
    const ac = new AudioContext();
    const dest = ac.createMediaStreamDestination();
    const src = ac.createBufferSource(); src.buffer = mix; src.connect(dest);
    const mime = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
    const stream = new MediaStream([...cv.captureStream(fps).getVideoTracks(), ...dest.stream.getAudioTracks()]);
    const rec = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: videoBitrate(W, H) });
    const chunks = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const stopped = new Promise((r) => (rec.onstop = r));
    rec.start(1000); src.start(0);
    const start = ac.currentTime;
    await new Promise((done) => {
      const tick = () => {
        const t = ac.currentTime - start;
        render(ctx, Math.min(t, duration));
        onProgress && onProgress(Math.min(1, t / duration) * Math.round(duration * fps), Math.round(duration * fps));
        if (stop || t >= duration) return done();
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    try { src.stop(); } catch (_) {}
    rec.state !== 'inactive' && rec.stop();
    await stopped;
    ac.close(); stream.getTracks().forEach((t) => t.stop());
    if (stop) { const er = new Error('Đã huỷ'); er.cancelled = true; throw er; }
    const type = mime.startsWith('video/mp4') ? 'video/mp4' : 'video/webm';
    res({ blob: new Blob(chunks, { type }), ext: type === 'video/mp4' ? 'mp4' : 'webm', mode: 'MediaRecorder (thời gian thực)' });
  })().catch(rej);
  return { promise, cancel: () => { stop = true; } };
}
