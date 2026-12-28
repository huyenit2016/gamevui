// Cầu Lông 3D: vòng lặp trận đấu (đấu máy + online 1–1), điều khiển, hoạt hoạ, giao diện.
import { createScene } from './scene.js';
import { makeAudio } from './audio.js';
import { think, intercept, LEVELS } from './ai.js';
import * as Net from './net.js';
import { side, fly, at, strike, serve, serveSpot, judge, winnerOf, resolveShot, SHOTS } from './rules.js';
import { clonePose } from './rig.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const store = { get(k, d) { try { const v = localStorage.getItem('gv_cl_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('gv_cl_' + k, JSON.stringify(v)); } catch (e) {} } };
export const LOOKS = [
  { n: 'Đỏ lửa', f: 0, c: { shirt: '#e8313f', shorts: '#1b2340' } }, { n: 'Xanh biển', f: 0, c: { shirt: '#1e6bff', shorts: '#0f172a', sole: '#22d3ee', frame: '#f59e0b', skin: '#c98d63', hair: '#120d0c' } },
  { n: 'Hồng neon', f: 1, c: { shirt: '#ec4899', shorts: '#3b0764', sole: '#f9a8d4', frame: '#f472b6', hair: '#5a2d18', skin: '#f0c3a2' } }, { n: 'Ngọc bích', f: 1, c: { shirt: '#10b981', shorts: '#f8fafc', trim: '#064e3b', frame: '#a78bfa', skin: '#d79c74', hair: '#15100f' } }];
const cleanName = s => String(s || '').replace(/[\u0000-\u001f\u007f\u202a-\u202e]/g, '').trim().slice(0, 16);
const touch = matchMedia('(pointer:coarse)').matches || new URLSearchParams(location.search).has('touch');
const cfg = { name: cleanName(store.get('name', '')) || cleanName((() => { try { return JSON.parse(localStorage.getItem('gv_lo_name')); } catch (e) { return ''; } })()), look: store.get('look', 0) % 4, level: store.get('level', 1) % 3, to: store.get('to', 11) === 21 ? 21 : 11, assist: store.get('assist', true), sound: store.get('sound', true), q: new URLSearchParams(location.search).get('q') || store.get('q', touch ? 'low' : 'high') };
const audio = makeAudio(); audio.toggle(cfg.sound);
let V = null, clock = 0, M = null, net = null, stopRooms = null, manual = false, cheer = 0, rnd = Math.random;
const keys = {}, joy = { x: 0, y: 0 };

/* ---------- màn hình ---------- */
const screen = id => { $$('.screen').forEach(s => s.classList.toggle('on', s.id === id)); document.body.dataset.screen = id || 'game'; };
const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2800); };
const banner = (t, sub, cls) => { const e = $('#banner'); e.className = 'on ' + (cls || ''); e.querySelector('b').textContent = t; e.querySelector('span').textContent = sub || ''; clearTimeout(banner.t); banner.t = setTimeout(() => { e.className = ''; }, 1900); };

/* ---------- nhân vật trên sân ---------- */
function mkPlayer(i, look) {
  const L = LOOKS[look], v = V.player(L.c, !!L.f), s = side(i);
  return Object.assign(v, { i, look, x: 0, z: s * 3.6, vx: 0, vz: 0, yaw: i === 0 ? Math.PI : 0, sw: null, phase: 0, jump: 0, target: clonePose(v.P.ready), ring: V.ring(M.me === i ? '#ffc928' : '#f3f7ee') });
}
const dropPlayers = () => { if (M && M.p) M.p.forEach(p => { p.dispose(); V.S.remove(p.ring); }); };
function swingType(p, pos) { if (pos.y > 1.62) return 'over'; const local = (pos.x - p.x) * (p.i === 0 ? -1 : 1); return local < .12 ? 'fore' : 'back'; }
const startSwing = (p, type, pos) => { p.sw = { t: 0, type: type || swingType(p, pos), hit: null }; };
const contactSwing = (p, type, y) => { if (!p.sw || p.sw.hit !== null) p.sw = { t: .1, type, hit: null }; p.sw.hit = p.sw.t; p.sw.type = type; p.sw.jump = type === 'over' && y > 2.3 ? Math.min(.45, (y - 2.2) * .7) : 0; };
function animate(p, dt) {
  const P = p.P, T = p.target; let pose = P.ready, rate = 13;
  const sw = p.sw; if (sw) { sw.t += dt; if (sw.hit === null) { pose = P[sw.type === 'serve' ? 'serve0' : sw.type + '0']; rate = 18; if (sw.t > .55 && sw.type !== 'serve') p.sw = null; } else { const u = sw.t - sw.hit; pose = P[sw.type === 'serve' ? 'serve1' : sw.type + (u < .1 ? '1' : '2')]; rate = u < .1 ? 34 : 14; if (u > .42) p.sw = null; } }
  if (M && M.state === 'serve' && M.server === p.i && !sw) pose = P.serve0;
  if (M && (M.state === 'point' || M.state === 'over') && M.clockPoint + .35 < clock) pose = M.lastWinner === p.i ? P.win : P.lose;
  for (const k in pose) for (let j = 0; j < pose[k].length; j++) T[k][j] = pose[k][j];
  const sp = Math.hypot(p.vx, p.vz);
  if (sp > .35 && (!sw || sw.hit === null)) { // bước chân theo hướng chạy (đổi sang hệ toạ độ của người)
    const f = p.i === 0 ? -1 : 1, lx = p.vx * f / 4.4, lz = p.vz * f / 4.4, m = Math.min(1, sp / 3.5); p.phase += dt * (6 + sp * 1.7); const a = Math.sin(p.phase), lift = Math.cos(p.phase);
    for (const [k, s] of [['fL', 1], ['fR', -1]]) { T[k][0] += a * s * lx * .2; T[k][2] += a * s * lz * .34; T[k][1] += Math.max(0, lift * s) * .17 * m; T[k][3] += Math.max(0, lift * s) * .5 * m; }
    T.h[1] += Math.abs(lift) * .035 * m - .02 * m; T.sr[0] += lz * .09; T.sr[2] -= lx * .1; T.aL[2] -= a * .12 * m;
  } else if (!sw) { const b = Math.sin(clock * 3.1 + p.i * 2); T.h[1] += b * .012; T.aL[1] += b * .012; }
  p.apply(T, 1 - Math.exp(-dt * rate));
  let jy = 0; if (p.sw && p.sw.jump) { const u = p.sw.t - p.sw.hit + .14; if (u < .46) jy = Math.sin(Math.PI * u / .46) * p.sw.jump; }
  p.wrap.position.set(p.x, jy, p.z); p.wrap.rotation.y = p.yaw; p.ring.position.x = p.x; p.ring.position.z = p.z;
}

