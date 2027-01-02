// Mạng đường (thuần, không đụng tới hình): 3 đường song song chạy về phía trước + các nhánh nối, lặp lại sau mỗi 720 m.
// A = đại lộ (x = 0), R = đường Hoa Sen (x = 96), L = đường Bờ Kè ven kênh (x = -96). s = quãng đường về phía trước = -z.
export const L = 120, N = 6, JUNC = [1, 4], mod = c => ((c % N) + N) % N;
export const STREET = {
  A: { X: 0, n: 'Đại lộ', lo: 1.31, hi: 9.59, near: 6.6, mk: 8.6, kerb: 10.95 },
  R: { X: 96, n: 'Hoa Sen', lo: -3.7, hi: 4.35, near: 1.7, mk: 3.5, kerb: 5.8 },
  L: { X: -96, n: 'Bờ Kè', lo: -3.7, hi: 4.35, near: 1.7, mk: 3.5, kerb: 5.8 },
};
export const ALLEY = { 2: '42', 5: '118', 3: '205', 0: '9' }, ZA = 47, ZB = 13, Z0 = 56, XD = 58, XV = 134; // hẻm 42, 118 nối đại lộ; 205, 9 ở bên kia đường Hoa Sen
const lerp = (a, b, t) => a + (b - a) * t, cl = (v, a, b) => Math.max(a, Math.min(b, v));
// Đường gấp khúc bo góc: điểm [x, z, bán kính]; z theo đoạn đường (dương = phía sau)
function mk(C, ramp) {
  const pts = [], cor = [], D = [0], n = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
  C.forEach((c, i) => { if (!c[2]) return pts.push([c[0], c[1]]); const u = n(c, C[i - 1]), v = n(c, C[i + 1]), R = c[2], o = [c[0] + (u[0] + v[0]) * R, c[1] + (u[1] + v[1]) * R]; for (let k = 0; k <= 14; k++) { const t = k / 14 * Math.PI / 2; if (k === 7) cor.push(pts.length); pts.push([o[0] - v[0] * R * Math.cos(t) - u[0] * R * Math.sin(t), o[1] - v[1] * R * Math.cos(t) - u[1] * R * Math.sin(t)]); } });
  for (let i = 1; i < pts.length; i++) D[i] = D[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const len = D.at(-1), a0 = pts[0], a1 = pts.at(-1);
  const raw = d => { if (d <= 0) return [a0[0], a0[1] - d]; if (d >= len) return [a1[0], a1[1] - (d - len)]; let i = 1; while (D[i] < d) i++; const t = (d - D[i - 1]) / (D[i] - D[i - 1] || 1); return [lerp(pts[i - 1][0], pts[i][0], t), lerp(pts[i - 1][1], pts[i][1], t)]; };
  return { len, pts, s0: -a0[1], s1: -a1[1], x0: a0[0], x1: a1[0], cor: cor.map(i => D[i]), at(d, w = 0) { const p = raw(d), a = raw(d - .35), b = raw(d + .35), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l, x = p[0] - tz * w; return { x, z: p[1] + tx * w, ry: Math.atan2(tx, tz), y: ramp ? .17 * ramp(p[0]) : 0 }; } };
}
const up = (a, b) => x => cl((x - a) / (b - a), 0, 1), west = x => up(9.4, 10.8)(x) * up(91.6, 90.2)(x), RX = 98.3, LX = -93.7;
// from/to: đường đầu/cuối · cs: các đoạn có nhánh này · turn: phải rẽ bên nào để vào · alley: hẻm
export const PATH = {
  JR: Object.assign(mk([[8.4, 14], [8.4, 6.7, 5], [RX, 6.7, 5], [RX, -8]]), { from: 'A', to: 'R', cs: JUNC, turn: 'r', hw: 1.2, n: 'Hoa Sen' }),
  JL: Object.assign(mk([[3.2, 12], [3.2, -1.7, 6], [LX, -1.7, 5], [LX, -16]]), { from: 'A', to: 'L', cs: JUNC, turn: 'l', hw: 1.2, n: 'Bờ Kè' }),
  RJ: Object.assign(mk([[RX, 14], [RX, -6.7, 6], [8.4, -6.7, 5], [8.4, -18]]), { from: 'R', to: 'A', cs: JUNC, turn: 'l', hw: 1.2, n: 'Đại lộ' }),
  LJ: Object.assign(mk([[LX, 14], [LX, 1.7, 5], [3.2, 1.7, 6], [3.2, -16]]), { from: 'L', to: 'A', cs: JUNC, turn: 'r', hw: 1.2, n: 'Đại lộ' }),
  U: Object.assign(mk([[8.4, Z0], [8.4, ZA, 5], [XD, ZA, 3.4], [XD, ZB, 3.4], [8.4, ZB, 5], [8.4, 4]], west), { from: 'A', to: 'A', cs: [2, 5], turn: 'r', hw: 1.1, alley: 1 }),
  X: Object.assign(mk([[8.4, Z0], [8.4, ZA, 5], [RX, ZA, 4.5], [RX, 32]], west), { from: 'A', to: 'R', cs: [2, 5], turn: 'r', hw: 1.1, alley: 1, fork: 1 }),
  Y: Object.assign(mk([[RX, 24], [RX, ZB, 4.5], [8.4, ZB, 5], [8.4, 4]], west), { from: 'R', to: 'A', cs: [2, 5], turn: 'l', hw: 1.1, alley: 1 }),
  V: Object.assign(mk([[RX + 1, Z0], [RX + 1, ZA, 4.5], [XV, ZA, 3.4], [XV, ZB, 3.4], [RX + 1, ZB, 4.5], [RX + 1, 4]], up(100.6, 101.8)), { from: 'R', to: 'R', cs: [0, 3], turn: 'r', hw: 1.1, alley: 1 }),
};
// U và X chung nhau tới góc đầu tiên: tới FORK thì mới chọn rẽ trái hay đi thẳng
export const FORK = (() => { let d = 0; while (Math.hypot(PATH.U.at(d).x - PATH.X.at(d).x, PATH.U.at(d).z - PATH.X.at(d).z) < .01) d += .25; return d - .5; })();
export const hemNo = c => ALLEY[mod(c)], next = (k, s) => { const p = PATH[k]; let c = Math.ceil((s - p.s0) / L); while (!p.cs.includes(mod(c))) c++; return c; };
const outs = { A: ['JR', 'JL', 'X'], R: ['RJ', 'Y'], L: ['LJ'] };
/* Đích: {st, s} trên đường lớn, hoặc {al: {k, c, dd}} trong hẻm k, đoạn c, cách miệng hẻm dd mét */
export function route(st, s, tg, depth = 3) {
  const h = tg.al ? PATH[tg.al.k].from : tg.st, gs = tg.al ? tg.al.c * L + PATH[tg.al.k].s0 : tg.s;
  if (st === h && s <= gs + 1) return { dist: gs - s + (tg.al ? tg.al.dd : 0), steps: tg.al ? [{ k: tg.al.k, c: tg.al.c }] : [] };
  if (!depth || s > gs) return null; let best = null;
  for (const k of outs[st]) { const p = PATH[k]; if (p.to === st) continue; const c = next(k, depth === 3 ? s - 4.4 : s + 3), e = c * L + p.s1; if (e > gs) continue; const r = route(p.to, e, tg, depth - 1); if (!r) continue; const dist = c * L + p.s0 - s + p.len + r.dist; if (!best || r.steps.length + 1 < best.steps.length || (r.steps.length + 1 === best.steps.length && dist < best.dist)) best = { dist, steps: [{ k, c }, ...r.steps] }; }
  return best;
}
// Sớm nhất có mặt ở đường `to` khi đang ở st, s
export function reach(st, s, to, depth = 2) { if (st === to) return s; if (!depth) return Infinity; let m = Infinity; for (const k of outs[st]) { const p = PATH[k]; if (p.to === st) continue; const c = next(k, s + 30); m = Math.min(m, reach(p.to, c * L + p.s1, to, depth - 1)); } return m; }
// Dời điểm dừng ra khỏi ngã tư, miệng hẻm và trạm dịch vụ
export function clearS(st, s, stops) { for (let i = 0; i < 12; i++) { const c = Math.round(s / L), z = s - c * L, m = mod(c), bad = (JUNC.includes(m) && Math.abs(z) < 30) || ((st === 'A' || st === 'R') && [2, 5].includes(m) && ((z > -62 && z < -36) || (z > -28 && z < 4))) || (st === 'R' && [0, 3].includes(m) && ((z > -62 && z < -36) || (z > -28 && z < 4))) || (st === 'A' && stops[m] && Math.abs(z + stops[m][1]) < 17); if (!bad) return s; s += 8; } return s; }
