// Phân tích âm thanh: đường bao mức âm (dB mỗi 10 ms) và tìm các đoạn im lặng cần cắt.
import { Input, BlobSource, ALL_FORMATS, AudioBufferSink } from '../../mp3video/vendor/mediabunny.min.mjs';
export const HOP = 0.01;

export async function probe(file) {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  const v = await input.getPrimaryVideoTrack();
  if (!v) throw new Error('Không có hình trong file này');
  const a = await input.getPrimaryAudioTrack();
  const dur = await input.computeDuration();
  return { input, dur, w: v.displayWidth, h: v.displayHeight, hasAudio: !!a, audio: a, video: v };
}

/** Đường bao dB (một giá trị cho mỗi HOP giây). */
export async function envelope(info, onProgress, isCancelled) {
  const n = Math.ceil(info.dur / HOP) + 2, sum = new Float64Array(n), cnt = new Uint32Array(n);
  if (info.hasAudio) {
    const sr = info.audio.sampleRate, hopN = sr * HOP, sink = new AudioBufferSink(info.audio);
    for await (const { buffer, timestamp } of sink.buffers(0)) {
      if (isCancelled && isCancelled()) throw new Error('cancel');
      const nc = buffer.numberOfChannels, len = buffer.length, base = Math.round(timestamp * sr);
      const ch = []; for (let c = 0; c < nc; c++) ch.push(buffer.getChannelData(c));
      for (let i = 0; i < len; i++) {
        let x = 0; for (let c = 0; c < nc; c++) x += ch[c][i];
        x /= nc;
        const k = Math.floor((base + i) / hopN);
        if (k >= 0 && k < n) { sum[k] += x * x; cnt[k]++; }
      }
      if (onProgress) onProgress(Math.min(1, timestamp / info.dur));
    }
  }
  const env = new Float32Array(n);
  for (let k = 0; k < n; k++) env[k] = cnt[k] ? 10 * Math.log10(sum[k] / cnt[k] + 1e-10) : -100;
  return env;
}

/** Ngưỡng tự động: giữa mức nền (im lặng) và mức nói. */
export function autoThreshold(env) {
  const s = Float32Array.from(env).sort();
  const q = (p) => s[Math.min(s.length - 1, Math.floor(s.length * p))];
  const noise = q(0.15), speech = q(0.9);
  return Math.max(-55, Math.min(-22, noise + (speech - noise) * 0.25));
}

/** Các đoạn im lặng cần cắt: [{s,e}] theo giây. */
export function findSilences(env, dur, { thr, minSil, padB, padA }) {
  const out = [], n = Math.min(env.length, Math.ceil(dur / HOP));
  let i = 0;
  while (i < n) {
    if (env[i] > thr) { i++; continue; }
    let j = i; while (j < n && env[j] <= thr) j++;
    const t0 = i * HOP, t1 = Math.min(dur, j * HOP);
    if (t1 - t0 >= minSil) {
      const s = t0 <= 0.001 ? 0 : t0 + padA, e = t1 >= dur - 0.001 ? dur : t1 - padB;
      if (e - s >= 0.05) out.push({ s, e });
    }
    i = j;
  }
  return out;
}

export function mergeIntervals(a) {
  const s = a.filter((x) => x.e > x.s).map((x) => ({ s: x.s, e: x.e })).sort((p, q) => p.s - q.s), r = [];
  for (const x of s) { const l = r[r.length - 1]; if (l && x.s <= l.e + 1e-6) l.e = Math.max(l.e, x.e); else r.push(x); }
  return r;
}
export function subtractIntervals(a, b) {
  let r = a.map((x) => ({ s: x.s, e: x.e }));
  for (const k of mergeIntervals(b)) {
    const nr = [];
    for (const x of r) {
      if (k.e <= x.s || k.s >= x.e) { nr.push(x); continue; }
      if (k.s > x.s) nr.push({ s: x.s, e: k.s });
      if (k.e < x.e) nr.push({ s: k.e, e: x.e });
    }
    r = nr;
  }
  return r;
}
/** Các đoạn GIỮ LẠI = toàn video trừ các đoạn cắt. */
export function keepRanges(dur, cuts) {
  return subtractIntervals([{ s: 0, e: dur }], cuts).filter((x) => x.e - x.s > 0.04).map((x) => ({ a: x.s, b: x.e }));
}
