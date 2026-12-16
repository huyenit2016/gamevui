// Hiệu ứng động tính THUẦN theo thời gian t (không trạng thái) → xem trước và xuất video cho cùng một hình.
// Dùng được cả ở trang chính lẫn trong Web Worker.

export const LOOP = 4; // mọi hạt tuần hoàn chu kỳ 4 giây
const TAU = Math.PI * 2;

export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}

export const EFFECTS = {
  rain: { label: 'Mưa', n: 900, region: 'window' },
  droplets: { label: 'Giọt nước trên kính', n: 70, region: 'window' },
  snow: { label: 'Tuyết rơi', n: 380, region: 'window' },
  dust: { label: 'Bụi lơ lửng', n: 140, region: 'full' },
  fireflies: { label: 'Đom đóm', n: 40, region: 'full' },
  leaves: { label: 'Lá rơi', n: 34, region: 'window' },
  embers: { label: 'Tàn lửa', n: 120, region: 'full' },
  steam: { label: 'Hơi nước / khói', n: 26, region: 'custom' },
  clouds: { label: 'Mây trôi', n: 9, region: 'window' },
  shimmer: { label: 'Sóng lấp lánh', n: 160, region: 'window' },
  stars: { label: 'Sao lấp lánh', n: 130, region: 'window' },
  fog: { label: 'Sương mù trôi', n: 10, region: 'window' },
};

export const LIGHTS = {
  lightning: { label: 'Tia chớp (kèm tiếng sấm)', region: 'window' },
  lamp: { label: 'Đèn bàn thở nhẹ', region: 'full' },
  fire: { label: 'Ánh lửa lập loè', region: 'full' },
  neon: { label: 'Đèn neon chập chờn', region: 'full' },
};

const cache = new Map();
function particles(kind, intensity, seed) {
  const key = kind + '|' + intensity.toFixed(2) + '|' + seed;
  let ps = cache.get(key);
  if (ps) return ps;
  const r = rng(seed * 97 + kind.length * 13);
  const n = Math.max(3, Math.floor(EFFECTS[kind].n * Math.max(0.05, Math.min(1, intensity))));
  ps = [];
  for (let i = 0; i < n; i++) {
    ps.push({
      x: r(), y: r(), ph: r() * TAU, z: 0.4 + r() * 0.6,
      laps: kind === 'rain' ? 5 + Math.floor(r() * 4) : kind === 'embers' ? 1 + Math.floor(r() * 2) : 1,
    });
  }
  cache.set(key, ps);
  return ps;
}

