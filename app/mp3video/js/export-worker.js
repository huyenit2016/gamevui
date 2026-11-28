// Web Worker: vẽ từng khung hình trên OffscreenCanvas, mã hoá bằng VideoEncoder/AudioEncoder
// và ghép file bằng mediabunny. Toạ độ thời gian lấy từ CHỈ SỐ khung (i/fps), không dùng đồng hồ thật.
import {
  Output, BufferTarget, Mp4OutputFormat, WebMOutputFormat,
  EncodedVideoPacketSource, EncodedAudioPacketSource, EncodedPacket,
} from '../vendor/mediabunny.min.mjs';
import { renderFrame, prepareBackground, makeCanvas } from './renderer.js';

let cancelled = false;

self.onmessage = async e => {
  const m = e.data;
  if (m.type === 'cancel') { cancelled = true; return; }
  if (m.type === 'start') {
    try {
      await run(m.payload);
    } catch (err) {
      self.postMessage({ type: 'error', message: String(err && err.message ? err.message : err) });
    }
  }
};

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function run(p) {
  cancelled = false;
  const { w, h, fps, duration, cfg, sampleRate, numberOfChannels, channels, settings, analysis, cover, title, artist, lyrics } = p;
  const totalFrames = Math.max(1, Math.round(duration * fps));
  const totalSamples = channels[0].length;

  // Chuẩn bị nền một lần; mọi khung dùng lại
  const data = { w, h, fps, settings, analysis, cover, title, artist, duration, lyrics, bg: null };
  data.bg = prepareBackground(data);
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');

  // ---- Bộ ghép file (mediabunny) ----
  const isMp4 = cfg.container === 'mp4';
  const target = new BufferTarget();
  const output = new Output({
    format: isMp4 ? new Mp4OutputFormat({ fastStart: 'in-memory' }) : new WebMOutputFormat(),
    target,
  });
  const vSrc = new EncodedVideoPacketSource(cfg.video.mb);
  output.addVideoTrack(vSrc, { frameRate: fps });
  const aSrc = new EncodedAudioPacketSource(cfg.audio.mb);
  output.addAudioTrack(aSrc);
  await output.start();

  // Hàng đợi ghi: đảm bảo gói được ghi đúng thứ tự, lỗi được truyền ra ngoài
  let vq = Promise.resolve(), aq = Promise.resolve(), encErr = null;
  const onErr = e => { encErr = encErr || e; };

  const vEnc = new VideoEncoder({
    output: (chunk, meta) => {
      vq = vq.then(() => vSrc.add(EncodedPacket.fromEncodedChunk(chunk), meta)).catch(onErr);
    },
    error: onErr,
  });
  vEnc.configure({ codec: cfg.video.codec, width: w, height: h, bitrate: cfg.video.bitrate, framerate: fps });

  const aEnc = new AudioEncoder({
    output: (chunk, meta) => {
      aq = aq.then(() => aSrc.add(EncodedPacket.fromEncodedChunk(chunk), meta)).catch(onErr);
    },
    error: onErr,
  });
  aEnc.configure({ codec: cfg.audio.codec, sampleRate, numberOfChannels, bitrate: cfg.audio.bitrate });

  // Đẩy âm thanh tới mốc thời gian mong muốn (theo số mẫu), chia khối khoảng 1/3 giây
  const nc = numberOfChannels;
  const chunkSamples = Math.max(1024, Math.round(sampleRate / 3));
  let ap = 0;
  const feedAudioUntil = async targetSample => {
    while (ap < Math.min(targetSample, totalSamples) && !cancelled && !encErr) {
      const n = Math.min(chunkSamples, totalSamples - ap);
      const planar = new Float32Array(n * nc);
      for (let c = 0; c < nc; c++) planar.set(channels[c].subarray(ap, ap + n), c * n);
      const ad = new AudioData({
        format: 'f32-planar', sampleRate, numberOfFrames: n, numberOfChannels: nc,
        timestamp: Math.round((ap * 1e6) / sampleRate), data: planar,
      });
      aEnc.encode(ad);
      ad.close();
      ap += n;
      // Giới hạn hàng đợi mã hoá âm thanh
      while (aEnc.encodeQueueSize > 8 && !cancelled && !encErr) await sleep(0);
    }
  };

  // ---- Vòng lặp khung hình ----
  const frameDur = Math.round(1e6 / fps);
  const started = performance.now();
  let finished = false;
  try {
    for (let i = 0; i < totalFrames; i++) {
      if (cancelled || encErr) break;
      const t = i / fps;                               // thời gian của khung i, theo chỉ số
      renderFrame(ctx, t, data);                       // hàm vẽ thuần theo t
      // Âm thanh đi trước hình một chút để hai luồng đan xen đều
      await feedAudioUntil(Math.round(((i + 1) / fps) * sampleRate));
      const vf = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / fps), duration: frameDur });
      vEnc.encode(vf, { keyFrame: i % (fps * 2) === 0 });
      vf.close();                                      // giải phóng ngay sau khi đưa vào bộ mã hoá
      // Backpressure: không để hàng đợi mã hoá phình to
      while (vEnc.encodeQueueSize > 4 && !cancelled && !encErr) await sleep(0);
      if (i % 60 === 0) await vq;
      if (i % fps === 0 || i === totalFrames - 1) {
        self.postMessage({ type: 'progress', done: i + 1, total: totalFrames, elapsed: performance.now() - started });
      }
    }
    if (!cancelled && !encErr) {
      await feedAudioUntil(totalSamples);
      await vEnc.flush();
      await aEnc.flush();
    }
    await vq;
    await aq;
    if (encErr) throw encErr;
    if (cancelled) {
      await output.cancel();
      self.postMessage({ type: 'cancelled' });
      finished = true;
      return;
    }
    await output.finalize();
    const buffer = target.buffer;
    finished = true;
    self.postMessage({ type: 'done', buffer, mime: cfg.mime, ext: cfg.ext }, [buffer]);
  } finally {
    // Dọn tài nguyên dù thành công, hủy hay lỗi
    try { vEnc.state !== 'closed' && vEnc.close(); } catch (_) {}
    try { aEnc.state !== 'closed' && aEnc.close(); } catch (_) {}
    if (!finished) { try { await output.cancel(); } catch (_) {} }
    if (data.cover && data.cover.close) data.cover.close();
  }
}