/* ---------- trận đấu ---------- */
function newMatch(mode, me, names, looks, to) {
  dropPlayers();
  M = { mode, me, to, names, p: null, score: [0, 0], server: 0, state: 'idle', shot: null, hits: 0, clockPoint: -9, lastWinner: 0, plan: null, brain: null, longest: 0, smashes: 0, top: 0 };
  M.p = [mkPlayer(0, looks[0]), mkPlayer(1, looks[1])]; $('#banner').className = ''; $('#shot').className = '';
  const me0 = looks[me], op0 = looks[1 - me], rs = document.documentElement.style; rs.setProperty('--c0', LOOKS[me0].c.shirt); rs.setProperty('--c1', LOOKS[op0].c.shirt); $('#p0').src = `assets/look${me0}.webp`; $('#p1').src = `assets/look${op0}.webp`; document.body.classList.remove('seen'); intro(me0, op0, names[me], names[1 - me]);
  if (mode === 'ai') M.brain = think(cfg.level, 1, M.p[1], M.p[0], () => rnd());
  $('#n0').textContent = names[me]; $('#n1').textContent = names[1 - me]; hud(); screen(''); nextRally(); audio.whistle();
}
function intro(a, b, na, nb) { const e = $('#vs'), im = e.querySelectorAll('img'), n = e.querySelectorAll('b'); im[0].src = `assets/full${a}.webp`; im[1].src = `assets/full${b}.webp`; n[0].textContent = na; n[1].textContent = nb; e.className = ''; void e.offsetWidth; e.className = 'on'; clearTimeout(intro.t); intro.t = setTimeout(() => { e.className = ''; }, 2100); }
const skipIntro = () => { $('#vs').className = ''; };
const rallyId = () => M.score[0] + M.score[1];
function nextRally() {
  M.state = 'serve'; M.shot = null; M.hits = 0; M.plan = null; M.serveAt = clock; M.swingReq = null; V.mark.visible = false;
  for (const p of M.p) { const sp = serveSpot(M.server, M.score[M.server], p.i !== M.server); p.x = sp.x; p.z = sp.z; p.vx = p.vz = 0; p.sw = null; }
  hud();
}
function hud() {
  const sc = [M.score[M.me], M.score[1 - M.me]]; sc.forEach((v, i) => { const e = $('#s' + i); if (e.textContent !== '' + v) { e.textContent = v; e.classList.remove('pop'); if (v) { void e.offsetWidth; e.classList.add('pop'); } } });
  const mp = [0, 1].some(i => winnerOf(M.score.map((v, k) => v + (k === i ? 1 : 0)), M.to) === i) && M.state !== 'over'; $('#to').textContent = mp ? 'Điểm quyết định' : 'Chạm ' + M.to; $('#board').classList.toggle('mp', mp); if (sc[0] + sc[1] > 2) document.body.classList.add('seen');
  V.led && V.led(M.names[M.me], sc[0], sc[1], M.names[1 - M.me]);
  $('#sv0').classList.toggle('on', M.server === M.me); $('#sv1').classList.toggle('on', M.server !== M.me);
  const mine = M.state === 'serve' && M.server === M.me; $('#hint').textContent = mine ? (touch ? 'Bạn giao cầu: bấm PHÔNG (giao sâu) hoặc BỎ NHỎ (giao ngắn)' : 'Bạn giao cầu: J = giao sâu · L = giao ngắn') : M.state === 'serve' ? 'Đối thủ đang chuẩn bị giao cầu…' : '';
  document.body.classList.toggle('serving', mine);
}
const launch = (p0, by, opts) => {
  const f = fly(p0); M.shot = Object.assign({ p: p0, t0: clock, by, scale: 1 }, f, opts); M.state = 'rally'; M.hits++; M.longest = Math.max(M.longest, M.hits);
  if (M.mode === 'net' && by === M.me) M.shot.scale = f.dur / (f.dur + Math.min(.6, net.rtt || .1)); // chờ tín hiệu đối thủ: làm cầu chậm đúng bằng độ trễ mạng
  V.mark.visible = by !== M.me && f.z * side(M.me) > 0; V.mark.position.set(f.x, .012, f.z);
  if (M.mode === 'ai') M.plan = by === 0 ? M.brain.plan(M.shot, clock) : null;
  hud();
};
function doServe(long) {
  if (M.state !== 'serve') return; const i = M.server, p = M.p[i], sv = M.score[i], p0 = serve(long, i, sv, p.x, p.z, () => rnd());
  contactSwing(p, 'serve', 1); p.sw.type = 'serve'; audio.hit(long ? 'clear' : 'drop'); launch(p0, i, { serve: true, sv, type: 'serve' }); shotName('serve', i);
  if (M.mode === 'net' && i === M.me) net.send({ t: 'hit', mid: net.mid, r: rallyId(), type: 'serve', sv, p: p0, x: p.x, z: p.z });
}
const shuttlePos = () => at(M.shot.path, (clock - M.shot.t0) * M.shot.scale);
function shotName(type, by, p0) { const e = $('#shot'), kmh = p0 && type === 'smash' ? Math.round(Math.hypot(p0.vx, p0.vy, p0.vz) * 3.6) : 0; e.textContent = (SHOTS[type] || '') + (kmh ? ` ${kmh} km/h` : ''); e.className = 'on ' + (by === M.me ? 'me' : 'op') + (kmh ? ' fast' : ''); if (kmh && by === M.me) { M.smashes++; M.top = Math.max(M.top, kmh); } clearTimeout(shotName.t); shotName.t = setTimeout(() => { e.className = ''; }, 900); }
function hitBy(i, q, kind, aimx, depth, quality) {
  const p = M.p[i], type = resolveShot(kind, q.y, p.z), p0 = strike(type, i, q.x, q.y, q.z, aimx, depth, quality, () => rnd());
  contactSwing(p, swingType(p, q), q.y); audio.hit(type); launch(p0, i, { serve: false, type }); shotName(type, i, p0); V.burst(q, type === 'smash' ? 1 : .45);
  if (type === 'smash') { document.body.classList.add('shake'); setTimeout(() => document.body.classList.remove('shake'), 180); }
  if (M.mode === 'net' && i === M.me) net.send({ t: 'hit', mid: net.mid, r: rallyId(), type, p: p0, x: p.x, z: p.z });
  return type;
}
function press(kind) {
  if (!M || M.state === 'over') return; skipIntro(); const me = M.me, p = M.p[me];
  if (M.state === 'serve') { if (M.server === me) doServe(kind !== 'drop'); return; }
  if (M.state !== 'rally' || (p.sw && p.sw.hit === null) || M.swingReq) return;
  M.swingReq = { kind, at: clock }; startSwing(p, null, shuttlePos()); audio.swing();
}
const inReach = (p, q, extra) => q.y <= 2.95 && q.y >= .08 && q.z * side(p.i) > .02 && Math.hypot(q.x - p.x, q.z - p.z) <= 1.45 + (extra || 0);
function point(winner, reason, score) {
  if (M.state === 'point' || M.state === 'over') return;
  M.score = score || M.score.map((v, i) => v + (i === winner ? 1 : 0)); M.server = winner; M.lastWinner = winner; M.state = 'point'; M.clockPoint = clock; M.swingReq = null; V.mark.visible = false; hud();
  const mine = winner === M.me, rally = M.hits; cheer = rally > 5 ? 1 : .6; audio.cheer(cheer); audio.whistle();
  const w = winnerOf(M.score, M.to);
  if (w !== null) { M.state = 'over'; M.winner = w; setTimeout(() => M && M.state === 'over' && endScreen(), manual ? 0 : 1400); (w === M.me ? audio.win : audio.lose)(); banner(w === M.me ? 'CHIẾN THẮNG!' : 'THUA CUỘC', `${M.score[M.me]} – ${M.score[1 - M.me]}`, w === M.me ? 'good' : 'bad'); }
  else banner(mine ? 'GHI ĐIỂM!' : 'MẤT ĐIỂM', reason + (rally > 4 ? ` · pha cầu ${rally} chạm` : ''), mine ? 'good' : 'bad');
}
function land() { // cầu chạm đất
  const s = M.shot, j = judge(s, s.by, s.serve, s.sv); audio.floor(); V.burst({ x: s.x, y: .03, z: s.z }, .6, true); if (s.net) audio.net();
  if (M.mode === 'net') { if (s.by === M.me) { if (clock - s.t0 > s.dur / s.scale + 6) point(j.winner, j.reason); return; } const sc = M.score.map((v, i) => v + (i === j.winner ? 1 : 0)); net.send({ t: 'point', mid: net.mid, r: rallyId(), w: j.winner, why: j.reason, sc }); point(j.winner, j.reason, sc); return; }
  point(j.winner, j.reason);
}

