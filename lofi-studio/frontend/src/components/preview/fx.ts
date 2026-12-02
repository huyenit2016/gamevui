// Mô phỏng hiệu ứng trên canvas để xem trước. Cùng ý tưởng với backend (hạt tuần hoàn chu kỳ 4 s,
// vẽ trong vùng mặt nạ), nhưng KHÔNG giống hệt từng điểm ảnh: video thật do FFmpeg render.
export type Rect = [number, number, number, number];
type P = { x: number; y: number; ph: number; z: number; laps: number };

export const LOOP = 4;
const TAU = Math.PI * 2;

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const COUNT: Record<string, number> = { rain: 900, droplets: 70, snow: 380, dust: 140, fireflies: 40, leaves: 34, embers: 120, steam: 26, clouds: 9, shimmer: 160 };
const cache = new Map<string, P[]>();

function particles(kind: string, intensity: number, seed: number): P[] {
  const key = `${kind}|${intensity.toFixed(2)}|${seed}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const r = rng(seed * 97 + kind.length);
  const n = Math.max(3, Math.floor((COUNT[kind] ?? 100) * Math.max(0.05, Math.min(1, intensity))));
  const out: P[] = [];
  for (let i = 0; i < n; i++) {
    out.push({ x: r(), y: r(), ph: r() * TAU, z: 0.4 + r() * 0.6, laps: kind === "rain" ? 5 + Math.floor(r() * 4) : kind === "embers" ? 1 + Math.floor(r() * 2) : 1 });
  }
  cache.set(key, out);
  return out;
}

export function drawEffect(ctx: CanvasRenderingContext2D, kind: string, t: number, W: number, H: number, intensity: number, seed: number, opacity: number) {
  const ps = particles(kind, intensity, seed);
  const f = (t % LOOP) / LOOP;
  const s = Math.min(W, H) / 1080;
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.globalAlpha = opacity;
  for (const p of ps) {
    const z = p.z;
    if (kind === "rain") {
      const y = ((p.y * H + p.laps * H * f) % (H + 60 * s)) - 30 * s;
      const x = p.x * W - y * 0.08;
      const L = (18 + 26 * z) * s;
      const c = Math.round(110 + 120 * z);
      ctx.strokeStyle = `rgb(${c * 0.85},${c * 0.9},${c})`;
      ctx.lineWidth = Math.max(1, 1.4 * s * z);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 0.12 * L, y + L); ctx.stroke();
    } else if (kind === "droplets") {
      const y = ((p.y * H + H * f) % (H + 40 * s)) - 20 * s;
      const x = p.x * W + 3 * s * Math.sin(TAU * f * 3 + p.ph);
      const r = (2.5 + 4.5 * z) * s, tr = (30 + 80 * z) * s;
      ctx.strokeStyle = "rgb(38,44,58)"; ctx.lineWidth = Math.max(1, r * 0.9);
      ctx.beginPath(); ctx.moveTo(x, y - tr); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = "rgb(70,80,100)"; ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.15, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = "rgb(200,210,235)"; ctx.beginPath(); ctx.ellipse(x - r * 0.2, y - r * 0.45, r * 0.25, r * 0.25, 0, 0, TAU); ctx.fill();
    } else if (kind === "snow") {
      const y = (p.y * H + H * f) % H, x = p.x * W + 14 * s * Math.sin(TAU * f * 2 + p.ph), r = (1.2 + 2.6 * z) * s;
      const c = Math.round(170 + 85 * z); ctx.fillStyle = `rgb(${c},${c},${c})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    } else if (kind === "dust") {
      const x = p.x * W + 18 * s * Math.sin(TAU * f + p.ph), y = p.y * H + 12 * s * Math.cos(TAU * f + p.ph * 1.7);
      const a = 0.5 + 0.5 * Math.sin(TAU * f + p.ph), c = Math.round(60 + 90 * a * z);
      ctx.fillStyle = `rgb(${c},${c},${c * 0.9})`; ctx.beginPath(); ctx.arc(x, y, 1.3 * s, 0, TAU); ctx.fill();
    } else if (kind === "fireflies") {
      const x = p.x * W + 30 * s * Math.sin(TAU * f + p.ph), y = p.y * H + 20 * s * Math.sin(TAU * f * 2 + p.ph);
      const a = Math.max(0, Math.sin(TAU * f + p.ph));
      const g = ctx.createRadialGradient(x, y, 0, x, y, 9 * s);
      g.addColorStop(0, `rgba(200,255,120,${a})`); g.addColorStop(1, "rgba(200,255,120,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 9 * s, 0, TAU); ctx.fill();
    } else if (kind === "leaves") {
      const y = (p.y * H + H * f) % H, x = p.x * W + 40 * s * Math.sin(TAU * f + p.ph), ang = TAU * f * 2 + p.ph, r = (6 + 6 * z) * s;
      ctx.strokeStyle = `rgb(${200 * z},${110 * z},40)`; ctx.lineWidth = Math.max(2, 5 * s);
      ctx.beginPath(); ctx.moveTo(x + r * Math.cos(ang), y + r * 0.5 * Math.sin(ang)); ctx.lineTo(x - r * Math.cos(ang), y - r * 0.5 * Math.sin(ang)); ctx.stroke();
    } else if (kind === "embers") {
      const y = H - (((1 - p.y) * H + p.laps * H * f) % H), x = p.x * W + 10 * s * Math.sin(TAU * f * 3 + p.ph);
      const a = 0.6 + 0.4 * Math.sin(TAU * f * 4 + p.ph);
      ctx.fillStyle = `rgb(${255 * a},${140 * a},${40 * a})`; ctx.beginPath(); ctx.arc(x, y, 1.6 * s, 0, TAU); ctx.fill();
    } else if (kind === "steam") {
      const tt = (f + p.ph / TAU) % 1, y = H * (1 - tt), x = W / 2 + (p.x - 0.5) * W * 0.3 + 0.15 * W * Math.sin(TAU * tt + p.ph);
      const r = (0.08 + 0.18 * tt) * W, c = 70 * Math.sin(Math.PI * tt);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${c},${c},${c},1)`); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    } else if (kind === "clouds") {
      const x = ((p.x * W + W * f) % (W * 1.4)) - W * 0.2, y = p.y * H * 0.4, r = (90 + 120 * z) * s, c = 40 + 30 * z;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 1.8);
      g.addColorStop(0, `rgba(${c},${c},${c * 1.1},1)`); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r * 1.8, r * 0.6, 0, 0, TAU); ctx.fill();
    } else if (kind === "shimmer") {
      const a = Math.max(0, Math.sin(TAU * f * 2 + p.ph)), L = 26 * s * z, c = 160 * a;
      ctx.strokeStyle = `rgb(${c},${c},${c * 0.85})`; ctx.lineWidth = Math.max(1, 2 * s);
      ctx.beginPath(); ctx.moveTo(p.x * W - L, p.y * H); ctx.lineTo(p.x * W + L, p.y * H); ctx.stroke();
    }
  }
  ctx.restore();
}

// Lịch chớp gần đúng (preview). Chu kỳ 96 s như backend.
export function flashAt(t: number, seed: number, strength: number) {
  const r = rng(seed * 7919 + 13);
  const P = 96, m = t % P;
  let v = 0;
  for (let i = 0; i < 3; i++) {
    const a = 4 + r() * (P - 10), p = (0.5 + r() * 0.5) * strength * 0.55;
    if (m >= a) v += p * Math.exp(-(m - a) * 14);
    if (m >= a + 0.18) v += p * 0.7 * Math.exp(-(m - a - 0.18) * 9);
  }
  return v;
}

export function lightingAt(kind: string, t: number, strength: number, seed: number) {
  const P = 8;
  if (kind === "lightning") return flashAt(t, seed, strength);
  if (kind === "fire_glow") return 0.06 * strength * (Math.sin(TAU * t * 3 / P) * 0.5 + Math.sin(TAU * t * 7 / P + 1.3) * 0.3 + Math.sin(TAU * t * 13 / P + 0.4) * 0.2) + 0.03 * strength;
  if (kind === "neon_flicker") { const m = t % P; return -0.35 * strength * (+(m > 1.2 && m < 1.28) + +(m > 1.4 && m < 1.46) + +(m > 5.1 && m < 5.16)); }
  if (kind === "lamp_breath") return 0.05 * strength * Math.sin(TAU * t / P);
  return 0;
}

export function coverRect(rect: Rect, iw: number, ih: number, W: number, H: number): Rect {
  const s = Math.max(W / iw, H / ih), sw = iw * s, sh = ih * s, ox = (sw - W) / 2, oy = (sh - H) / 2;
  let x0 = (rect[0] * sw - ox) / W, y0 = (rect[1] * sh - oy) / H, x1 = ((rect[0] + rect[2]) * sw - ox) / W, y1 = ((rect[1] + rect[3]) * sh - oy) / H;
  x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(1, x1); y1 = Math.min(1, y1);
  return [x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0)];
}
