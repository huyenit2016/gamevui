// Trộn âm thanh cho cả video bằng OfflineAudioContext (nhanh hơn thời gian thực, chạy trên trang chính).
// Nhạc của người dùng lặp liền mạch (crossfade chỗ nối), tiếng môi trường tổng hợp từ nhiễu,
// tiếng sấm canh theo đúng lịch tia chớp trong fx.js.
import { STORM_PERIOD, rng, stormEvents, pomoBounds } from './fx.js';

export const SR = 48000;

export const AMBIENCE = {
  rain: 'Mưa nhẹ', rain_heavy: 'Mưa lớn', wind: 'Gió', ocean: 'Sóng biển', fireplace: 'Lò sưởi lách tách', night: 'Đêm yên tĩnh',
  vinyl: 'Đĩa than lách tách', cafe: 'Quán cà phê', keyboard: 'Gõ bàn phím',
};

// ---- nhiễu
function noiseBuffer(ctx, seconds, color, seed) {
  const n = Math.round(seconds * ctx.sampleRate);
  const buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const r = rng(seed * 31 + ch * 7 + 1);
    const d = buf.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
    for (let i = 0; i < n; i++) {
      const w = r() * 2 - 1;
      if (color === 'pink') { // Paul Kellet
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
      } else if (color === 'brown') {
        last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5;
      } else d[i] = w * 0.5;
    }
    // làm mềm chỗ nối vòng lặp (0,5 s)
    const xf = Math.min(Math.round(0.5 * ctx.sampleRate), Math.floor(n / 3));
    for (let i = 0; i < xf; i++) { const a = i / xf; d[i] = d[i] * a + d[n - xf + i] * (1 - a); }
  }
  return buf;
}

function crackleBuffer(ctx, seconds, seed) {
  const n = Math.round(seconds * ctx.sampleRate);
  const buf = ctx.createBuffer(2, n, ctx.sampleRate);
  const r = rng(seed + 99);
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  for (let i = 0; i < n; i++) {
    if (r() < 0.00025) { // tiếng lách tách: xung ngắn tắt nhanh
      const amp = 0.25 + r() * 0.6, len = 40 + Math.floor(r() * 260), pan = r();
      for (let k = 0; k < len && i + k < n; k++) {
        const v = (r() * 2 - 1) * amp * Math.exp(-k / (len * 0.25));
        L[i + k] += v * (1 - pan * 0.6); R[i + k] += v * (0.4 + pan * 0.6);
      }
    }
  }
  return buf;
}

// tiếng gõ phím: từng đợt 3–10 phím, nghỉ vài giây giữa các đợt
function keyboardBuffer(ctx, seconds, seed) {
  const sr = ctx.sampleRate, n = Math.round(seconds * sr), buf = ctx.createBuffer(2, n, sr), r = rng(seed + 55);
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  let t = 1 + r() * 2;
  while (t < seconds - 1) {
    const keys = 3 + Math.floor(r() * 8);
    for (let k = 0; k < keys; k++) {
      const at = Math.floor((t + k * (0.11 + r() * 0.12)) * sr), len = 260 + Math.floor(r() * 200), pan = 0.35 + r() * 0.3, amp = 0.35 + r() * 0.5, f0 = 150 + r() * 120;
      for (let i = 0; i < len && at + i < n; i++) {
        const v = ((r() * 2 - 1) * 0.8 * Math.exp(-i / (len * 0.18)) + Math.sin(2 * Math.PI * f0 * i / sr) * 0.6 * Math.exp(-i / (len * 0.45))) * amp;
        L[at + i] += v * (1.1 - pan); R[at + i] += v * (0.1 + pan);
      }
    }
    t += keys * 0.17 + 2.5 + r() * 9;
  }
  return buf;
}
// tiếng cốc chén khẽ chạm
function clinkBuffer(ctx, seconds, seed) {
  const sr = ctx.sampleRate, n = Math.round(seconds * sr), buf = ctx.createBuffer(2, n, sr), r = rng(seed + 77);
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  for (let t = 3 + r() * 5; t < seconds - 1; t += 6 + r() * 14) {
    const at = Math.floor(t * sr), f = 2300 + r() * 1400, pan = r(), amp = 0.12 + r() * 0.16, len = Math.floor(sr * 0.22);
    for (let i = 0; i < len && at + i < n; i++) {
      const v = (Math.sin(2 * Math.PI * f * i / sr) + 0.5 * Math.sin(2 * Math.PI * f * 2.76 * i / sr)) * Math.exp(-i / (sr * 0.045)) * amp;
      L[at + i] += v * (1 - pan * 0.7); R[at + i] += v * (0.3 + pan * 0.7);
    }
  }
  return buf;
}
/** Chuông nhẹ báo đổi giai đoạn Pomodoro. */
function bell(ctx, t, vol, out) {
  [[660, 1], [990, 0.5], [1320, 0.28], [1980, 0.12]].forEach(([f, a]) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * a, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.4 / (1 + f / 1400));
    o.connect(g).connect(out); o.start(t); o.stop(t + 3.6);
  });
}