/* ---------- di chuyển ---------- */
function moveTo(p, tx, tz, speed, dt) { const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), s = d < .03 ? 0 : Math.min(speed, d / dt, d * 9); p.vx = s ? dx / d * s : 0; p.vz = s ? dz / d * s : 0; p.x += p.vx * dt; p.z += p.vz * dt; }
const limit = p => { const s = side(p.i); p.x = Math.max(-3.4, Math.min(3.4, p.x)); p.z = s * Math.max(.4, Math.min(7.3, p.z * s)); };
function input() {
  let x = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x, y = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + joy.y;
  const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } return { x, y, d };
}
function controlMe(dt) {
  const p = M.p[M.me], s = side(M.me), m = input(); if (M.state === 'point' || M.state === 'over') { p.vx = p.vz = 0; return; }
  if (M.state === 'serve' && M.server === M.me) { p.vx = p.vz = 0; return; }
  if (m.d > .15) { p.vx = m.x * s * 4.5; p.vz = -m.y * s * 4.5; p.x += p.vx * dt; p.z += p.vz * dt; }
  else if (cfg.assist && M.state === 'rally' && M.shot.by !== M.me && clock - M.shot.t0 > .26) { // phản xạ 0,26 s rồi mới hỗ trợ; // hỗ trợ: tự bước tới điểm đón
    const sh = M.shot, q = intercept(sh.path, M.me, p, 3.6, (clock - sh.t0) * sh.scale), out = Math.abs(sh.x) > 2.75 || Math.abs(sh.z) > 6.85;
    if (!out) moveTo(p, q.x, q.z + s * .3, 3.6, dt); else p.vx = p.vz = 0;
  } else if (cfg.assist && M.state === 'rally' && M.shot.by === M.me) moveTo(p, 0, s * 3.1, 3.2, dt); // đánh xong: tự lùi về giữa sân
  else p.vx = p.vz = 0;
  limit(p);
}
function controlAI(dt) {
  const p = M.p[1], L = LEVELS[cfg.level], s = -1;
  if (M.state === 'serve') { p.vx = p.vz = 0; if (M.server === 1 && clock - M.serveAt > 1.3) doServe(rnd() < .55); return; }
  if (M.state !== 'rally') { p.vx = p.vz = 0; return; }
  const pl = M.plan;
  if (M.shot.by === 1) moveTo(p, 0, s * 3.2, L.speed * .8, dt);
  else if (pl && clock >= pl.at) {
    moveTo(p, pl.x, pl.z, L.speed, dt); const q = shuttlePos();
    if (!pl.swung && clock >= pl.hit - .2) { pl.swung = true; startSwing(p, null, at(M.shot.path, (pl.hit - M.shot.t0))); }
    if (!pl.done && clock >= pl.hit - .02) {
      if (pl.miss) pl.done = true; else if (inReach(p, q, .1)) { pl.done = true; const c = M.brain.choose(q.y, p.z); hitBy(1, q, c.kind, c.aim, c.depth, c.quality); }
    }
  } else p.vx = p.vz = 0;
  limit(p);
}
let netT = 0, pingT = 0;
function controlRemote(dt) {
  const o = M.p[1 - M.me], r = net.remote;
  if (r && (M.state === 'rally' || M.state === 'serve' && M.server === M.me)) { moveTo(o, r.x, r.z, 7, dt); if (r.s && (!o.sw || o.sw.hit === null && o.sw.type !== r.s) && M.state === 'rally' && M.shot.by === M.me) o.sw = { t: o.sw ? o.sw.t : 0, type: r.s, hit: null }; } else o.vx = o.vz = 0;
  netT += dt; if (netT > .1) { netT = 0; const p = M.p[M.me], msg = { x: +p.x.toFixed(2), z: +p.z.toFixed(2), s: p.sw && p.sw.hit === null && p.sw.type !== 'serve' ? p.sw.type : '' }, k = msg.x + ',' + msg.z + msg.s; if (k !== net.lastPos) { net.lastPos = k; net.pos(msg); } }
  pingT += dt; if (pingT > 3) { pingT = 0; net.send({ t: 'ping', mid: net.mid, c: performance.now() }); }
  if (net.lostAt && performance.now() - net.lostAt > 20000 && M.state !== 'over') { M.state = 'over'; M.winner = M.me; M.walkover = 'Đối thủ mất kết nối'; endScreen(); }
}

