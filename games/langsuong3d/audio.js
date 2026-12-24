// Âm thanh Làng Sương: mưa, gió, dế, lửa, sấm, sói tru, chuông, trống, gà gáy – tạo hoàn toàn bằng WebAudio.
export function makeAudio() {
  let A = null, out = null, L = {}, on = true, noise = null; const S = {};
  function boot() {
    if (A) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; A = new AC(); out = A.createGain(); out.gain.value = on ? .55 : 0; out.connect(A.destination);
    noise = A.createBuffer(1, A.sampleRate * 3, A.sampleRate); const d = noise.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = (b + .03 * w) / 1.03; d[i] = b * 6 + w * .22; }
    const lay = (n, type, f, q) => { const s = A.createBufferSource(); s.buffer = noise; s.loop = true; const fl = A.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = A.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(out); s.start(0, Math.random() * 2); L[n] = g; return fl; };
    lay('rain', 'highpass', 1400, .3); lay('rain2', 'lowpass', 500, .4); const w = lay('wind', 'bandpass', 320, 1.2); lay('fire', 'bandpass', 900, .5); const lf = A.createOscillator(), lg = A.createGain(); lf.frequency.value = .08; lg.gain.value = 170; lf.connect(lg).connect(w.frequency); lf.start();
    const cr = A.createOscillator(), am = A.createOscillator(), ag = A.createGain(), cg = A.createGain(); cr.frequency.value = 4300; am.type = 'square'; am.frequency.value = 13; ag.gain.value = .5; cg.gain.value = 0; const m = A.createGain(); m.gain.value = .5; am.connect(ag).connect(m.gain); cr.connect(m).connect(cg).connect(out); cr.start(); am.start(); L.cricket = cg;
  }
  const env = (g, t, a, p, d) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(p, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
  const tone = (type, fs, t, a, p, d) => { const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(fs[0][1], t); fs.slice(1).forEach(([x, f]) => o.frequency.linearRampToValueAtTime(f, t + x)); env(g, t, a, p, d); o.connect(g).connect(out); o.start(t); o.stop(t + a + d + .1); };
  Object.assign(S, {
    howl(t) { for (const [k, dl, p] of [[1, 0, .16], [.79, .9, .08], [1.13, 1.7, .05]]) { tone('sawtooth', [[0, 210 * k], [.7, 430 * k], [2.2, 415 * k], [3.3, 250 * k]], t + dl, .5, p * .35, 2.9); tone('sine', [[0, 210 * k], [.7, 430 * k], [2.2, 415 * k], [3.3, 250 * k]], t + dl, .5, p, 2.9); } },
    bell(t) { [[1, .2, 5], [2.02, .12, 3.6], [2.98, .07, 2.4], [4.2, .04, 1.5]].forEach(([k, p, d]) => tone('sine', [[0, 146 * k]], t, .01, p, d)); },
    drum(t) { [0, .42, .84, 1.05].forEach((x, i) => tone('sine', [[0, 128], [.16, 58]], t + x, .005, i === 3 ? .5 : .36, .55)); },
    rooster(t) { [[0, .16, 620, 780], [.22, .16, 700, 860], [.46, .75, 760, 1080]].forEach(([x, d, a, b]) => tone('sawtooth', [[0, a], [d * .4, b], [d, a * .8]], t + x, .03, .028, d)); },
    thunder(t) { const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; s.playbackRate.value = .5; f.type = 'lowpass'; f.frequency.setValueAtTime(900, t + .5); f.frequency.exponentialRampToValueAtTime(70, t + 4); env(g, t + .5, .06, .9, 4); s.connect(f).connect(g).connect(out); s.start(t + .5); s.stop(t + 5); }
  });
  const go = () => { if (on) { boot(); if (A && A.state === 'suspended') A.resume().catch(() => {}); } }; addEventListener('pointerdown', go); addEventListener('keydown', go);
  if (navigator.userActivation && navigator.userActivation.hasBeenActive) go();
  let paused = false;
  return { get on() { return on; }, toggle(v) { on = v; go(); if (out) out.gain.setTargetAtTime(on ? .55 : 0, A.currentTime, .1); }, play(n) { if (A && on && !paused && A.state === 'running') S[n](A.currentTime + .03); },
    mix(m) { if (!A) return; const k = A.currentTime, s = (n, v) => L[n].gain.setTargetAtTime(v, k, .4); s('rain', m.rain * .1); s('rain2', m.rain * .22); s('wind', .1 + m.rain * .12); s('fire', .05 + .09 * m.near * m.near * (Math.random() > .8 ? 1.8 : .8)); s('cricket', .012 * m.night * (1 - m.rain)); },
    pause(v) { if (v === paused) return; paused = v; if (A) (v ? A.suspend() : A.resume()).catch(() => {}); }, stop() { removeEventListener('pointerdown', go); removeEventListener('keydown', go); if (A) A.close().catch(() => {}); A = null; } };
}