function loopSource(ctx, buf, dest, D) {
  const src = ctx.createBufferSource();
  src.buffer = buf; src.loop = true;
  src.connect(dest);
  src.start(0); src.stop(D);
  return src;
}

function ambience(ctx, kind, vol, D, out, seed) {
  const g = ctx.createGain(); g.gain.value = vol; g.connect(out);
  const bq = (type, f, Q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (Q) b.Q.value = Q; return b; };
  const lfo = (target, period, depth, base) => {
    target.gain.value = base;
    const o = ctx.createOscillator(); o.frequency.value = 1 / period;
    const d = ctx.createGain(); d.gain.value = depth;
    o.connect(d).connect(target.gain); o.start(0); o.stop(D);
  };
  if (kind === 'rain' || kind === 'rain_heavy') {
    const hp = bq('highpass', kind === 'rain' ? 350 : 180), lp = bq('lowpass', kind === 'rain' ? 9000 : 11000);
    const m = ctx.createGain(); m.gain.value = kind === 'rain' ? 0.55 : 0.85;
    hp.connect(lp).connect(m).connect(g);
    loopSource(ctx, noiseBuffer(ctx, 12, 'pink', seed), hp, D);
  } else if (kind === 'wind') {
    const bp = bq('bandpass', 500, 0.7), m = ctx.createGain();
    bp.connect(m).connect(g); lfo(m, 9, 0.35, 0.55);
    loopSource(ctx, noiseBuffer(ctx, 12, 'pink', seed + 1), bp, D);
  } else if (kind === 'ocean') {
    const lp = bq('lowpass', 1300), m = ctx.createGain();
    lp.connect(m).connect(g); lfo(m, 9.5, 0.5, 0.55);
    loopSource(ctx, noiseBuffer(ctx, 12, 'brown', seed + 2), lp, D);
  } else if (kind === 'fireplace') {
    const lp = bq('lowpass', 500), m = ctx.createGain(); m.gain.value = 0.6;
    lp.connect(m).connect(g);
    loopSource(ctx, noiseBuffer(ctx, 12, 'brown', seed + 3), lp, D);
    const hp = bq('highpass', 1200); hp.connect(g);
    loopSource(ctx, crackleBuffer(ctx, 17, seed), hp, D);
  } else if (kind === 'vinyl') {
    const hp = bq('highpass', 900); hp.connect(g);
    loopSource(ctx, crackleBuffer(ctx, 13, seed + 5), hp, D);
    const hs = bq('highpass', 4000), m = ctx.createGain(); m.gain.value = 0.06;
    hs.connect(m).connect(g);
    loopSource(ctx, noiseBuffer(ctx, 12, 'pink', seed + 6), hs, D);
  } else if (kind === 'cafe') {
    const bp = bq('bandpass', 420, 0.45), lp = bq('lowpass', 1800), m = ctx.createGain();
    bp.connect(lp).connect(m).connect(g); lfo(m, 7.3, 0.18, 0.5);
    loopSource(ctx, noiseBuffer(ctx, 12, 'pink', seed + 8), bp, D);
    const bp2 = bq('bandpass', 900, 0.8), m2 = ctx.createGain();
    bp2.connect(m2).connect(g); lfo(m2, 4.1, 0.16, 0.22);
    loopSource(ctx, noiseBuffer(ctx, 12, 'pink', seed + 9), bp2, D);
    loopSource(ctx, clinkBuffer(ctx, 31, seed), g, D);
  } else if (kind === 'keyboard') {
    loopSource(ctx, keyboardBuffer(ctx, 29, seed), g, D);
  } else if (kind === 'night') {
    const lp = bq('lowpass', 300), m = ctx.createGain(); m.gain.value = 0.5;
    lp.connect(m).connect(g);
    loopSource(ctx, noiseBuffer(ctx, 12, 'brown', seed + 4), lp, D);
  }
}