/* ---------- vòng lặp ---------- */
let cheerT = 0;
function update(dt) {
  clock += dt; if (!M) return;
  controlMe(dt); if (M.mode === 'ai') controlAI(dt); else controlRemote(dt);
  if (M.state === 'serve') {
    if (M.server === M.me && clock - M.serveAt > 12) doServe(false);
  } else if (M.state === 'rally') {
    const t = (clock - M.shot.t0) * M.shot.scale, q = at(M.shot.path, t), rq = M.swingReq, p = M.p[M.me];
    if (rq) {
      if (M.shot.by !== M.me && inReach(p, q)) { const dh = Math.hypot(q.x - p.x, q.z - p.z), m = input(); const quality = Math.max(.25, 1 - Math.max(0, dh - .75) * .55 - (clock - rq.at > .24 ? .2 : 0)); M.swingReq = null; hitBy(M.me, q, rq.kind, m.x, m.y * .7, quality); }
      else if (clock - rq.at > .36) M.swingReq = null;
    }
    if (M.state === 'rally' && (clock - M.shot.t0) * M.shot.scale >= M.shot.dur) land();
  } else if (M.state === 'point' && clock - M.clockPoint > 2.1) nextRally();
  M.p.forEach(p => animate(p, dt));
}
function draw(dt) {
  const cam = V.cam, W = innerWidth, H = innerHeight, port = W < H;
  if (M) {
    const s = side(M.me), p = M.p[M.me], fx = p.x * .28;
    const fov = port ? Math.min(78, 2 * Math.atan(Math.tan(.29) / (W / H)) * 180 / Math.PI) : Math.max(40, Math.min(58, 2 * Math.atan(Math.tan(.6) / (W / H)) * 180 / Math.PI));
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.position.set(fx, port ? 7.6 : 6.3, s * (port ? 14.4 : 13.1)); cam.lookAt(fx * .7, 0, s * (port ? .2 : 1.1));
    let q, v = null, hot = false;
    if (M.state === 'serve') { const sv = M.p[M.server], f = sv.i === 0 ? -1 : 1; q = { x: sv.x + f * .12, y: 1.05, z: sv.z + f * .45 }; v = { x: 0, y: -1, z: 0 }; }
    else { const sh = M.shot, t = Math.min(sh.dur, (clock - sh.t0) * sh.scale); q = at(sh.path, t); const q2 = at(sh.path, Math.min(sh.dur, t + .03)); if (t < sh.dur) v = { x: q2.x - q.x, y: q2.y - q.y, z: q2.z - q.z }; hot = sh.type === 'smash'; }
    V.shuttleAt(q, v, hot);
  } else { const a = clock * .08; cam.fov = 46; cam.updateProjectionMatrix(); cam.position.set(Math.sin(a) * 11, 5.2, Math.cos(a) * 12); cam.lookAt(0, .8, 0); }
  cheerT += dt; if (cheer > 0 && cheerT > .033) { cheerT = 0; cheer = Math.max(0, cheer - .025); V.cheer(clock, cheer); }
  V.render(dt);
}
let last = 0;
function loop(ts) { requestAnimationFrame(loop); const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts; if (manual || !V) return; update(dt); draw(dt); }

