// Máy đánh: đọc đường cầu (trễ theo độ khó), chạy tới điểm chạm tốt nhất, chọn cú đánh theo vị trí đối thủ.
import { at, side, COURT } from './rules.js';
export const LEVELS = [
  { n: 'Dễ', react: .46, speed: 3.3, err: .42, miss: .11, smart: .25, top: 2.45 },
  { n: 'Vừa', react: .28, speed: 4.1, err: .18, miss: .045, smart: .65, top: 2.65 },
  { n: 'Khó', react: .15, speed: 4.9, err: .06, miss: .018, smart: .95, top: 2.8 }];
export const REACH = { h: 1.35, up: 2.75, low: .12 };
// điểm đón cầu: sớm nhất mà người (tốc độ v, từ p) kịp tới; ưu tiên đánh cao
export function intercept(path, me, p, speed, t0, top) {
  const s = side(me); let fallback = null;
  for (const q of path) {
    if (q.t < t0 || q.z * s <= .15 || q.y > REACH.up || q.y < REACH.low) continue;
    const need = Math.max(0, Math.hypot(q.x - p.x, q.z + s * .25 - p.z) - .75) / speed, ok = need <= q.t - t0;
    if (ok && q.y < (top || 2.45)) return q; if (!fallback && q.y < 1.0) fallback = q;
  }
  return fallback || path[path.length - 1];
}
export function think(level, me, p, opp, rnd) {
  const L = LEVELS[level];
  return {
    plan(shot, now) {                                              // gọi khi đối thủ vừa đánh
      const q = intercept(shot.path, me, p, L.speed, L.react, L.top), out = Math.abs(shot.x) > COURT.width + .12 || Math.abs(shot.z) > COURT.half + .12 || shot.z * side(me) < 0;
      if (out && rnd() < L.smart + .1) return null;                // cầu ra ngoài: để rơi
      return { at: shot.t0 + L.react, hit: shot.t0 + q.t, x: q.x, z: q.z + side(me) * .25, miss: rnd() < L.miss * (shot.type === 'smash' ? 4 : shot.type === 'net' ? 2 : 1) };
    },
    choose(y, z) {                                                 // chọn cú đánh + hướng
      const smart = rnd() < L.smart, ax = smart ? -Math.sign(opp.x * side(me) || (rnd() - .5)) * (.55 + rnd() * .4) : rnd() * 2 - 1, deep = Math.abs(opp.z) > 3.6;
      let kind = 'clear';
      if (y > 2.05 && Math.abs(z) < 5.2 && rnd() < .35 + L.smart * .4) kind = 'smash';
      else if (smart ? deep && rnd() < .65 : rnd() < .3) kind = 'drop';
      else if (y > 1.3 && y < 2 && rnd() < .35) kind = 'smash';
      return { kind, aim: ax, depth: rnd() * .8 - .3, quality: Math.max(0, 1 - L.err * (.4 + rnd() * 1.2)) };
    }
  };
}
