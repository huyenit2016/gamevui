// Luật + vật lý cầu lông (thuần, không đụng DOM/THREE) – dùng chung cho đấu với máy và đấu online. Toạ độ (mét): x ngang, y cao, z dọc sân; lưới ở z=0.
// Bên 0 đứng phía z>0, bên 1 phía z<0.
export const COURT = { half: 6.7, width: 2.59, net: 1.524, service: 1.98 };
export const G = 9.81, VT = 6.8, K = G / (VT * VT);          // lực cản bình phương: vận tốc tới hạn của cầu ≈ 6,8 m/s
export const DT = 1 / 240;
export const side = s => s === 0 ? 1 : -1;
export function stepShuttle(s, dt) { const v = Math.hypot(s.vx, s.vy, s.vz), k = K * v * dt, f = 1 / (1 + k); s.vx *= f; s.vy = (s.vy - G * dt) * f; s.vz *= f; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; }
// Mô phỏng tới khi chạm đất; trả về đường bay (mỗi 1/60 s), điểm rơi, có chạm lưới không
export function fly(p) {
  const s = { ...p }, path = [{ t: 0, x: s.x, y: s.y, z: s.z }]; let t = 0, n = 0, net = null;
  while (s.y > 0 && t < 8) {
    const pz = s.z, py = s.y; stepShuttle(s, DT); t += DT;
    if (net === null && pz !== 0 && pz * s.z <= 0) { const y = py + (s.y - py) * (pz / (pz - s.z)); if (y < COURT.net && Math.abs(s.x) <= 3.05) { net = y; s.vz *= -.04; s.vx *= .15; s.vy = Math.min(0, s.vy) * .2; s.z = pz > 0 ? .04 : -.04; } }
    if (++n % 4 === 0 || s.y <= 0) path.push({ t, x: s.x, y: Math.max(0, s.y), z: s.z });
  }
  return { path, dur: t, x: s.x, z: s.z, net: net !== null };
}
export function at(path, t) { const n = path.length; if (t <= 0) return path[0]; if (t >= path[n - 1].t) return path[n - 1]; let i = Math.min(n - 2, Math.max(0, Math.floor(t * 60))); while (i < n - 2 && path[i + 1].t < t) i++; while (i > 0 && path[i].t > t) i--; const a = path[i], b = path[i + 1], u = (t - a.t) / (b.t - a.t || 1); return { t, x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u }; }
// Tìm vận tốc đầu để cầu rơi đúng (tx, tz) với góc bắn elev (rad). Tầm xa tăng theo tốc độ nên chia đôi.
export function aim(x, y, z, tx, tz, elev) {
  const dx = tx - x, dz = tz - z, D = Math.hypot(dx, dz) || .01, ux = dx / D, uz = dz / D;
  let lo = 1, hi = 130, v = 20;
  for (let i = 0; i < 22; i++) { v = (lo + hi) / 2; const s = { x: 0, y, z: 0, vx: v * Math.cos(elev), vy: v * Math.sin(elev), vz: 0 }; let t = 0; while (s.y > 0 && t < 8) { stepShuttle(s, DT * 2); t += DT * 2; } s.x > D ? hi = v : lo = v; }
  return { x, y, z, vx: ux * v * Math.cos(elev), vy: v * Math.sin(elev), vz: uz * v * Math.cos(elev) };
}
const netClear = p => { const s = { ...p }; let t = 0; while (t < 3) { const pz = s.z, py = s.y; stepShuttle(s, DT * 2); t += DT * 2; if (pz * s.z <= 0) return py + (s.y - py) * (pz / (pz - s.z || 1)) - COURT.net; if (s.y <= 0) break; } return 9; };
// góc thấp nhất (tính từ base) mà cầu vẫn qua lưới
function shot(x, y, z, tx, tz, base, margin) { let e = base, p; for (let i = 0; i < 16; i++) { p = aim(x, y, z, tx, tz, e); if (netClear(p) >= margin) break; e += .07; } return p; }
export const SHOTS = { clear: 'Phông cầu', drop: 'Bỏ nhỏ', smash: 'Đập cầu', drive: 'Tạt cầu', net: 'Gài lưới', lift: 'Hất cầu', serve: 'Giao cầu' };
// Chọn cú đánh thật theo nút bấm + độ cao điểm chạm: kind 'clear' | 'smash' | 'drop'
export function resolveShot(kind, y, z) {
  const near = Math.abs(z) < 2.6;
  if (kind === 'smash') return y > 2.05 ? 'smash' : 'drive';
  if (kind === 'drop') return y < 1.45 && near ? 'net' : 'drop';
  return y < 1.35 ? 'lift' : 'clear';
}
// Đánh cầu: hitter = bên đánh; aimx ∈ [-1,1] theo mắt người đánh (1 = phải); depth ∈ [-1,1]; quality ∈ [0,1] (đúng nhịp = 1)
export function strike(type, hitter, x, y, z, aimx, depth, quality, rnd) {
  const d = -side(hitter);                                   // hướng sang sân đối phương theo trục z
  const err = (1 - quality), jit = () => (rnd() * 2 - 1);
  let tx = aimx * side(hitter) * 2.2 + jit() * (.12 + err * .85), dist, p;
  if (type === 'smash') { dist = 3.9 + depth * 1.3 + jit() * (.2 + err * 1.1); p = aim(x, y, z, tx, d * dist, -Math.atan2(y - .1, Math.abs(z) + dist) * .62 + err * .06); for (let i = 0; i < 14 && netClear(p) < .03 + jit() * err * .12; i++) p = aim(x, y, z, tx, d * dist, Math.asin(p.vy / Math.hypot(p.vx, p.vy, p.vz)) + .035); return p; }
  if (type === 'drive') { dist = 4.4 + depth * 1.2 + jit() * (.25 + err); return shot(x, y, z, tx, d * dist, .02, .08 - err * .15); }
  if (type === 'drop') { dist = 1.35 + depth * .55 + jit() * (.15 + err * .8); return shot(x, y, z, tx, d * dist, y > 1.9 ? -.12 : .25, .14 - err * .22); }
  if (type === 'net') { dist = .65 + depth * .3 + jit() * (.1 + err * .5); return shot(x, y, z, tx, d * dist, .9, .12 - err * .22); }
  if (type === 'lift') { dist = 5.75 + depth * .6 + jit() * (.2 + err * 1.2); return shot(x, y, z, tx, d * dist, .98, .6); }
  dist = 5.8 + depth * .65 + jit() * (.2 + err * 1.25); return shot(x, y, z, tx, d * dist, y > 1.8 ? .55 : .8, .5);
}
// Giao cầu: chéo sân, người giao đứng ô phải (điểm chẵn) hoặc trái (điểm lẻ)
export const serveBoxX = (server, score) => side(server) * (score % 2 === 0 ? 1 : -1);        // dấu x của người giao
export function serveSpot(server, score, receiver) { const sx = serveBoxX(server, score), s = side(server); return receiver ? { x: -sx * 1.3, z: -s * 3.9 } : { x: sx * .7, z: s * 2.5 }; }
export function serve(long, server, score, x, z, rnd) {
  const d = -side(server), tx = -serveBoxX(server, score) * (long ? 1.6 : 1.0) + (rnd() - .5) * .35, tz = d * (long ? 5.95 + rnd() * .35 : 2.25 + rnd() * .3);
  return shot(x, 1.05, z - side(server) * .45, tx, tz, long ? .95 : .3, long ? .7 : .07);
}
// Ai thắng pha cầu khi cầu rơi: lastHit = bên đánh cuối; serveScore = điểm người giao nếu đây là cú giao (khác null)
export function judge(land, lastHit, isServe, serveScore) {
  const s = side(lastHit), over = land.z * s < 0;                     // đã sang sân đối phương
  let inn = over && Math.abs(land.x) <= COURT.width + .02 && Math.abs(land.z) <= COURT.half + .02;
  if (isServe && inn) { const sx = serveBoxX(lastHit, serveScore); inn = Math.abs(land.z) >= COURT.service - .02 && land.x * sx <= .02; }
  return { in: inn, winner: inn ? lastHit : 1 - lastHit, reason: inn ? 'Cầu chạm sân' : !over ? (land.net ? 'Cầu mắc lưới' : 'Cầu không qua lưới') : isServe ? 'Giao cầu lỗi' : 'Cầu ra ngoài' };
}
// Tỉ số: thắng khi đạt `to` và cách 2 điểm, hoặc chạm trần (to+9)
export function winnerOf(score, to) { const cap = to + 9; for (const i of [0, 1]) if (score[i] >= cap || score[i] >= to && score[i] - score[1 - i] >= 2) return i; return null; }
