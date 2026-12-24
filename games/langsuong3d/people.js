// Dân làng: khung xương hông–thân–đầu–tay–chân, 8 kiểu tóc/áo khớp 8 chân dung, tư thế nội suy mượt (đứng, ngồi, ngủ, nói, chỉ tay, ngã, mừng, buồn), đi bộ, hồn ma, dạng sói.
import { THREE, paint, merge, at, box, cyl, ball } from './kit.js';
const SK = '#f0c9a4', HAIR = ['#2c1f33', '#15161c', '#17181d', '#33231f', '#191a20', '#4b2f22', '#16161b', '#2a222c'];
const LOOK = [ // f: nữ; áo, quần, tóc
  { f: 1, top: '#7b4a63', low: '#2a2430', long: 1 }, { top: '#2f4f86', low: '#1f2633' }, { top: '#35614c', low: '#2b2a27', gl: 1 }, { f: 1, top: '#a5526a', low: '#312733', long: .75 },
  { top: '#4a5563', low: '#23262c', band: '#8c2f2f' }, { f: 1, top: '#c08a45', low: '#3a2c22', long: .9 }, { top: '#6b3f2e', low: '#241f1c', hat: 1 }, { f: 1, top: '#5c4f8f', low: '#28243a', long: .45 }];
const cap = (r, l, c) => paint(new THREE.CapsuleGeometry(r, l, 4, 10), c);
const cache = {};
function parts(k, alt) {
  const key = k + (alt ? 'b' : ''); if (cache[key]) return cache[key];
  const o = LOOK[k], hc = HAIR[k], top = alt ? new THREE.Color(o.top).offsetHSL(.12, -.05, -.04).getStyle() : o.top, dk = new THREE.Color(top).multiplyScalar(.7).getStyle(), G = {};
  const lathe = (pts, c, s) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 18); g.scale(1, 1, s || .68); return paint(g, c); };
  G.torso = merge([lathe([[.001, -.06], [.19, -.06], [.185, .05], [.15, .2], [.18, .36], [.17, .44], [.075, .5], [.001, .5]], top), at(cap(.052, .06, SK), 0, .53, 0),
    at(paint(box(.022, .44, .012), dk), 0, .2, .118, -.04), ...[.08, .2, .32].map(y => at(paint(ball(.013, 6, 5), '#e9d9a8'), .022, y, .125)),
    lathe(o.f ? [[.19, -.05], [.24, -.34], [.235, -.36]] : [[.19, -.05], [.215, -.17], [.21, -.19]], top, .72), at(paint(new THREE.TorusGeometry(.082, .018, 6, 16), dk), 0, .49, .005, Math.PI / 2)]);
  const h = [at(paint(ball(.2, 20, 16).scale(.94, 1.04, .95), SK), 0, .19, 0), at(paint(ball(.03, 8, 6), SK), .186, .18, 0), at(paint(ball(.03, 8, 6), SK), -.186, .18, 0), at(paint(ball(.016, 8, 6), '#e2ae88'), 0, .16, .19)];
  for (const s of [-1, 1]) { h.push(at(paint(ball(.036, 12, 10).scale(1, 1.25, .4), '#fffaf4'), s * .075, .195, .17, 0, s * .32), at(paint(ball(.026, 10, 8).scale(1, 1.25, .4), k % 2 ? '#3a2616' : '#4d2d4c'), s * .073, .193, .18, 0, s * .32), at(paint(ball(.007, 6, 5), '#ffffff'), s * .073 + .008, .206, .191), at(paint(box(.062, .011, .012), hc), s * .076, .25, .176, 0, s * .34, s * -.1), at(paint(ball(.026, 8, 6).scale(1, .55, .3), '#eaa28c'), s * .112, .138, .148, 0, s * .6)); }
  h.push(at(paint(new THREE.TorusGeometry(.024, .006, 5, 10, Math.PI), '#9c4a40'), 0, .118, .178, 0, 0, Math.PI));
  h.push(at(paint(new THREE.SphereGeometry(.217, 20, 12, 0, 6.29, 0, 1.75), hc), 0, .205, -.02, -.32)); // chỏm tóc
  for (let i = -3; i <= 3; i++) h.push(at(paint(ball(.05, 8, 6).scale(.8, 1.35, .5), hc), i * .05, .325 - Math.abs(i) * .014, .155 - Math.abs(i) * .016, .35, i * .16, i * .22)); // tóc mái
  if (o.long) { const L = .2 + o.long * .42; h.push(at(paint(new THREE.CapsuleGeometry(.15, L, 5, 14).scale(1.12, 1, .5), hc), 0, .16 - L / 2, -.115), ...[-1, 1].map(s => at(paint(new THREE.CapsuleGeometry(.036, L * .55, 4, 8), hc), s * .175, .12 - L * .18, .05))); }
  else h.push(at(paint(ball(.17, 12, 10).scale(1.08, .9, .7), hc), 0, .13, -.085));
  if (o.gl) for (const s of [-1, 1]) h.push(at(paint(new THREE.TorusGeometry(.05, .007, 6, 18), '#22252d'), s * .077, .192, .196, 0, s * .22)); if (o.gl) h.push(at(paint(box(.05, .008, .008), '#22252d'), 0, .2, .205));
  if (o.band || (alt && !o.hat)) h.push(at(paint(new THREE.TorusGeometry(.2, .03, 8, 22), alt ? '#3d3560' : o.band), 0, .3, -.012, Math.PI / 2 - .2));
  if (o.hat) h.push(at(paint(new THREE.ConeGeometry(.4, .23, 26, 1, true), '#cdb57c'), 0, .43, 0), at(paint(new THREE.TorusGeometry(.397, .009, 5, 26), '#8c7340'), 0, .315, 0, Math.PI / 2));
  G.head = merge(h);
  G.lid = merge([-1, 1].map(s => at(paint(ball(.039, 10, 8).scale(1, 1.25, .5), '#e6ba94'), s * .075, .195, .173, 0, s * .32)));
  G.uarm = merge([at(cap(.055, .2, top), 0, -.13, 0)]); G.larm = merge([at(cap(.05, .13, top), 0, -.09, 0), at(paint(cyl(.066, .058, .05, 10), dk), 0, -.17, 0), at(paint(ball(.047, 10, 8).scale(.85, 1.2, .7), SK), 0, -.245, 0)]);
  G.uleg = merge([at(cap(.078, .24, o.low), 0, -.18, 0)]); G.lleg = merge([at(cap(.066, .22, o.low), 0, -.16, 0), at(paint(box(.1, .05, .2), '#5b3b24'), 0, -.365, .035), at(paint(ball(.052, 8, 6).scale(.9, .6, 1.4), SK), 0, -.335, .045)]);
  // đầu sói (chỉ người biết mới thấy)
  const fur = '#4a3f45', w = [at(paint(ball(.22, 14, 12).scale(1, 1, 1.02), fur), 0, .2, -.01), at(paint(new THREE.ConeGeometry(.1, .24, 10).rotateX(Math.PI / 2), '#6b5c60'), 0, .13, .24), at(paint(ball(.03, 8, 6), '#120d10'), 0, .15, .35)];
  for (const s of [-1, 1]) { w.push(at(paint(new THREE.ConeGeometry(.075, .2, 6), fur), s * .12, .42, -.02, 0, 0, -s * .25), at(paint(new THREE.ConeGeometry(.012, .045, 5).rotateX(Math.PI), '#fff7e6'), s * .035, .075, .28)); for (let i = 0; i < 4; i++) w.push(at(paint(new THREE.ConeGeometry(.05, .16, 5), '#39313a'), s * (.16 + i * .015), .12 - i * .05, -.04 + i * .03, 0, 0, -s * 2.2)); }
  G.wolf = merge(w); G.weye = merge([-1, 1].map(s => at(paint(ball(.027, 8, 6).scale(1.2, .7, .5), '#ffffff'), s * .085, .235, .19, 0, s * .3)));
  return cache[key] = G;
}
const mBody = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78 }), mEye = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, .35, .1) });
const mGhost = new THREE.MeshBasicMaterial({ color: '#9fd0ff', transparent: true, opacity: .11, depthWrite: false, blending: THREE.AdditiveBlending });
const J = ['hy', 'tx', 'ty', 'tz', 'hx', 'hyw', 'hz', 'aLx', 'aLz', 'eL', 'aRx', 'aRz', 'eR', 'lLx', 'lLy', 'kL', 'lRx', 'lRy', 'kR', 'fall'];
const P0 = { hy: .8, aLz: .12, aRz: .12, eL: -.18, eR: -.18 }, SIT = { hy: .16, lLx: -1.42, lRx: -1.42, lLy: .85, lRy: -.85, kL: 2.25, kR: 2.25, aLx: -.55, aRx: -.55, eL: -.75, eR: -.75, aLz: .22, aRz: .22, tx: .06 };
export const POSE = {
  stand: P0, sit: SIT, sleep: Object.assign({}, SIT, { tx: .34, hx: .62, hz: .12, aLx: -.75, aRx: -.75 }),
  think: Object.assign({}, P0, { aRx: -1.05, eR: -1.9, aRz: -.12, aLx: -.45, eL: -1.5, aLz: -.1, hx: .1, hz: .08 }), point: Object.assign({}, P0, { aRx: -1.5, eR: -.05, aRz: .02, aLz: .2, tx: .08 }),
  talk: Object.assign({}, P0, { aRx: -.7, eR: -1.2, aLx: -.55, eL: -1.1 }), cheer: Object.assign({}, P0, { aLx: -2.75, aRx: -2.75, eL: -.3, eR: -.3, aLz: .3, aRz: .3, hx: -.2 }),
  sad: Object.assign({}, P0, { hx: .5, tx: .18, aLx: -.1, aRx: -.1 }), pray: Object.assign({}, SIT, { aLx: -1, aRx: -1, eL: -1.5, eR: -1.5, aLz: -.25, aRz: -.25, hx: .22 }),
  dead: { hy: .13, fall: 1, aLz: .9, aRz: .7, lLx: -.15, lRx: .1, kL: .3, hz: .4 }, ghost: { hy: .95, aLx: -1.25, aRx: -1.25, eL: -.5, eR: -.5, hx: .15 }, prowl: Object.assign({}, P0, { hy: .7, tx: .5, hx: -.35, aLx: -1.1, aRx: -1.1, eL: -.6, eR: -.6, lLx: -.5, lRx: -.4, kL: .8, kR: .75, aLz: .25, aRz: .25 }) };
