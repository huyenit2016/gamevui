// Âm thanh tạo bằng WebAudio: tiếng vợt, đập cầu, khán giả, còi.
export function makeAudio() {
  let A = null, out, noise, amb, on = true;
  const boot = () => { if (A) { if (A.state === 'suspended') A.resume().catch(() => {}); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; A = new AC(); out = A.createGain(); out.gain.value = on ? .7 : 0; out.connect(A.destination);
    noise = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = A.createBufferSource(), f = A.createBiquadFilter(); amb = A.createGain(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = .5; amb.gain.value = .012; s.connect(f).connect(amb).connect(out); s.start(); };
  addEventListener('pointerdown', boot); addEventListener('keydown', boot);
  const burst = (type, f0, f1, dur, vol, q) => { if (!A) return; const t = A.currentTime, s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; f.type = type; f.Q.value = q || 1; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur + .02); };
  const tone = (f0, f1, dur, vol, type, delay) => { if (!A) return; const t = A.currentTime + (delay || 0), o = A.createOscillator(), g = A.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02); };
  return {
    get on() { return on; }, toggle(v) { on = v; if (out) out.gain.value = v ? .7 : 0; },
    hit(type) { if (type === 'smash') { burst('bandpass', 2600, 900, .16, .9, .8); tone(220, 70, .14, .5, 'triangle'); } else if (type === 'drop' || type === 'net') { burst('bandpass', 2200, 1500, .05, .25, 2); tone(900, 500, .05, .1); } else { burst('bandpass', 3200, 1700, .07, .55, 1.6); tone(620, 300, .08, .22); } },
    swing() { burst('highpass', 600, 2600, .13, .1, .7); }, floor() { tone(180, 90, .09, .3, 'triangle'); burst('lowpass', 900, 200, .07, .2); }, net() { burst('lowpass', 500, 150, .18, .4); },
    cheer(k) { burst('bandpass', 900, 700, 1.6 * k, .16 * k, .6); burst('bandpass', 1700, 1400, 1.2 * k, .08 * k, .8); },
    whistle() { tone(2350, 2250, .18, .14, 'square'); }, win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .25, .2, 'triangle', i * .13)); }, lose() { [392, 330, 262].forEach((f, i) => tone(f, f * .96, .3, .2, 'triangle', i * .18)); }
  };
}