function thunder(ctx, seed, vol, D, out) {
  const ev = stormEvents(seed);
  const rumble = noiseBuffer(ctx, 9, 'brown', seed + 7);
  for (let base = 0; base < D; base += STORM_PERIOD) {
    for (const e of ev) {
      const at = base + e.t + e.delay;
      if (at >= D - 0.5) continue;
      const src = ctx.createBufferSource(); src.buffer = rumble;
      const lp1 = ctx.createBiquadFilter(); lp1.type = 'lowpass'; lp1.frequency.value = 160;
      const lp2 = ctx.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 220;
      const g = ctx.createGain();
      const peak = vol * e.loud * 1.6;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(peak, at + 0.35);
      g.gain.setTargetAtTime(peak * 0.5, at + 0.6, 0.8);
      g.gain.setTargetAtTime(0.0001, at + 2.2, 1.4);
      src.connect(lp1).connect(lp2).connect(g).connect(out);
      src.start(at); src.stop(Math.min(D, at + 9));
    }
  }
}

function music(ctx, buf, m, D, out) {
  const a = Math.max(0, Math.min(m.in || 0, buf.duration - 1));
  const b = Math.max(a + 1, Math.min(m.out || buf.duration, buf.duration));
  const L = b - a;
  const xf = m.loop ? Math.max(0.05, Math.min(m.xf ?? 2, L / 3)) : 0;
  const g = ctx.createGain(); g.gain.value = m.vol ?? 0.8; g.connect(out);
  let t = 0, k = 0;
  while (t < D - 0.05) {
    const src = ctx.createBufferSource(); src.buffer = buf;
    const sg = ctx.createGain();
    const len = Math.min(L, D - t);
    const fin = k === 0 ? Math.min(m.fadeIn ?? 2, len / 2) : xf;
    sg.gain.setValueAtTime(fin > 0 ? 0 : 1, t);
    if (fin > 0) sg.gain.linearRampToValueAtTime(1, t + fin);
    const last = !m.loop || t + L - xf >= D - 0.05;
    const fout = last ? Math.min(m.fadeOut ?? 3, len / 2) : xf;
    const endT = t + len;
    if (fout > 0) { sg.gain.setValueAtTime(1, Math.max(t + fin, endT - fout)); sg.gain.linearRampToValueAtTime(0, endT); }
    src.connect(sg).connect(g);
    src.start(t, a, len);
    if (!m.loop) break;
    t += L - xf; k++;
  }
}

/** Reverb rẻ: 4 dây trễ có phản hồi qua lọc thấp (kiểu Schroeder), thay convolver nặng. */
function reverb(ctx, input, out, amount) {
  const wet = ctx.createGain(); wet.gain.value = amount * 0.45; wet.connect(out);
  const pre = ctx.createBiquadFilter(); pre.type = 'lowpass'; pre.frequency.value = 5000;
  input.connect(pre);
  [0.0297, 0.0371, 0.0411, 0.0437].forEach((d, i) => {
    const dl = ctx.createDelay(1); dl.delayTime.value = d * 2.2;
    const fb = ctx.createGain(); fb.gain.value = 0.72 - i * 0.03;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
    pre.connect(dl); dl.connect(lp).connect(fb).connect(dl);
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) { pan.pan.value = i % 2 ? 0.5 : -0.5; dl.connect(pan).connect(wet); } else dl.connect(wet);
  });
}

/**
 * Dựng toàn bộ âm thanh dài D giây. Trả về AudioBuffer stereo 48 kHz.
 * @param st trạng thái dự án; @param musicBuf AudioBuffer nhạc đã giải mã (hoặc null)
 */
