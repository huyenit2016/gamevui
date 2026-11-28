// Kiểm thử FFT và phân dải tần. Chạy: node --test app/mp3video/test/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fftInPlace, hann, magnitudes, makeBandRanges, FFT_SIZE, analyze } from '../js/analyzer.js';

test('sóng sin 440 Hz cho đỉnh đúng dải tần', () => {
  const sr = 44100, N = FFT_SIZE;
  const x = new Float32Array(N);
  for (let i = 0; i < N; i++) x[i] = Math.sin((2 * Math.PI * 440 * i) / sr);
  const mag = magnitudes(x, hann(N));
  let peak = 0;
  for (let k = 1; k < mag.length; k++) if (mag[k] > mag[peak]) peak = k;
  const binHz = sr / N;
  // Đỉnh phải nằm sát 440 Hz (sai số tối đa 1 bin)
  assert.ok(Math.abs(peak * binHz - 440) <= binHz, `đỉnh ở ${peak * binHz} Hz`);
  // Biên độ chuẩn hoá: 440 Hz nằm giữa hai bin nên cửa sổ Hann làm giảm khoảng 1,4 dB (scalloping),
  // biên độ đỉnh khoảng 0,85 (tối đa 1 khi trùng đúng bin)
  assert.ok(mag[peak] > 0.8 && mag[peak] < 1.05, `biên độ ${mag[peak]}`);
});

test('dải tần log: 64 dải, tăng dần, dải 440 Hz chứa đỉnh', () => {
  const sr = 44100;
  const ranges = makeBandRanges(sr);
  assert.equal(ranges.length, 64);
  for (let b = 1; b < ranges.length; b++) assert.ok(ranges[b][0] >= ranges[b - 1][0]);
  const bin = Math.round((440 * FFT_SIZE) / sr);
  assert.ok(ranges.some(([lo, hi]) => bin >= lo && bin < hi), 'không có dải nào chứa 440 Hz');
});

test('FFT khớp biến đổi DFT trực tiếp trên tín hiệu ngẫu nhiên nhỏ', () => {
  const n = 16;
  const re = new Float64Array(n), im = new Float64Array(n);
  const src = Array.from({ length: n }, (_, i) => Math.sin(i * 1.3) + 0.2 * i);
  src.forEach((v, i) => (re[i] = v));
  fftInPlace(re, im);
  for (let k = 0; k < n; k++) {
    let sr = 0, si = 0;
    for (let t = 0; t < n; t++) {
      sr += src[t] * Math.cos((-2 * Math.PI * k * t) / n);
      si += src[t] * Math.sin((-2 * Math.PI * k * t) / n);
    }
    assert.ok(Math.abs(sr - re[k]) < 1e-9 && Math.abs(si - im[k]) < 1e-9, `bin ${k}`);
  }
});

test('analyze: frame và số dải đúng, sóng 440 Hz cho năng lượng ở dải đúng', () => {
  const sr = 44100, sec = 2;
  const x = new Float32Array(sr * sec);
  for (let i = 0; i < x.length; i++) x[i] = Math.sin((2 * Math.PI * 440 * i) / sr);
  const an = analyze([x], sr, { fps: 30 });
  assert.equal(an.frames, 60);
  assert.equal(an.bands.length, 60 * 64);
  const f = 30; // giữa bài
  const B = 64;
  let best = 0;
  for (let b = 1; b < B; b++) if (an.bands[f * B + b] > an.bands[f * B + best]) best = b;
  const [lo, hi] = makeBandRanges(sr)[best];
  const bin = Math.round((440 * FFT_SIZE) / sr);
  assert.ok(bin >= lo - 1 && bin < hi + 1, `dải đỉnh ${best} không chứa 440 Hz`);
});