/** Vẽ một hiệu ứng hạt lên ctx (nền trong suốt, màu sáng; sau đó trộn kiểu "screen"). */
export function drawEffect(ctx, kind, t, W, H, intensity, seed) {
  const ps = particles(kind, intensity, seed);
  const f = (((t % LOOP) + LOOP) % LOOP) / LOOP;
  const s = Math.min(W, H) / 1080;
  if (kind === 'rain') {
    // gom theo 3 lớp độ sáng để giảm số lần đổi style
    for (let layer = 0; layer < 3; layer++) {
      const zl = 0.4 + layer * 0.2, zh = zl + 0.2;
      const c = Math.round(110 + 120 * (zl + 0.1));
      ctx.strokeStyle = `rgb(${Math.round(c * 0.85)},${Math.round(c * 0.9)},${c})`;
      ctx.lineWidth = Math.max(1, 1.4 * s * (zl + 0.1));
      ctx.beginPath();
      for (const p of ps) {
        if (p.z < zl || p.z >= zh + (layer === 2 ? 0.01 : 0)) continue;
        const y = ((p.y * H + p.laps * H * f) % (H + 60 * s)) - 30 * s;
        const x = p.x * W - y * 0.08;
        const L = (18 + 26 * p.z) * s;
        ctx.moveTo(x, y); ctx.lineTo(x - 0.12 * L, y + L);
      }
      ctx.stroke();
    }
    return;
  }
  for (const p of ps) {
    const z = p.z;
    if (kind === 'droplets') {
      const y = ((p.y * H + H * f) % (H + 40 * s)) - 20 * s;
      const x = p.x * W + 3 * s * Math.sin(TAU * f * 3 + p.ph);
      const r = (2.5 + 4.5 * z) * s, tr = (30 + 80 * z) * s;
      ctx.strokeStyle = 'rgba(90,100,130,.55)'; ctx.lineWidth = Math.max(1, r * 0.8);
      ctx.beginPath(); ctx.moveTo(x, y - tr); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = 'rgba(120,135,170,.75)'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.15, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgb(215,225,245)'; ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.45, r * 0.28, 0, TAU); ctx.fill();
    } else if (kind === 'snow') {
      const y = (p.y * H + H * f) % H, x = p.x * W + 14 * s * Math.sin(TAU * f * 2 + p.ph), r = (1.2 + 2.6 * z) * s;
      const c = Math.round(170 + 85 * z); ctx.fillStyle = `rgb(${c},${c},${c})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    } else if (kind === 'dust') {
      const x = p.x * W + 18 * s * Math.sin(TAU * f + p.ph), y = p.y * H + 12 * s * Math.cos(TAU * f + p.ph * 1.7);
      const a = 0.5 + 0.5 * Math.sin(TAU * f + p.ph), c = Math.round(70 + 110 * a * z);
      ctx.fillStyle = `rgb(${c},${c},${Math.round(c * 0.9)})`; ctx.beginPath(); ctx.arc(x, y, 1.4 * s, 0, TAU); ctx.fill();
    } else if (kind === 'fireflies') {
      const x = p.x * W + 30 * s * Math.sin(TAU * f + p.ph), y = p.y * H + 20 * s * Math.sin(TAU * f * 2 + p.ph);
      const a = Math.max(0, Math.sin(TAU * f + p.ph));
      if (a < 0.02) continue;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 10 * s);
      g.addColorStop(0, `rgba(215,255,140,${a})`); g.addColorStop(0.35, `rgba(200,255,120,${a * 0.35})`); g.addColorStop(1, 'rgba(200,255,120,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 10 * s, 0, TAU); ctx.fill();
    } else if (kind === 'leaves') {
      const y = (p.y * H + H * f) % H, x = p.x * W + 40 * s * Math.sin(TAU * f + p.ph), ang = TAU * f * 2 + p.ph, r = (6 + 6 * z) * s;
      ctx.fillStyle = `rgb(${Math.round(210 * z)},${Math.round(115 * z)},40)`;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.45 * Math.abs(Math.cos(ang)) + 1, ang, 0, TAU); ctx.fill();
    } else if (kind === 'embers') {
      const y = H - (((1 - p.y) * H + p.laps * H * f) % H), x = p.x * W + 10 * s * Math.sin(TAU * f * 3 + p.ph);
      const a = 0.6 + 0.4 * Math.sin(TAU * f * 4 + p.ph);
      ctx.fillStyle = `rgb(${Math.round(255 * a)},${Math.round(140 * a)},${Math.round(40 * a)})`; ctx.beginPath(); ctx.arc(x, y, 1.7 * s, 0, TAU); ctx.fill();
    } else if (kind === 'steam') {
      const tt = (f + p.ph / TAU) % 1, y = H * (1 - tt), x = W / 2 + (p.x - 0.5) * W * 0.3 + 0.15 * W * Math.sin(TAU * tt + p.ph);
      const r = (0.08 + 0.18 * tt) * W, c = Math.round(80 * Math.sin(Math.PI * tt));
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${c},${c},${c},1)`); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    } else if (kind === 'clouds') {
      const x = ((p.x * W + W * f) % (W * 1.4)) - W * 0.2, y = p.y * H * 0.4, r = (90 + 120 * z) * s, c = Math.round(40 + 30 * z);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 1.8);
      g.addColorStop(0, `rgba(${c},${c},${Math.round(c * 1.1)},1)`); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r * 1.8, r * 0.6, 0, 0, TAU); ctx.fill();
    } else if (kind === 'stars') {
      const k = Math.floor(p.z * 3), a = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(TAU * f * k + p.ph));
      const x = p.x * W, y = p.y * H, c = Math.round(255 * a * z);
      ctx.fillStyle = `rgb(${c},${c},${Math.round(c * 0.92)})`; ctx.beginPath(); ctx.arc(x, y, (0.7 + 1.4 * z) * s, 0, TAU); ctx.fill();
      if (a > 0.88 && z > 0.8) { const L = 7 * s * z; ctx.strokeStyle = `rgba(${c},${c},${c},.55)`; ctx.lineWidth = Math.max(1, s); ctx.beginPath(); ctx.moveTo(x - L, y); ctx.lineTo(x + L, y); ctx.moveTo(x, y - L); ctx.lineTo(x, y + L); ctx.stroke(); }
    } else if (kind === 'fog') {
      const x = p.x * W + 0.09 * W * Math.sin(TAU * f + p.ph), y = H * (0.3 + 0.65 * p.y), r = (0.16 + 0.2 * z) * Math.min(W, H), c = Math.round(34 + 34 * z);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${c},${c},${Math.round(c * 1.12)},1)`); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save(); ctx.translate(x, y); ctx.scale(2.2, 0.55); ctx.translate(-x, -y);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.restore();
    } else if (kind === 'shimmer') {
      const a = Math.max(0, Math.sin(TAU * f * 2 + p.ph));
      if (a < 0.02) continue;
      const L = 26 * s * z, c = Math.round(170 * a);
      ctx.strokeStyle = `rgb(${c},${c},${Math.round(c * 0.85)})`; ctx.lineWidth = Math.max(1, 2 * s);
      ctx.beginPath(); ctx.moveTo(p.x * W - L, p.y * H); ctx.lineTo(p.x * W + L, p.y * H); ctx.stroke();
    }
  }
}

// ---------------------------------------------------------------- ánh sáng + lịch chớp
export const STORM_PERIOD = 96;

/** Lịch chớp lặp mỗi 96 s; dùng chung cho hình (độ sáng) và tiếng (sấm đến trễ 1,5–4 s). */
export function stormEvents(seed) {
  const r = rng(seed * 7919 + 13);
  const ev = [];
  for (let i = 0; i < 3; i++) ev.push({ t: 4 + r() * (STORM_PERIOD - 10), power: 0.5 + r() * 0.5, delay: 1.5 + r() * 2.5, loud: 0.5 + r() * 0.5 });
  ev.sort((a, b) => a.t - b.t);
  // chớp đầu tiên sớm (≈3 s) để người xem thấy ngay trong bản ngắn
  ev[0].t = 3;
  return ev;
}

export function flashAt(t, seed, strength) {
  const ev = stormEvents(seed);
  const m = t % STORM_PERIOD;
  let v = 0;
  for (const e of ev) {
    const p = e.power * strength * 0.55;
    if (m >= e.t) v += p * Math.exp(-(m - e.t) * 14);
    if (m >= e.t + 0.18) v += p * 0.7 * Math.exp(-(m - e.t - 0.18) * 9);
  }
  return v;
}

export function lightAt(kind, t, strength, seed) {
  const P = 8;
  if (kind === 'lightning') return flashAt(t, seed, strength);
  if (kind === 'fire') return 0.07 * strength * (Math.sin(TAU * t * 3 / P) * 0.5 + Math.sin(TAU * t * 7 / P + 1.3) * 0.3 + Math.sin(TAU * t * 13 / P + 0.4) * 0.2) + 0.035 * strength;
  if (kind === 'neon') { const m = t % P; return -0.4 * strength * (+(m > 1.2 && m < 1.28) + +(m > 1.4 && m < 1.46) + +(m > 5.1 && m < 5.16)); }
  if (kind === 'lamp') return 0.06 * strength * (0.5 + 0.5 * Math.sin(TAU * t / P));
  return 0;
}

/** Vùng chuẩn hoá theo ẢNH → theo KHUNG (ảnh co giãn kiểu cover, cắt giữa). */
export function coverRect(rect, iw, ih, W, H) {
  const s = Math.max(W / iw, H / ih), sw = iw * s, sh = ih * s, ox = (sw - W) / 2, oy = (sh - H) / 2;
  let x0 = (rect[0] * sw - ox) / W, y0 = (rect[1] * sh - oy) / H, x1 = ((rect[0] + rect[2]) * sw - ox) / W, y1 = ((rect[1] + rect[3]) * sh - oy) / H;
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(1, x1); y1 = Math.min(1, y1);
  return [x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0)];
}

/** Nghịch đảo: vùng theo khung → theo ảnh. */
export function frameToImage(r, iw, ih, W, H) {
  const s = Math.max(W / iw, H / ih), sw = iw * s, sh = ih * s, ox = (sw - W) / 2, oy = (sh - H) / 2;
  const v = [(r[0] * W + ox) / sw, (r[1] * H + oy) / sh, (r[2] * W) / sw, (r[3] * H) / sh];
  return v.map((x) => Math.round(Math.max(0, Math.min(1, x)) * 1000) / 1000);
}

// ---------------------------------------------------------------- Pomodoro (dùng chung cho hình và tiếng chuông)
/** Giai đoạn tại giây t: 'focus' (tập trung) hoặc 'break' (nghỉ); rem = số giây còn lại của giai đoạn, n = số vòng. */
export function pomoPhase(t, work, brk) {
  work = Math.max(10, work); brk = Math.max(5, brk);
  const cyc = work + brk, n = Math.floor(Math.max(0, t) / cyc), m = Math.max(0, t) - n * cyc;
  return m < work ? { kind: 'focus', rem: work - m, n: n + 1 } : { kind: 'break', rem: cyc - m, n: n + 1 };
}
/** Các thời điểm đổi giai đoạn trong (0, D). */
export function pomoBounds(D, work, brk) {
  work = Math.max(10, work); brk = Math.max(5, brk);
  const out = []; let t = 0, focus = true;
  while (true) { t += focus ? work : brk; focus = !focus; if (t >= D - 0.5) break; out.push(t); }
  return out;
}
