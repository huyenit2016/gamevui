// Phân tích âm thanh trước: tính phổ (spectrum) và dạng sóng (waveform) cho từng frame hình.
// Chạy MỘT lần sau khi giải mã MP3; preview và xuất video dùng chung kết quả này,
// nên hình luôn khớp nhau và không phụ thuộc việc nhạc đang phát.

// FFT radix-2 tự viết (không dùng thư viện ngoài).
// Bảng twiddle tính sẵn để sai số không tích luỹ qua các tầng.
const tableCache = new Map();
function twiddles(n) {
  let t = tableCache.get(n);
  if (!t) {
    t = { cos: new Float64Array(n / 2), sin: new Float64Array(n / 2) };
    for (let k = 0; k < n / 2; k++) {
      const a = (-2 * Math.PI * k) / n;
      t.cos[k] = Math.cos(a);
      t.sin[k] = Math.sin(a);
    }
    tableCache.set(n, t);
  }
  return t;
}

/** FFT tại chỗ, `re`/`im` có độ dài N = 2^k. */
export function fftInPlace(re, im) {
  const n = re.length;
  // Hoán vị theo thứ tự bit đảo ngược
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  const { cos, sin } = twiddles(n);
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const step = n / len; // bước nhảy trong bảng twiddle
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < half; k++) {
        const wr = cos[k * step], wi = sin[k * step];
        const a = i + k, b = a + half;
        const xr = re[b] * wr - im[b] * wi;
        const xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr; im[b] = im[a] - xi;
        re[a] += xr; im[a] += xi;
      }
    }
  }
}

/** Cửa sổ Hann (periodic) độ dài n. */
export function hann(n) {
  const w = new Float64Array(n);
  for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n);
  return w;
}

/** Biên độ (đã chuẩn hoá theo cửa sổ) của N/2 bin đầu, từ N mẫu thô. */
export function magnitudes(samples, windowFn) {
  const n = samples.length;
  const re = new Float64Array(n), im = new Float64Array(n);
  let wsum = 0;
  for (let i = 0; i < n; i++) {
    re[i] = samples[i] * windowFn[i];
    wsum += windowFn[i];
  }
  fftInPlace(re, im);
  const out = new Float32Array(n / 2);
  for (let k = 0; k < n / 2; k++) out[k] = (2 * Math.hypot(re[k], im[k])) / wsum;
  return out;
}

// ---- Cấu hình phân tích mặc định ----
export const FFT_SIZE = 2048;      // fftSize
export const BAND_COUNT = 64;      // số dải tần
export const ANALYSIS_FPS = 30;    // tần số lấy mẫu phổ = fps video
const F_MIN = 40, F_MAX = 16000;   // dải tần quan tâm (Hz)
const ATTACK = 0.6;                // làm mượt: lên nhanh
const RELEASE = 0.18;              // làm mượt: xuống chậm

/**
 * Chia N/2 bin thành BAND_COUNT dải theo thang log.
 * Trả về mảng [lo, hi) chỉ số bin, mỗi dải có ít nhất 1 bin.
 */
export function makeBandRanges(sampleRate, fftSize = FFT_SIZE, count = BAND_COUNT) {
  const binHz = sampleRate / fftSize;
  const hi = Math.min(F_MAX, (sampleRate / 2) * 0.98);
  const ratio = Math.pow(hi / F_MIN, 1 / count);
  const ranges = [];
  for (let b = 0; b < count; b++) {
    const f0 = F_MIN * Math.pow(ratio, b);
    const f1 = F_MIN * Math.pow(ratio, b + 1);
    const lo = Math.min(fftSize / 2 - 1, Math.max(1, Math.round(f0 / binHz)));
    const up = Math.min(fftSize / 2, Math.max(lo + 1, Math.round(f1 / binHz)));
    ranges.push([lo, up]);
  }
  return ranges;
}

