// Âm thanh tổng hợp bằng WebAudio (không tải file): tiếng gõ mõ "cóc cóc", phố đêm, xe máy chạy ngang, chan nước, tiền, vui/giận.
let ctx = null, master = null, amb = null, on = true;
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); master = ctx.createGain(); master.gain.value = on ? 0.8 : 0; master.connect(ctx.destination);
  ambience();
}
export function setSound(v) { on = v; if (master) master.gain.setTargetAtTime(v ? 0.8 : 0, ctx.currentTime, 0.05); }
export const soundOn = () => on;

function noiseBuf(sec = 2, brown = false) {
  const n = ctx.sampleRate * sec, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  let last = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
  return b;
}
function env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }

function ambience() {
  // tiếng phố xa: nhiễu nâu lọc thấp + tiếng rì rầm
  const src = ctx.createBufferSource(); src.buffer = noiseBuf(4, true); src.loop = true;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
  const g = ctx.createGain(); g.gain.value = 0.18; src.connect(lp).connect(g).connect(master); src.start();
  amb = g;
  // xe máy chạy ngang ngẫu nhiên
  const pass = () => { if (!ctx) return; motoPass(); setTimeout(pass, 2500 + Math.random() * 5000); };
  setTimeout(pass, 1500);
  // côn trùng đêm
  const cr = () => { if (!ctx) return; const t = ctx.currentTime; for (let i = 0; i < 6; i++) { const o = ctx.createOscillator(), gg = ctx.createGain(); o.frequency.value = 4200 + Math.random() * 300; o.connect(gg).connect(master); env(gg, t + i * 0.07, 0.005, 0.006, 0.04); o.start(t + i * 0.07); o.stop(t + i * 0.07 + 0.06); } setTimeout(cr, 3000 + Math.random() * 6000); };
  setTimeout(cr, 2000);
}
function motoPass() {
  const t = ctx.currentTime, dur = 2.4 + Math.random() * 1.5;
  const o = ctx.createOscillator(); o.type = 'sawtooth'; const f = 55 + Math.random() * 30;
  o.frequency.setValueAtTime(f * 1.12, t); o.frequency.linearRampToValueAtTime(f * 0.88, t + dur);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + dur * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (p) { const s = Math.random() < 0.5 ? -1 : 1; p.pan.setValueAtTime(-s, t); p.pan.linearRampToValueAtTime(s, t + dur); o.connect(lp).connect(g).connect(p).connect(master); } else o.connect(lp).connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.1);
}

/** Tiếng gõ mõ tre: 2 nhịp "cóc cóc" (hoặc 3). */
export function knock(n = 2) {
  if (!ctx) return; const t0 = ctx.currentTime;
  for (let i = 0; i < n; i++) {
    const t = t0 + i * 0.16;
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(1150, t); o.frequency.exponentialRampToValueAtTime(820, t + 0.05);
    const g = ctx.createGain(); env(g, t, 0.002, 0.7, 0.08); o.connect(g).connect(master); o.start(t); o.stop(t + 0.12);
    const s = ctx.createBufferSource(); s.buffer = noiseBuf(0.05); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 3;
    const g2 = ctx.createGain(); env(g2, t, 0.001, 0.4, 0.03); s.connect(bp).connect(g2).connect(master); s.start(t);
  }
}
export function pour(vol = 1) {
  if (!ctx) return; const t = ctx.currentTime;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf(1); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(700, t); bp.frequency.linearRampToValueAtTime(1500, t + 0.8); bp.Q.value = 1.2;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25 * vol, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9 * Math.max(0.3, vol));
  s.connect(bp).connect(g).connect(master); s.start(t);
}
export function bubble() { // nước sôi khi trụng
  if (!ctx) return; const t = ctx.currentTime;
  for (let i = 0; i < 4; i++) { const o = ctx.createOscillator(), g = ctx.createGain(); const tt = t + Math.random() * 0.25; o.frequency.setValueAtTime(300 + Math.random() * 300, tt); o.frequency.exponentialRampToValueAtTime(900, tt + 0.04); o.connect(g).connect(master); env(g, tt, 0.004, 0.06, 0.04); o.start(tt); o.stop(tt + 0.06); }
}
function tones(fs, step, type = 'triangle', vol = 0.18, len = 0.18) {
  if (!ctx) return; const t = ctx.currentTime;
  fs.forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; o.connect(g).connect(master); env(g, t + i * step, 0.01, vol, len); o.start(t + i * step); o.stop(t + i * step + len + 0.05); });
}
export const coin = () => tones([1318, 1760], 0.07, 'square', 0.06, 0.12);
export const happy = () => tones([523, 659, 784, 1046], 0.08);
export const angry = () => tones([220, 185, 147], 0.12, 'sawtooth', 0.07, 0.2);
export const click = () => tones([880], 0, 'sine', 0.06, 0.05);
export const order = () => tones([784, 988], 0.09, 'sine', 0.1, 0.12);

// ---------------------------------------------------------------- mưa + sấm
let rainG = null;
export function setRain(v) {
  if (!ctx) return;
  if (!rainG) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf(3); src.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;
    rainG = ctx.createGain(); rainG.gain.value = 0; src.connect(hp).connect(lp).connect(rainG).connect(master); src.start();
  }
  rainG.gain.setTargetAtTime(v * 0.32, ctx.currentTime, 0.3);
}
export function thunder() {
  if (!ctx) return; const t = ctx.currentTime + 0.4 + Math.random() * 1.2;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf(4, true);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(500, t); lp.frequency.exponentialRampToValueAtTime(80, t + 3.5);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 3.8);
  s.connect(lp).connect(g).connect(master); s.start(t);
}