/* ---------- kết thúc ---------- */
function endScreen() {
  const win = M.winner === M.me; $('#endT').textContent = win ? 'CHIẾN THẮNG' : 'THUA CUỘC'; $('#end').classList.toggle('lose', !win);
  $('#endS').textContent = `${M.score[M.me]} – ${M.score[1 - M.me]}`; $('#endI').textContent = M.walkover || `${M.names[M.me]} gặp ${M.names[1 - M.me]}`;
  const L = M.p[M.me].look; $('#endImg').src = `assets/full${L}.webp`; $('#st0').textContent = M.longest + ' chạm'; $('#st1').textContent = M.top ? M.top + ' km/h' : '–'; $('#st2').textContent = M.smashes; if (win) confetti();
  $('#again').hidden = !!M.walkover; $('#again').disabled = false; $('#again span').textContent = 'Đấu lại'; screen('end');
}
function confetti() { const C = ['#ffc928', '#f3f7ee', '#0f8a60', LOOKS[M.p[M.me].look].c.shirt]; for (let i = 0; i < 46; i++) { const e = document.createElement('i'); e.className = 'confetti'; e.style.cssText = `left:${Math.random() * 100}vw;background:${C[i % 4]};--dx:${(Math.random() - .5) * 180}px;animation-duration:${2.2 + Math.random() * 2}s;animation-delay:${Math.random() * .7}s`; e.addEventListener('animationend', () => e.remove()); $('#end').append(e); } }
function quit(msg) {
  if (net) { net.leave(); net = null; } dropPlayers(); M = null; V && (V.mark.visible = false, V.shuttleAt({ x: 0, y: 1, z: 1 }, null)); $('#banner').className = ''; skipIntro(); screen('menu'); if (msg) toast(msg);
}