export class Person {
  constructor(face, shadow) {
    this.alt = face > 7; const G = parts(face % 8, this.alt), g = this.g = new THREE.Group(), mk = (geo, par, x, y, z) => { const j = new THREE.Group(); j.position.set(x, y, z); j.rotation.order = 'YXZ'; par.add(j); if (geo) { const m = new THREE.Mesh(geo, mBody); m.castShadow = shadow; j.add(m); j.m = m; } return j; };
    this.in = new THREE.Group(); g.add(this.in); const h = this.hips = mk(null, this.in, 0, .8, 0), t = this.tor = mk(G.torso, h, 0, 0, 0); this.head = mk(G.head, t, 0, .56, 0);
    this.lid = new THREE.Mesh(G.lid, mBody); this.head.add(this.lid); this.lid.visible = false; this.wolf = new THREE.Group(); this.wolf.add(new THREE.Mesh(G.wolf, mBody), new THREE.Mesh(G.weye, mEye)); this.wolf.visible = false; this.head.add(this.wolf);
    const arm = s => { const a = mk(G.uarm, t, s * .195, .42, 0), e = mk(G.larm, a, 0, -.27, 0); return [a, e]; }, leg = s => { const a = mk(G.uleg, h, s * .09, -.02, 0), e = mk(G.lleg, a, 0, -.38, 0); return [a, e]; };
    [this.aL, this.eL] = arm(1); [this.aR, this.eR] = arm(-1); [this.lL, this.kL] = leg(1); [this.lR, this.kR] = leg(-1);
    this.v = {}; J.forEach(k => { this.v[k] = P0[k] || 0; }); this.pose = 'stand'; this.ph = Math.random() * 9; this.bl = Math.random() * 4; this.sp = 0; this.look = 0; this.path = null; this.yaw = 0;
    const hit = this.hit = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, 1.7, 8).translate(0, .85, 0), new THREE.MeshBasicMaterial({ visible: false })); g.add(hit);
  }
  setGhost() { if (this.gh) return; this.gh = 1; this.g.traverse(o => { if (o.isMesh && o !== this.hit) { o.material = mGhost; o.castShadow = false; } }); this.kL.visible = this.kR.visible = false; }
  setWolf(on) { this.wolf.visible = !!on && !this.gh; this.head.m.visible = !this.wolf.visible; }
  walk(pts, then) { this.path = pts.map(p => p.clone()); this.then = then; }
  update(dt, t) {
    const g = this.g, v = this.v; let sp = 0;
    if (this.path && this.path.length) { const p = this.path[0], dx = p.x - g.position.x, dz = p.z - g.position.z, d = Math.hypot(dx, dz), s = Math.min(d, 1.55 * dt); if (d < .06) { this.path.shift(); if (!this.path.length) { this.path = null; const f = this.then; this.then = null; if (f) f(); } } else { g.position.x += dx / d * s; g.position.z += dz / d * s; this.yaw = Math.atan2(dx, dz); sp = 1; } }
    this.sp += (sp - this.sp) * Math.min(1, dt * 8); let dy = this.yaw - g.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); g.rotation.y += dy * Math.min(1, dt * 6);
    const pose = this.path ? POSE.stand : POSE[this.pose] || P0, k = 1 - Math.exp(-dt * (this.pose === 'dead' ? 3.2 : 5.5)); J.forEach(j => { v[j] += ((pose[j] || 0) - v[j]) * k; });
    const a = t + this.ph, w = this.sp, st = Math.sin(a * 8.2) * w, sl = this.pose === 'sleep', br = Math.sin(a * (sl ? 1.1 : 1.9)) * (this.pose === 'dead' ? 0 : 1), tk = this.pose === 'talk' ? 1 : 0, ch = this.pose === 'cheer' ? 1 : 0;
    this.in.rotation.x = -v.fall * 1.5; this.in.position.set(0, (this.gh ? .25 + Math.sin(a * 1.4) * .08 : 0) + Math.abs(Math.sin(a * 5)) * .12 * ch, v.fall * .5);
    this.hips.position.y = v.hy + Math.abs(Math.cos(a * 8.2)) * .03 * w; this.tor.rotation.set(v.tx + br * .018 + .05 * w, v.ty + st * .08, v.tz + Math.sin(a * .7) * .015); this.tor.scale.set(1, 1, 1 + br * .018);
    const idle = sl || this.pose === 'dead' ? 0 : 1; this.head.rotation.set(v.hx + br * (sl ? .035 : .01) + tk * Math.sin(a * 7) * .06, v.hyw + this.look * idle + Math.sin(a * .43) * .18 * idle * (1 - w), v.hz + tk * Math.sin(a * 2.3) * .06);
    this.aL.rotation.set(v.aLx - st * .55 + tk * Math.sin(a * 3.1) * .28, 0, v.aLz + ch * Math.sin(a * 9) * .15); this.aR.rotation.set(v.aRx + st * .55 + tk * Math.sin(a * 3.7 + 1) * .34, 0, -v.aRz - ch * Math.sin(a * 9) * .15);
    this.eL.rotation.x = v.eL - w * .3 + tk * Math.sin(a * 4.3) * .3; this.eR.rotation.x = v.eR - w * .3 + tk * Math.sin(a * 5.1) * .35;
    this.lL.rotation.set(v.lLx + st * .62, v.lLy, 0); this.lR.rotation.set(v.lRx - st * .62, v.lRy, 0); this.kL.rotation.x = v.kL + Math.max(0, Math.cos(a * 8.2)) * .8 * w; this.kR.rotation.x = v.kR + Math.max(0, -Math.cos(a * 8.2)) * .8 * w;
    this.bl -= dt; if (this.bl < -.12) this.bl = 2 + Math.random() * 4; this.lid.visible = !this.wolf.visible && !this.gh && (sl || this.pose === 'dead' || this.pose === 'pray' || this.bl < 0);
  }
}
// sói đen trên vách đá: ngồi, ngẩng đầu tru
export function makeWolf() {
  const m = new THREE.MeshStandardMaterial({ color: '#0a0d14', roughness: 1 }), g = new THREE.Group(), add = (geo, x, y, z, rx, par) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.rotation.x = rx || 0; (par || g).add(me); return me; };
  add(new THREE.CapsuleGeometry(.3, .8, 5, 12), 0, .85, 0, .95); add(new THREE.CapsuleGeometry(.34, .2, 5, 12), 0, .5, -.4); for (const s of [-1, 1]) { add(new THREE.CapsuleGeometry(.09, .75, 4, 8), s * .16, .45, .45); add(new THREE.CapsuleGeometry(.12, .4, 4, 8), s * .28, .16, -.2, 1.5); } add(new THREE.CapsuleGeometry(.08, .8, 4, 8), .1, .2, -.95, 1.35);
  add(new THREE.CylinderGeometry(.2, .36, .6, 12), 0, 1.28, .3, .35); for (let i = 0; i < 5; i++) add(new THREE.ConeGeometry(.13, .42, 6), 0, 1.35 - i * .17, -.06 - i * .13, -2.3); add(ball(.17, 10, 8).scale(.8, .8, 2.3), .1, .2, -1.05, .15);
  const h = new THREE.Group(); h.position.set(0, 1.5, .4); g.add(h); add(ball(.23).scale(.95, .95, 1.15), 0, .12, .04, 0, h); add(new THREE.CylinderGeometry(.075, .16, .42, 10), 0, .1, .38, Math.PI / 2, h); add(new THREE.CylinderGeometry(.05, .1, .3, 8), 0, -.03, .32, 1.95, h); add(ball(.05, 8, 6), 0, .14, .6, 0, h); for (const s of [-1, 1]) add(new THREE.ConeGeometry(.095, .26, 6), s * .12, .36, -.06, -.25, h); g.userData.head = h; return g;
}
