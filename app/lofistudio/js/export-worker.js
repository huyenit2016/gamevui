// Web Worker: vẽ từng khung trên OffscreenCanvas, mã hoá bằng VideoEncoder/AudioEncoder, ghép MP4 bằng mediabunny.
// Thời gian của khung i = i/fps (không theo đồng hồ thật) → đồng hồ đếm ngược, tia chớp, tiếng sấm luôn khớp.
import {
  Output, BufferTarget, Mp4OutputFormat, WebMOutputFormat,
  EncodedVideoPacketSource, EncodedAudioPacketSource, EncodedPacket,
} from '../../mp3video/vendor/mediabunny.min.mjs';
import { createRenderer, makeCanvas } from './render.js';

let cancelled = false;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === 'cancel') { cancelled = true; return; }
  if (m.type === 'start') {
    try { await run(m.payload); }
    catch (err) { self.postMessage({ type: 'error', message: String((err && err.message) || err) }); }
  }
};

async function loadFonts(fonts) {
  if (!self.fonts || typeof FontFace === 'undefined') return;
  for (const f of fonts || []) {
    try { const ff = new FontFace(f.family, `url(${f.url})`, { weight: f.weight || '100 900' }); await ff.load(); self.fonts.add(ff); } catch (_) { /* dùng font máy */ }
  }
}

async function run(p) {
  cancelled = false;
  const { W, H, fps, duration, cfg, sampleRate, channels, st, bg, fonts } = p;
  await loadFonts(fonts);
  const total = Math.max(1, Math.round(duration * fps));
  const nSamples = channels[0].length, nc = channels.length;
  const canvas = makeCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const render = createRenderer({ W, H, bg, st, duration });

  const target = new BufferTarget();
  const output = new Output({ format: cfg.container === 'mp4' ? new Mp4OutputFormat({ fastStart: 'in-memory' }) : new WebMOutputFormat(), target });
  const vSrc = new EncodedVideoPacketSource(cfg.video.mb);
  output.addVideoTrack(vSrc, { frameRate: fps });
  const aSrc = new EncodedAudioPacketSource(cfg.audio.mb);
  output.addAudioTrack(aSrc);
  await output.start();

  let vq = Promise.resolve(), aq = Promise.resolve(), encErr = null;
  const onErr = (e) => { encErr = encErr || e; };
  const vEnc = new VideoEncoder({ output: (c, meta) => { vq = vq.then(() => vSrc.add(EncodedPacket.fromEncodedChunk(c), meta)).catch(onErr); }, error: onErr });
  vEnc.configure({ codec: cfg.video.codec, width: W, height: H, bitrate: cfg.video.bitrate, framerate: fps });
  const aEnc = new AudioEncoder({ output: (c, meta) => { aq = aq.then(() => aSrc.add(EncodedPacket.fromEncodedChunk(c), meta)).catch(onErr); }, error: onErr });
  aEnc.configure({ codec: cfg.audio.codec, sampleRate, numberOfChannels: nc, bitrate: cfg.audio.bitrate });

  const step = Math.max(1024, Math.round(sampleRate / 3));
  let ap = 0;
  const feed = async (until) => {
    while (ap < Math.min(until, nSamples) && !cancelled && !encErr) {
      const n = Math.min(step, nSamples - ap);
      const planar = new Float32Array(n * nc);
      for (let c = 0; c < nc; c++) planar.set(channels[c].subarray(ap, ap + n), c * n);
      const ad = new AudioData({ format: 'f32-planar', sampleRate, numberOfFrames: n, numberOfChannels: nc, timestamp: Math.round((ap * 1e6) / sampleRate), data: planar });
      aEnc.encode(ad); ad.close();
      ap += n;
      while (aEnc.encodeQueueSize > 8 && !cancelled && !encErr) await sleep(0);
    }
  };

  const fd = Math.round(1e6 / fps);
  const t0 = performance.now();
  let finished = false;
  try {
    for (let i = 0; i < total; i++) {
      if (cancelled || encErr) break;
      render(ctx, i / fps);
      await feed(Math.round(((i + 1) / fps) * sampleRate));
      const vf = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / fps), duration: fd });
      vEnc.encode(vf, { keyFrame: i % (fps * 2) === 0 });
      vf.close();
      while (vEnc.encodeQueueSize > 4 && !cancelled && !encErr) await sleep(0);
      if (i % 60 === 0) await vq;
      if (i % 15 === 0 || i === total - 1) self.postMessage({ type: 'progress', done: i + 1, total, elapsed: performance.now() - t0 });
    }
    if (!cancelled && !encErr) { await feed(nSamples); await vEnc.flush(); await aEnc.flush(); }
    await vq; await aq;
    if (encErr) throw encErr;
    if (cancelled) { await output.cancel(); self.postMessage({ type: 'cancelled' }); finished = true; return; }
    await output.finalize();
    const buffer = target.buffer;
    finished = true;
    self.postMessage({ type: 'done', buffer, mime: cfg.mime, ext: cfg.ext, elapsed: performance.now() - t0 }, [buffer]);
  } finally {
    try { vEnc.state !== 'closed' && vEnc.close(); } catch (_) {}
    try { aEnc.state !== 'closed' && aEnc.close(); } catch (_) {}
    if (!finished) { try { await output.cancel(); } catch (_) {} }
    if (bg && bg.close) bg.close();
  }
}