/* ---------- đấu máy ---------- */
function startAI() { if (net) { net.leave(); net = null; } const other = (cfg.look + 1) % 4; newMatch('ai', 0, [cfg.name || 'Bạn', 'Máy ' + LEVELS[cfg.level].n], [cfg.look, other], cfg.to); }

/* ---------- online ---------- */
const needName = () => { cfg.name = cleanName($('#name').value); if (!cfg.name) { toast('Nhập tên của bạn trước đã'); $('#name').focus(); return false; } store.set('name', cfg.name); return true; };
function openLobby() {
  screen('lobby'); $('#rooms').textContent = 'Đang tải danh sách sân…';
  Net.rooms(list => {
    const box = $('#rooms'); box.textContent = '';
    if (!list.length) { box.textContent = 'Chưa có sân nào đang chờ. Hãy tạo sân và gửi mã cho bạn bè.'; return; }
    for (const r of list) { const d = document.createElement('button'); d.className = 'room'; const b = document.createElement('b'); b.textContent = r.host; const i = document.createElement('i'); i.textContent = '#' + r.code; const g = document.createElement('span'); g.textContent = 'Vào đấu'; d.append(b, i, g); d.onclick = () => join(r.code); box.append(d); }
    openLobby.list = list;
  }).then(off => { if ($('#lobby').classList.contains('on')) stopRooms = off; else off(); }).catch(e => { $('#rooms').textContent = e.message; });
}
const closeRooms = () => { if (stopRooms) stopRooms(); stopRooms = null; };
let busy = false;
async function guard(f) { if (busy) return; busy = true; try { await f(); } catch (e) { toast(e.message || 'Lỗi mạng'); } busy = false; }
const create = () => guard(async () => { if (!needName()) return; const s = await Net.createRoom(cfg.name, cfg.to); closeRooms(); attach(s); });
const join = code => guard(async () => { if (!needName()) return; if (!/^\d{4}$/.test(code)) throw new Error('Mã sân gồm 4 chữ số'); const s = await Net.joinRoom(code, cfg.name); closeRooms(); attach(s); });
const quick = () => guard(async () => {
  if (!needName()) return; toast('Đang tìm đối thủ…');
  const list = await new Promise((ok, no) => { let off = null, got = null; Net.rooms(l => { got = l; if (off) { off(); ok(l); } }).then(o => { off = o; if (got) { o(); ok(got); } }, no); setTimeout(() => ok([]), 6000); });
  for (const r of list) { try { const s = await Net.joinRoom(r.code, cfg.name); closeRooms(); return attach(s); } catch (e) {} }
  const s = await Net.createRoom(cfg.name, cfg.to); closeRooms(); attach(s);
});
function attach(s) {
  net = s; net.rtt = .12; net.remote = null; net.mid = 0; net.opLook = null; net.lostAt = 0; net.wantAgain = [false, false];
  history.replaceState(null, '', '#' + s.code); $('#code').textContent = s.code; $('#waitMe').src = `assets/look${cfg.look}.webp`; $('#waitN').textContent = cfg.name; $('#waitT').textContent = s.isHost ? 'Đang chờ đối thủ…' : 'Đã vào sân, chờ bắt đầu…'; screen('wait');
  let started = 0, seenOpp = null;
  const hello = () => net.send({ t: 'look', look: cfg.look });
  const tryStart = () => { if (net !== s || !s.isHost || started || !s.opp || !s.opp.online || net.opLook === null) return; started = 1; s.startNow(); };
  s.startNow = () => { net.mid = 1 + Math.floor(Math.random() * 1e9); net.wantAgain = [false, false]; net.send({ t: 'start', mid: net.mid, look: cfg.look, to: s.to, to_uid: s.oppId() }); begin(net.opLook); };
  const begin = look => { net.remote = null; net.lastPos = ''; const names = s.isHost ? [cfg.name, s.opp ? s.opp.name : 'Đối thủ'] : [s.opp ? s.opp.name : 'Đối thủ', cfg.name]; const looks = s.isHost ? [cfg.look, look] : [look, cfg.look]; if (looks[0] === looks[1]) looks[1] = (looks[1] + 1) % 4; newMatch('net', s.me, names, looks, s.to); };
  s.onOpp = (opp, gone) => {
    if (net !== s) return;
    if (gone || (!opp && seenOpp)) { if (!s.isHost || gone) return quit('Sân đã đóng.'); seenOpp = null; started = 0; net.opLook = null; if (M) { if (M.state !== 'over') { M.state = 'over'; M.winner = M.me; M.walkover = 'Đối thủ đã rời sân'; endScreen(); } else { M.walkover = 'Đối thủ đã rời sân'; endScreen(); } } return; }
    if (!opp) return;
    if (!seenOpp) { seenOpp = opp; hello(); }
    if (!opp.online) { if (!net.lostAt) { net.lostAt = performance.now(); if (M) toast('Đối thủ mất kết nối, chờ 20 giây…'); } } else net.lostAt = 0;
    tryStart();
  };
  s.onPos = v => { const x = +v.x, z = +v.z; if (isFinite(x) && isFinite(z)) net.remote = { x: Math.max(-3.4, Math.min(3.4, x)), z: Math.max(-7.3, Math.min(7.3, z)), s: ['over', 'fore', 'back'].includes(v.s) ? v.s : '' }; };
  s.onEvent = e => {
    if (net !== s) return;
    if (e.t === 'look') { net.opLook = (e.look | 0) & 3; if (s.isHost && seenOpp) tryStart(); return; }
    if (e.t === 'start') { if (s.isHost || e.mid === net.mid || !(e.mid > 0) || e.to_uid !== s.uid || e.n <= (net.startN || 0)) return; net.startN = e.n; net.mid = e.mid; s.to = e.to === 21 ? 21 : 11; begin((e.look | 0) & 3); return; }
    if (e.t === 'ping') { net.send({ t: 'pong', mid: net.mid, c: e.c }); return; }
    if (!M || e.mid !== net.mid) return;
    if (e.t === 'pong') { const r = (performance.now() - e.c) / 1000; if (r > 0 && r < 3) net.rtt = net.rtt * .6 + r * .4; return; }
    if (e.t === 'again') { net.wantAgain[1 - s.me] = true; if (M.state === 'over') { toast('Đối thủ muốn đấu lại'); if (s.isHost && net.wantAgain[0]) s.startNow(); } return; }
    if (e.r !== M.score[0] + M.score[1] || M.state === 'over') return;
    const opp = 1 - M.me;
    if (e.t === 'hit') {
      const p = e.p || {}, v = ['x', 'y', 'z', 'vx', 'vy', 'vz'].map(k => +p[k]); if (v.some(n => !isFinite(n)) || Math.abs(v[0]) > 6 || v[1] < 0 || v[1] > 4 || Math.abs(v[2]) > 9 || Math.hypot(v[3], v[4], v[5]) > 140 || !SHOTS[e.type]) return;
      if (M.state === 'point') { if (e.type !== 'serve') return; nextRally(); } /* đối thủ hết giờ chờ sớm hơn mình */ if (e.type === 'serve' && M.server !== opp) return;
      const o = M.p[opp], p0 = { x: v[0], y: v[1], z: v[2], vx: v[3], vy: v[4], vz: v[5] }; if (isFinite(+e.x) && isFinite(+e.z)) { o.x = +e.x; o.z = +e.z; limit(o); net.remote = { x: o.x, z: o.z, s: '' }; }
      M.swingReq = null; contactSwing(o, e.type === 'serve' ? 'serve' : swingType(o, p0), p0.y); if (e.type === 'serve') o.sw.type = 'serve'; audio.hit(e.type); launch(p0, opp, { serve: e.type === 'serve', sv: e.sv | 0, type: e.type }); shotName(e.type, opp, p0); V.burst(p0, e.type === 'smash' ? 1 : .45);
    } else if (e.t === 'point') { const sc = e.sc; if (!Array.isArray(sc) || sc.length !== 2 || (e.w !== 0 && e.w !== 1) || sc[0] + sc[1] !== e.r + 1) return; point(e.w, String(e.why || '').slice(0, 30), [sc[0] | 0, sc[1] | 0]); }
  };
  s.watch();
}

