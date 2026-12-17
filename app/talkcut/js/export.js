// Xuất video: giải mã từng đoạn GIỮ LẠI, vẽ lại từng khung (nền mờ, phụ đề, text), mã hoá bằng WebCodecs, ghép MP4/WebM bằng mediabunny.
import {
  Input, BlobSource, ALL_FORMATS, CanvasSink, AudioBufferSink, Output, BufferTarget, Mp4OutputFormat, WebMOutputFormat,
  CanvasSource, AudioBufferSource, canEncodeVideo, canEncodeAudio, QUALITY_HIGH, QUALITY_MEDIUM,
} from '../../mp3video/vendor/mediabunny.min.mjs';
import { drawFrame } from './compose.js';

const OUT_SR = 48000;

export async function pickCodecs(W, H) {
  const avc = await canEncodeVideo('avc', { width: W, height: H }).catch(() => false);
  const aac = await canEncodeAudio('aac').catch(() => false);
  const opus = await canEncodeAudio('opus').catch(() => false);
  if (avc && aac) return { container: 'mp4', vcodec: 'avc', acodec: 'aac', ext: 'mp4', mime: 'video/mp4' };
  const vp9 = await canEncodeVideo('vp9', { width: W, height: H }).catch(() => false);
  if (vp9 && opus) return { container: 'webm', vcodec: 'vp9', acodec: 'opus', ext: 'webm', mime: 'video/webm' };
  if (avc && opus) return { container: 'mp4', vcodec: 'avc', acodec: 'opus', ext: 'mp4', mime: 'video/mp4' };
  throw new Error('Trình duyệt này không có bộ mã hoá video (WebCodecs). Hãy dùng Chrome hoặc Edge bản mới.');
}

/** Lấy mẫu âm thanh trong [a, a+span) của nguồn rồi đổi về OUT_SR, nGiây ra = n mẫu (resample tuyến tính, có tính tốc độ). */
async function audioSlice(sink, track, a, span, nOut) {
  const sr = track.sampleRate, nc = Math.min(2, track.numberOfChannels), nSrc = Math.ceil(span * sr) + 4;
  const src = Array.from({ length: nc }, () => new Float32Array(nSrc));
  for await (const { buffer, timestamp } of sink.buffers(a, a + span + 0.05)) {
    const off = Math.round((timestamp - a) * sr), len = buffer.length;
    for (let c = 0; c < nc; c++) {
      const d = buffer.getChannelData(Math.min(c, buffer.numberOfChannels - 1));
      for (let i = Math.max(0, -off); i < len; i++) { const k = off + i; if (k >= nSrc) break; src[c][k] = d[i]; }
    }
  }
  const step = (span * sr) / nOut, ab = new AudioBuffer({ length: nOut, numberOfChannels: nc, sampleRate: OUT_SR }), fade = Math.min(nOut >> 1, Math.round(OUT_SR * 0.004));
  for (let c = 0; c < nc; c++) {
    const o = new Float32Array(nOut), s = src[c];
    for (let i = 0; i < nOut; i++) { const p = i * step, k = Math.floor(p), f = p - k; o[i] = s[k] * (1 - f) + (s[k + 1] || 0) * f; }
    for (let i = 0; i < fade; i++) { const g = i / fade; o[i] *= g; o[nOut - 1 - i] *= g; }
    ab.copyToChannel(o, c);
  }
  return ab;
}

/**
 * clips: [{ file, ranges:[{a,b}], captions:[{s,e,text}], texts:[{text,start,end,x,y,size,color,font}] }]
 * cfg: { W, H, fps, fit, capOn, capStyle, speed, quality }
 */
export async function exportClips(clips, cfg, onProgress, isCancelled) {
  const { W, H, fps, speed } = cfg;
  const codec = await pickCodecs(W, H);
  const fmt = codec.container === 'mp4' ? new Mp4OutputFormat({ fastStart: 'in-memory' }) : new WebMOutputFormat();
  const target = new BufferTarget(), output = new Output({ format: fmt, target });
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const vSrc = new CanvasSource(canvas, { codec: codec.vcodec, bitrate: cfg.quality >= 1080 ? 9e6 : 5e6, keyFrameInterval: 2 });
  output.addVideoTrack(vSrc, { frameRate: fps });
  let aSrc = null;
  const nF = clips.map((c) => c.ranges.map((r) => Math.max(1, Math.round(((r.b - r.a) / speed) * fps))));
  const totalFrames = nF.flat().reduce((a, b) => a + b, 0);
  // âm thanh: chỉ thêm track khi video đầu tiên có tiếng
  const inputs = [];
  for (const c of clips) {
    const input = new Input({ source: new BlobSource(c.file), formats: ALL_FORMATS });
    const v = await input.getPrimaryVideoTrack(), a = await input.getPrimaryAudioTrack();
    inputs.push({ input, v, a });
  }
  if (inputs.some((x) => x.a)) { aSrc = new AudioBufferSource({ codec: codec.acodec, bitrate: 128e3 }); output.addAudioTrack(aSrc); }
  await output.start();

  let done = 0, outF = 0;
  for (let ci = 0; ci < clips.length; ci++) {
    const c = clips[ci], { v, a } = inputs[ci];
    const k = Math.min(1, Math.max(W, H) * 1.0 / Math.max(v.displayWidth, v.displayHeight));
    const sink = new CanvasSink(v, { width: Math.max(2, Math.round(v.displayWidth * k)), height: Math.max(2, Math.round(v.displayHeight * k)), fit: 'fill' });
    const aSink = a ? new AudioBufferSink(a) : null;
    const clipStartF = outF;
    for (let ri = 0; ri < c.ranges.length; ri++) {
      const { a: ra, b: rb } = c.ranges[ri], n = nF[ci][ri];
      const it = sink.canvases(ra, rb + 0.2)[Symbol.asyncIterator]();
      let cur = (await it.next()).value, nxt = (await it.next()).value;
      for (let f = 0; f < n; f++) {
        if (isCancelled && isCancelled()) { try { await it.return(); } catch (_) {} throw new Error('cancel'); }
        const srcT = ra + (f / fps) * speed, outT = (outF - clipStartF + f) / fps;
        while (nxt && nxt.timestamp <= srcT + 1e-6) { cur = nxt; nxt = (await it.next()).value; }
        const cap = cfg.capOn ? (c.captions || []).find((x) => srcT >= x.s && srcT < x.e) : null;
        const texts = (c.texts || []).filter((t) => outT >= t.start && outT < t.end);
        drawFrame(ctx, W, H, cur ? cur.canvas : null, cur ? cur.canvas.width : 0, cur ? cur.canvas.height : 0, { fit: cfg.fit, caption: cap, style: cfg.capStyle, texts });
        await vSrc.add((outF + f) / fps, 1 / fps);
        if ((++done & 7) === 0) { onProgress && onProgress(done / totalFrames); await new Promise((r) => setTimeout(r)); }
      }
      try { await it.return(); } catch (_) {}
      if (aSrc) {
        const nOut = Math.round((n / fps) * OUT_SR);
        if (aSink) await aSrc.add(await audioSlice(aSink, a, ra, (n / fps) * speed, nOut));
        else await aSrc.add(new AudioBuffer({ length: nOut, numberOfChannels: 1, sampleRate: OUT_SR }));
      }
      outF += n;
    }
  }
  await output.finalize();
  for (const x of inputs) { try { x.input.dispose && x.input.dispose(); } catch (_) {} }
  onProgress && onProgress(1);
  return { blob: new Blob([target.buffer], { type: codec.mime }), ext: codec.ext, frames: outF, seconds: outF / fps };
}