/** Đổi biên độ đã chuẩn hoá sang thang 0..1 (theo dB, khoảng -75..-20 dB). */
function toUnit(amp) {
  const db = 20 * Math.log10(amp + 1e-9);
  return Math.min(1, Math.max(0, (db + 75) / 55));
}

/** Gộp biên độ bin thành giá trị từng dải (0..1). */
function bandValues(mag, ranges, out) {
  for (let b = 0; b < ranges.length; b++) {
    const [lo, hi] = ranges[b];
    let s = 0;
    for (let k = lo; k < hi; k++) s += mag[k];
    out[b] = toUnit(s / (hi - lo));
  }
  return out;
}

/** Gộp các kênh thành mono (trung bình). */
export function mixToMono(channels) {
  if (channels.length === 1) return channels[0];
  const n = channels[0].length;
  const out = new Float32Array(n);
  const inv = 1 / channels.length;
  for (const ch of channels) for (let i = 0; i < n; i++) out[i] += ch[i] * inv;
  return out;
}

/**
 * Phân tích toàn bộ bài hát.
 * @param {Float32Array[]} channels - các kênh PCM đã giải mã
 * @param {number} sampleRate
 * @param {{fps?: number, fftSize?: number, bandCount?: number}} [opt]
 * @returns {{fps, sampleRate, duration, frames, bandCount, bands: Float32Array, wave: Float32Array}}
 *   bands[f*B + b] = độ lớn dải b tại frame f (0..1, đã làm mượt);
 *   wave[f] = RMS quanh thời điểm f/fps (0..1).
 */
export function analyze(channels, sampleRate, opt = {}) {
  const fps = opt.fps ?? ANALYSIS_FPS;
  const N = opt.fftSize ?? FFT_SIZE;
  const B = opt.bandCount ?? BAND_COUNT;
  const mono = mixToMono(channels);
  const duration = mono.length / sampleRate;
  const frames = Math.max(1, Math.round(duration * fps));
  const ranges = makeBandRanges(sampleRate, N, B);
  const win = hann(N);
  const bands = new Float32Array(frames * B);
  const wave = new Float32Array(frames);
  const prev = new Float32Array(B);
  const seg = new Float32Array(N);
  const hop = sampleRate / fps;
  for (let f = 0; f < frames; f++) {
    const center = Math.round((f / fps) * sampleRate);
    // Cắt đoạn N mẫu quanh tâm frame (ngoài biên thì bù 0)
    const start = center - N / 2;
    for (let i = 0; i < N; i++) {
      const idx = start + i;
      seg[i] = idx >= 0 && idx < mono.length ? mono[idx] : 0;
    }
    const cur = bandValues(magnitudes(seg, win), ranges, new Float32Array(B));
    // Làm mượt theo thời gian: tăng nhanh, giảm chậm (giống thiết bị đo VU)
    for (let b = 0; b < B; b++) {
      const k = cur[b] > prev[b] ? ATTACK : RELEASE;
      prev[b] += (cur[b] - prev[b]) * k;
      bands[f * B + b] = prev[b];
    }
    // RMS trong khoảng 1 frame quanh tâm
    const half = Math.round(hop / 2);
    let s2 = 0, cnt = 0;
    for (let i = Math.max(0, center - half); i < Math.min(mono.length, center + half); i++) {
      s2 += mono[i] * mono[i];
      cnt++;
    }
    wave[f] = cnt ? Math.min(1, Math.sqrt(s2 / cnt) * 3) : 0;
  }
  return { fps, sampleRate, duration, frames, bandCount: B, bands, wave };
}

/** Chỉ số frame gần nhất với thời điểm t (giây), kẹp trong biên. */
export function frameIndex(analysis, t) {
  const f = Math.round(t * analysis.fps);
  return Math.min(analysis.frames - 1, Math.max(0, f));
}

/** Giá trị phổ tại thời điểm t, trả về mảng con (không sao chép). */
export function bandsAt(analysis, t) {
  const B = analysis.bandCount;
  const f = frameIndex(analysis, t);
  return analysis.bands.subarray(f * B, (f + 1) * B);
}