/* ---------- điều khiển + giao diện ---------- */
const KEY = { KeyJ: 'clear', KeyK: 'smash', KeyL: 'drop', Space: 'clear' };
addEventListener('keydown', e => { if (/INPUT|SELECT/.test(e.target.tagName)) return; keys[e.code] = true; if (M && !$('.screen.on')) { if (KEY[e.code]) { e.preventDefault(); if (!e.repeat) press(KEY[e.code]); } if (e.code.startsWith('Arrow')) e.preventDefault(); } if (e.code === 'Escape' && M) $('#pause').classList.contains('on') ? screen('') : M.state !== 'over' && screen('pause'); });
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; joy.x = joy.y = 0; });
$$('[data-shot]').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); press(b.dataset.shot); }));
{ const pad = $('#joy'), knob = pad.firstElementChild; let id = null;
  const mv = e => { const r = pad.getBoundingClientRect(), dx = (e.clientX - r.left - r.width / 2) / (r.width * .36), dy = (e.clientY - r.top - r.height / 2) / (r.height * .36), d = Math.max(1, Math.hypot(dx, dy)); joy.x = dx / d; joy.y = -dy / d; knob.style.transform = `translate(${joy.x * r.width * .26}px,${-joy.y * r.height * .26}px)`; };
  const end = e => { if (e.pointerId !== id) return; id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
  pad.addEventListener('pointerdown', e => { id = e.pointerId; try { pad.setPointerCapture(id); } catch (x) {} mv(e); }); pad.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); }); pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end); pad.addEventListener('lostpointercapture', end); }