export async function buildMix(st, musicBuf, D) {
  const ctx = new OfflineAudioContext(2, Math.max(1, Math.ceil(D * SR)), SR);
  const a = st.audio;
  // master: EQ → (khô + reverb) → compressor → âm lượng/mờ vào-ra
  const input = ctx.createGain();
  const low = ctx.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 110; low.gain.value = a.eqLow;
  const mid = ctx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 1000; mid.Q.value = 0.9; mid.gain.value = a.eqMid;
  const high = ctx.createBiquadFilter(); high.type = 'highshelf'; high.frequency.value = 6000; high.gain.value = a.eqHigh;
  const sum = ctx.createGain();
  input.connect(low).connect(mid).connect(high);
  high.connect(sum);
  if (a.reverb > 0) reverb(ctx, high, sum, a.reverb);
  const master = ctx.createGain(); master.gain.value = 1;
  if (a.comp) {
    const c = ctx.createDynamicsCompressor(); c.threshold.value = -20; c.ratio.value = 3; c.attack.value = 0.02; c.release.value = 0.25;
    sum.connect(c).connect(master);
  } else sum.connect(master);
  master.connect(ctx.destination);
  const fi = Math.min(a.fadeIn, D / 3), fo = Math.min(a.fadeOut, D / 3);
  master.gain.setValueAtTime(fi > 0 ? 0 : 1, 0);
  if (fi > 0) master.gain.linearRampToValueAtTime(1, fi);
  if (fo > 0) { master.gain.setValueAtTime(1, D - fo); master.gain.linearRampToValueAtTime(0, D); }

  if (musicBuf && a.music.on) music(ctx, musicBuf, a.music, D, input);
  for (const [k, v] of Object.entries(a.amb)) if (v > 0.001) ambience(ctx, k, v, D, input, 11);
  const cd = st.countdown;
  if (cd && cd.on && cd.mode === 'pomodoro' && cd.bell) for (const t of pomoBounds(D, cd.work * 60, cd.brk * 60)) bell(ctx, t, 0.32, input);
  const li = st.lights.find((l) => l.kind === 'lightning' && l.on);
  if (li && a.thunder > 0.001) thunder(ctx, li.seed || 1, a.thunder, D, input);

  const out = await ctx.startRendering();
  if (a.normalize) normalize(out);
  return out;
}

/** Đưa độ to về khoảng -14 dB RMS (gần mức YouTube −14 LUFS, chỉ ước lượng) và giữ đỉnh ≤ −1 dBFS. */
export function normalize(buf) {
  let sum = 0, cnt = 0, peak = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i += 4) { const v = d[i]; sum += v * v; cnt++; }
    for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > peak) peak = v; }
  }
  if (!cnt || peak < 1e-6) return 1;
  const rms = Math.sqrt(sum / cnt);
  const gain = Math.min(Math.pow(10, -14 / 20) / Math.max(rms, 1e-6), 0.891 / peak, 8);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] *= gain;
  }
  return gain;
}

/** Vòng nhạc demo tạo bằng thuật toán (không bản quyền) để thử khi chưa có nhạc. ~27 s. */
export async function synthLofi(mood = 'chill') {
  const prog = {
    chill: [[130.81, 164.81, 196, 246.94], [110, 130.81, 164.81, 196], [87.31, 110, 130.81, 164.81], [98, 123.47, 146.83, 174.61]],
    sleep: [[87.31, 130.81, 174.61, 220], [73.42, 110, 146.83, 174.61], [65.41, 98, 130.81, 164.81], [73.42, 110, 146.83, 196]],
  }[mood] || [];
  const bpm = mood === 'sleep' ? 60 : 72, beat = 60 / bpm, bar = beat * 4, bars = 8, L = bar * bars;
  const ctx = new OfflineAudioContext(2, Math.ceil(L * SR), SR);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
  const out = ctx.createGain(); out.gain.value = 0.9; lp.connect(out).connect(ctx.destination);
  for (let b = 0; b < bars; b++) {
    const ch = prog[b % 4], t0 = b * bar;
    for (const f of ch) for (const mul of [1, 2]) {
      const o = ctx.createOscillator(); o.type = mul === 1 ? 'triangle' : 'sine'; o.frequency.value = f * mul;
      const g = ctx.createGain();
      const v = mul === 1 ? 0.05 : 0.018;
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(v, t0 + 0.08); g.gain.setTargetAtTime(v * 0.35, t0 + 0.2, 1.2);
      g.gain.setTargetAtTime(0, t0 + bar - 0.05, 0.05);
      o.connect(g).connect(lp); o.start(t0); o.stop(t0 + bar + 0.3);
    }
    if (mood !== 'sleep') for (let k = 0; k < 4; k++) {
      const tk = t0 + k * beat;
      if (k % 2 === 0) { // kick
        const o = ctx.createOscillator(); o.frequency.setValueAtTime(120, tk); o.frequency.exponentialRampToValueAtTime(45, tk + 0.12);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.55, tk); g.gain.exponentialRampToValueAtTime(0.001, tk + 0.35);
        o.connect(g).connect(out); o.start(tk); o.stop(tk + 0.4);
      }
      const nb = noiseBuffer(ctx, 0.08, 'white', b * 4 + k);
      const s = ctx.createBufferSource(); s.buffer = nb;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.12, tk + beat / 2); g.gain.exponentialRampToValueAtTime(0.001, tk + beat / 2 + 0.06);
      s.connect(hp).connect(g).connect(out); s.start(tk + beat / 2);
    }
  }
  return ctx.startRendering();
}