function paint() {
  $$('#looks button').forEach((b, i) => b.classList.toggle('on', i === cfg.look)); $$('#levels button').forEach((b, i) => b.classList.toggle('on', i === cfg.level)); $$('#tos button').forEach(b => b.classList.toggle('on', +b.dataset.to === cfg.to));
  const L = LOOKS[cfg.look]; if (paint.l !== cfg.look) { paint.l = cfg.look; document.documentElement.style.setProperty('--lc', L.c.shirt); $('#ghost').textContent = L.n; $('#heroImg').src = `assets/full${cfg.look}.webp`; const m = $('#menu'); m.classList.remove('swap'); void m.offsetWidth; m.classList.add('swap'); }
  $('#assist').checked = !!cfg.assist; $('#sound').checked = !!cfg.sound; $('#quality').value = cfg.q;
}
LOOKS.forEach((L, i) => { const b = document.createElement('button'); b.innerHTML = `<img src="assets/look${i}.webp" alt=""><span></span>`; b.lastChild.textContent = L.n; b.style.setProperty('--k', L.c.shirt); b.onclick = () => { cfg.look = i; store.set('look', i); paint(); }; $('#looks').append(b); });
$$('#levels button').forEach((b, i) => { b.onclick = () => { cfg.level = i; store.set('level', i); paint(); }; }); $$('#tos button').forEach(b => { b.onclick = () => { cfg.to = +b.dataset.to; store.set('to', cfg.to); paint(); }; });
$('#assist').onchange = e => { cfg.assist = e.target.checked; store.set('assist', cfg.assist); }; $('#sound').onchange = e => { cfg.sound = e.target.checked; store.set('sound', cfg.sound); audio.toggle(cfg.sound); }; $('#quality').onchange = e => { store.set('q', e.target.value); location.reload(); };
$('#name').value = cfg.name; $('#name').oninput = e => { cfg.name = cleanName(e.target.value); store.set('name', cfg.name); };
$('#playAI').onclick = () => { if (V) startAI(); }; $('#online').onclick = () => { if (V) openLobby(); }; $('#quick').onclick = quick; $('#create').onclick = create; $('#joinBtn').onclick = () => join($('#joinCode').value.trim()); $('#joinCode').onkeydown = e => { if (e.key === 'Enter') join(e.target.value.trim()); };
$('#lobbyBack').onclick = () => { closeRooms(); screen('menu'); }; $('#waitBack').onclick = () => quit(); $('#copy').onclick = () => { const u = location.href.split('#')[0].split('?')[0] + '#' + net.code; navigator.clipboard && navigator.clipboard.writeText(u).then(() => toast('Đã sao chép link mời'), () => toast(u)); };
$('#menuBtn').onclick = () => { if (M && M.state !== 'over') screen('pause'); }; $('#resume').onclick = () => screen(''); $('#leave').onclick = $('#toMenu').onclick = () => quit();
$('#again').onclick = () => { if (!M) return; if (M.mode === 'ai') return startAI(); net.wantAgain[net.me] = true; net.send({ t: 'again', mid: net.mid }); $('#again').disabled = true; $('#again span').textContent = 'Chờ đối thủ…'; if (net.isHost && net.wantAgain[1]) net.startNow(); };
$('#full').onclick = () => { const d = document.documentElement; document.fullscreenElement ? document.exitFullscreen() : d.requestFullscreen && d.requestFullscreen().then(() => screen_lock()).catch(() => toast('Trình duyệt không cho toàn màn hình')); };
const screen_lock = () => { try { window.screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} };
addEventListener('pagehide', () => { if (net) net.leave(); });
document.body.classList.toggle('touch', touch); paint();
createScene($('#view'), { q: cfg.q }, v => { $('#bar').style.width = (v * 100) + '%'; }).then(v => {
  V = v; const rs = () => V.resize(innerWidth, innerHeight); addEventListener('resize', rs); rs(); requestAnimationFrame(loop); $('#loading').remove(); document.body.classList.add('ready');
  const h = location.hash.slice(1); if (/^\d{4}$/.test(h)) { $('#joinCode').value = h; openLobby(); toast('Nhập tên rồi bấm “Vào sân” để đấu'); }
}).catch(e => { console.error(e); $('#loading').textContent = 'Máy không mở được đồ hoạ 3D (WebGL). ' + (e.message || ''); });

// tay cầm kiểm thử
window.CL = { get M() { return M; }, get V() { return V; }, get net() { return net; }, cfg, set manual(v) { manual = v; }, press, joy, keys, startAI,
  advance(sec, step) { manual = true; const dt = step || 1 / 60; for (let t = 0; t < sec - 1e-9; t += dt) update(dt); }, frame() { draw(1 / 60); }, seed(n) { let s = n; rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; }, shuttle: () => M && M.shot && shuttlePos() };
