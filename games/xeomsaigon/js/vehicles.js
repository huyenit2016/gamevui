// Ô tô (thân là mặt cong nối các mặt cắt, chi tiết vẽ trên atlas chiếu cạnh/nóc/đầu/đuôi) và xe số + người lái thật.
// Quy ước: đầu xe hướng +z, x = bên trái xe, mặt đất y = 0.
import { THREE, Bag, canvas, tex, curve, clamp, lerp, put, side, mergeGeometries, tint } from './kit.js';
import { toCreasedNormals, mergeVertices } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { loadPerson, POSES } from '../../nguoi/nguoi.js';
import { clone as skClone } from '../../../vendor/three/addons/utils/SkeletonUtils.js';
import { Rig, clonePose } from '../../caulong3d/js/rig.js';

/* ---------- Ô TÔ ---------- */
const KIND = {
  sedan: {
    top: [[-2.3, .62], [-2.27, .84], [-2.17, 1.0], [-1.95, 1.055], [-1.72, 1.08], [-1.3, 1.24], [-.8, 1.4], [-.25, 1.46], [.2, 1.44], [.55, 1.34], [1.18, 1.03], [1.35, .99], [1.8, .92], [2.05, .85], [2.2, .76], [2.28, .64], [2.31, .5]],
    belt: [[-2.3, .6], [-2.25, .8], [-2.1, .94], [-1.6, .97], [-.6, .945], [.6, .91], [1.2, .885], [1.8, .83], [2.05, .77], [2.22, .68], [2.31, .48]],
    win: [[-1.52, 1.0], [-1.3, 1.12], [-.85, 1.315], [-.3, 1.385], [.2, 1.365], [.55, 1.26], [1.06, .985], [1.02, .955], [-.6, .985]], glassF: [.45, 1.16], glassR: [-1.72, -.95], len: 4.6, H: 1.46, roofW: .56,
  },
  suv: {
    top: [[-2.25, .7], [-2.23, .95], [-2.16, 1.2], [-2.05, 1.42], [-1.8, 1.6], [-1.2, 1.67], [-.4, 1.69], [.15, 1.66], [.45, 1.56], [1.05, 1.16], [1.25, 1.11], [1.75, 1.05], [2.02, .98], [2.18, .88], [2.27, .72], [2.3, .55]],
    belt: [[-2.25, .68], [-2.2, .92], [-2.1, 1.02], [-1.5, 1.06], [0, 1.02], [1.05, 1.0], [1.75, .96], [2.05, .89], [2.2, .78], [2.3, .53]],
    win: [[-1.95, 1.12], [-1.86, 1.42], [-1.4, 1.52], [-.4, 1.555], [.1, 1.53], [.42, 1.42], [.93, 1.11], [.85, 1.06], [-.8, 1.09]], glassF: [.36, 1.04], glassR: [-2.14, -1.92], len: 4.55, H: 1.69, roofW: .62,
  },
};
const HW = curve([[-2.3, .6], [-2.24, .74], [-2.05, .84], [-1.6, .895], [-.8, .905], [.6, .905], [1.4, .895], [1.85, .855], [2.1, .77], [2.24, .65], [2.31, .5]]);
const BOT = curve([[-2.3, .36], [-2.2, .28], [-1.9, .22], [1.9, .19], [2.2, .23], [2.31, .32]]);
export const AX = [1.4, -1.32], WR = .325, S = 1024;
const YS = .78, PX = S / 4.8; // px mỗi mét; atlas: cạnh (y 0..341) · nóc (341..768) · đầu 0..427 + đuôi 512..939 (768..1024)
const uvSide = (z, y) => [(z + 2.4) * PX, (1.7 - y) * PX * .94], uvTop = (z, x) => [(z + 2.4) * PX, 554 + x * PX], uvEnd = (x, y, rear) => [(rear ? 768 : 256) + x * PX, 1020 - (y - .1) * PX * YS];
const bodyGeo = {};
function carGeo(kind) {
  if (bodyGeo[kind]) return bodyGeo[kind];
  const K = KIND[kind], top = curve(K.top), belt = curve(K.belt), zs = [], z0 = K.top[0][0], z1 = K.top.at(-1)[0], N = 96;
  for (let i = 0; i <= N; i++) { const t = i / N, e = t * 2 - 1; zs.push(lerp(z0, z1, .5 + .5 * Math.sign(e) * (1 - Math.pow(1 - Math.abs(e), 1.6)))); }
  const sec = (z, k) => { // nửa mặt cắt từ gầm lên giữa nóc; k co lại ở hai đầu mút
    const hw = HW(z), b = BOT(z), be = Math.max(belt(z), b + .05), tp = Math.max(top(z), be + .012), hc = tp - be, f = clamp(hc / .38, 0, 1), rw = lerp(hw - .13, K.roofW, f * f * (3 - 2 * f)), P = [];
    const mid = Math.min(.56, (b + be) / 2 + .03);
    const low = curve([[0, hw - .1], [.12, hw - .035], [.4, hw], [.62, hw - .004], [.8, hw - .022], [.93, hw - .03], [1, hw - .065]]);
    P.push([0, b], [hw * .6, b]); for (let i = 0; i <= 16; i++) { const t = i / 16; P.push([low(t), lerp(b, be, t)]); }
    const ex = P.at(-1)[0], ey = P.at(-1)[1]; // vai xe → mép nóc → giữa nóc
    const rx = Math.min(rw, ex - .03), ry = be + hc * lerp(.45, .9, f);
    for (let i = 1; i <= 8; i++) { const t = i / 8; P.push([lerp(ex - .035 * f, rx, t) - Math.sin(t * Math.PI) * -.025 * f, lerp(ey + .008, ry, t)]); }
    for (let i = 1; i <= 10; i++) { const t = i / 10, a = t * Math.PI / 2; P.push([rx * Math.cos(a), ry + (tp - ry) * Math.sin(a)]); }
    const cy = (b + tp) / 2; return P.map(p => [p[0] * k, cy + (p[1] - cy) * k]);
  };
  const rows = []; rows.push([zs[0], sec(zs[0], .001)]); rows.push([zs[0], sec(zs[0], .97)]); zs.forEach(z => rows.push([z, sec(z, 1)])); rows.push([zs[N], sec(zs[N], .97)]); rows.push([zs[N], sec(zs[N], .001)]);
  const n = rows[0][1].length, W = n * 2 - 1, pos = [], idx = [];
  for (const [z, p] of rows) for (let j = 0; j < W; j++) { const l = j < n, q = l ? p[j] : p[W - 1 - j]; pos.push(l ? q[0] : -q[0], q[1], z); }
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < W - 1; j++) { const a = i * W + j, b = a + W; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  g = g.toNonIndexed(); const P = g.attributes.position, uv = new Float32Array(P.count * 2), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let i = 0; i < P.count; i += 3) {
    A.fromBufferAttribute(P, i); B.fromBufferAttribute(P, i + 1); C.fromBufferAttribute(P, i + 2); const nn = B.clone().sub(A).cross(C.clone().sub(A)).normalize(), cz = (A.z + B.z + C.z) / 3;
    const m = Math.abs(cz) > (kind === 'suv' ? 1.75 : 1.95) && Math.abs(nn.z) > (kind === 'suv' && cz < 0 ? .42 : .56) ? (cz > 0 ? 2 : 3) : nn.y > (Math.abs(nn.z) < .3 && Math.abs(A.x) > .5 ? .8 : .52) ? 1 : 0;
    [A, B, C].forEach((v, k) => { const [u, w] = m === 0 ? uvSide(v.z, v.y) : m === 1 ? uvTop(v.z, v.x) : uvEnd(m === 2 ? v.x : -v.x, v.y, m === 3); uv[(i + k) * 2] = u / S; uv[(i + k) * 2 + 1] = 1 - w / S; });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return bodyGeo[kind] = g;
}
const poly = (c, pts, r = 0) => { c.beginPath(); if (!r) pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); else { const n = pts.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; c.moveTo(...m(pts[n - 1], pts[0])); for (let i = 0; i < n; i++) c.arcTo(...pts[i], ...m(pts[i], pts[(i + 1) % n]), r); } c.closePath(); };
const spline = (c, pts) => { const k = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), true, 'catmullrom', .25).getPoints(90); poly(c, k.map(p => [p.x, p.y])); };
function carAtlas(kind, color, plate, taxi, res = 1) {
  const K = KIND[kind], sd = K.H - 1.46;
  const layers = ['col', 'orm', 'emi'].map(() => canvas(S * res, S * res, () => { }).getContext('2d')), [C, O, E] = layers; layers.forEach(c => c.scale(res, res));
  const all = f => layers.forEach(f);
  C.fillStyle = color; C.fillRect(0, 0, S, S); O.fillStyle = '#004a58'; O.fillRect(0, 0, S, S); E.fillStyle = '#000'; E.fillRect(0, 0, S, S); // ORM: xanh lá = nhám, xanh dương = kim loại
  const fill = (path, col, orm, emi) => { [[C, col], [O, orm], [E, emi]].forEach(([c, s]) => { if (!s) return; path(c); c.fillStyle = s; c.fill(); }); };
  const line = (path, col, w) => { path(C); C.strokeStyle = col; C.lineWidth = w; C.stroke(); };
  const G = '#000a00', BLK = '#009000', CH = '#0030f0';
  const glass = (path, x0, y0, x1, y1) => { const g = C.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, '#10161b'); g.addColorStop(1, '#1d262d'); fill(path, g, G); };
  /* cạnh */
  const s = p => uvSide(p[0], p[1]), sill = c => poly(c, [s([-2.4, .285]), s([2.4, .265]), s([2.4, 0]), s([-2.4, 0])]); fill(sill, '#15171a', BLK);
  const win = c => spline(c, K.win.map(s)); C.lineJoin = 'round'; line(win, '#0b0d0f', 9); glass(win, ...s([0, 1.4]), ...s([0, .95]));
  line(c => { const p = K.win.map(s); c.beginPath(); c.moveTo(...p.at(-1)); c.lineTo(...p.at(-2)); c.moveTo(...p.at(-1)); c.lineTo(...p[0]); }, '#b9c0c6', 2.2);
  fill(c => poly(c, [s([-.22, 1.5]), s([-.1, 1.5]), s([-.06, .9]), s([-.2, .9])].map((p, i) => i < 2 ? [p[0], s([0, K.win[3][1] - .0])[1]] : [p[0], s([0, .965 + (sd ? .11 : 0)])[1]])), '#0a0c0e', BLK);
  const seam = 'rgba(0,0,0,.62)', b0 = .93 + sd * .55; [[[1.0, b0], [1.02, .62], [.93, .32]], [[-.14, b0], [-.12, .6], [-.1, .32]], [[-1.12, b0 + .04], [-1.02, .75], [-.88, .5], [-.86, .32]]].forEach(l => { C.beginPath(); l.forEach((p, i) => i ? C.lineTo(...s(p)) : C.moveTo(...s(p))); C.strokeStyle = seam; C.lineWidth = 1.7; C.stroke(); C.strokeStyle = 'rgba(255,255,255,.1)'; C.save(); C.translate(1.6, 0); C.stroke(); C.restore(); });
  C.beginPath(); C.moveTo(...s([-.86, .31])); C.lineTo(...s([.93, .31])); C.strokeStyle = seam; C.stroke();
  // nếp dập thân xe: bóng + viền sáng
  [[.8, .035, 'rgba(0,0,0,.20)'], [.835, .014, 'rgba(255,255,255,.16)'], [.43, .05, 'rgba(0,0,0,.16)'], [.475, .012, 'rgba(255,255,255,.12)']].forEach(([y, w, c]) => { const g = C.createLinearGradient(...s([-2.1, 0]), ...s([1.9, 0])); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.2, c); g.addColorStop(.85, c); g.addColorStop(1, 'rgba(0,0,0,0)'); C.strokeStyle = g; C.lineWidth = w * PX; C.beginPath(); C.moveTo(...s([-2.1, y + .05])); C.quadraticCurveTo(...s([0, y - .02]), ...s([1.9, y - .06])); C.stroke(); });
  [[.0, .79], [-1.05, .82]].forEach(([z, y]) => { const p = s([z, y + sd * .4]); fill(c => { c.beginPath(); c.roundRect(p[0], p[1], .2 * PX, 7, 3); }, '#c9ced2', CH); C.fillStyle = 'rgba(0,0,0,.45)'; C.fillRect(p[0] + 3, p[1] + 7, .18 * PX, 2); });
  // đèn vuốt sang cạnh
  const lampY = sd * .7; fill(c => poly(c, [s([1.72, .735 + lampY]), s([2.0, .755 + lampY]), s([2.4, .72 + lampY]), s([2.4, .60 + lampY]), s([2.02, .63 + lampY])], 5), '#cfd8de', '#002000', '#8a8272');
  fill(c => poly(c, [s([-1.78, .87 + lampY * .6]), s([-2.4, .9 + lampY * .6]), s([-2.4, .73 + lampY * .6]), s([-2.05, .75 + lampY * .6])], 5), '#8e0f12', '#001800', '#7a0606');
  // hốc bánh: viền nhựa rồi đục thủng
  for (const z of AX) { const p = s([z, WR + .01]); if (sd) fill(c => { c.beginPath(); c.arc(...p, .44 * PX, 0, 7); }, '#17191b', BLK); C.beginPath(); C.arc(...p, .395 * PX, 0, 7); C.strokeStyle = 'rgba(0,0,0,.35)'; C.lineWidth = 7; C.stroke(); C.globalCompositeOperation = 'destination-out'; C.beginPath(); C.arc(...p, .385 * PX, 0, 7); C.fill(); C.globalCompositeOperation = 'source-over'; }
  /* nóc */
  const t = p => uvTop(p[0], p[1]), [f0, f1] = K.glassF, [r0, r1] = K.glassR, rw = K.roofW;
  if (!sd || true) { const ws = c => poly(c, [t([f0 - .03, -rw + .03]), t([f1, -.74]), t([f1 + .03, 0]), t([f1, .74]), t([f0 - .03, rw - .03]), t([f0 - .06, 0])], 10); line(ws, '#08090b', 7); glass(ws, ...t([f0, 0]), ...t([f1, 0])); fill(c => poly(c, [t([f1 - .05, -.8]), t([f1 + .05, -.8]), t([f1 + .08, 0]), t([f1 + .05, .8]), t([f1 - .05, .8]), t([f1 - .02, 0])]), '#0c0d0f', BLK); }
  if (!sd) { const rg = c => poly(c, [t([r1 + .03, -rw + .04]), t([r0, -.64]), t([r0 - .02, 0]), t([r0, .64]), t([r1 + .03, rw - .04]), t([r1 + .06, 0])], 9); line(rg, '#08090b', 6); glass(rg, ...t([r1, 0]), ...t([r0, 0])); }
  C.strokeStyle = seam; C.lineWidth = 1.6; C.beginPath(); for (const q of [-1, 1]) { C.moveTo(...t([1.25, q * .76])); C.quadraticCurveTo(...t([1.8, q * .74]), ...t([2.1, q * .6])); } C.moveTo(...t([2.12, -.6])); C.quadraticCurveTo(...t([2.24, 0]), ...t([2.12, .6])); if (!sd) for (const q of [-1, 1]) { C.moveTo(...t([-1.75, q * .66])); C.lineTo(...t([-2.2, q * .66])); } C.stroke();
  for (const q of [-1, 1]) { const g = C.createLinearGradient(0, t([0, q * .42])[1], 0, t([0, q * .5])[1]); g.addColorStop(0, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(0,0,0,.14)'); C.fillStyle = g; const a = t([1.3, q * .42]), b = t([2.1, q * .5]); C.fillRect(a[0], Math.min(a[1], b[1]), b[0] - a[0], Math.abs(b[1] - a[1])); }
  fill(c => poly(c, [t([-1.9, -.8]), t([-2.4, -.8]), t([-2.4, -.52]), t([-2.1, -.55])], 5), '#8e0f12', '#001800', '#7a0606'); fill(c => poly(c, [t([-1.9, .8]), t([-2.4, .8]), t([-2.4, .52]), t([-2.1, .55])], 5), '#8e0f12', '#001800', '#7a0606');
  fill(c => poly(c, [t([1.78, -.95]), t([2.4, -.95]), t([2.4, -.5]), t([2.16, -.5]), t([1.95, -.72])], 5), '#cfd8de', '#002000', '#8a8272'); fill(c => poly(c, [t([1.78, .95]), t([2.4, .95]), t([2.4, .5]), t([2.16, .5]), t([1.95, .72])], 5), '#cfd8de', '#002000', '#8a8272');
  /* đầu xe */
  const f = p => uvEnd(p[0], p[1] + (p[1] > .45 ? lampY * .8 : 0), false), r = p => uvEnd(p[0], p[1] + (p[1] > .5 ? lampY * .6 : 0), true);
  fill(c => poly(c, [f([-.95, .25]), f([.95, .25]), f([.95, 0]), f([-.95, 0])]), '#141619', BLK);
  const gr = c => poly(c, [f([-.46, .70]), f([.46, .70]), f([.50, .60]), f([.33, .33]), f([-.33, .33]), f([-.50, .60])], 9); line(gr, '#cfd5da', 7); fill(gr, '#0a0b0d', BLK);
  C.save(); gr(C); C.clip(); for (let i = 0; i < 7; i++) { const y = f([0, .665 - i * .052])[1]; C.fillStyle = '#7d858c'; C.fillRect(150, y, 212, 2.6); C.fillStyle = '#2b2f33'; C.fillRect(150, y + 2.6, 212, 2); } C.restore();
  for (const q of [-1, 1]) {
    const h = c => poly(c, [f([q * .5, .665]), f([q * .74, .745]), f([q * .95, .745]), f([q * .95, .62]), f([q * .64, .575])], 5); line(h, '#0b0c0e', 3); fill(h, '#aeb9c0', '#002000', '#4a463c'); C.strokeStyle = '#f4f8fb'; C.lineWidth = 2.5; C.beginPath(); C.moveTo(...f([q * .53, .65])); C.lineTo(...f([q * .65, .592])); C.lineTo(...f([q * .92, .632])); C.stroke();
    const p = f([q * .69, .665]); for (const [c, col] of [[C, '#fff'], [E, '#fff2d0']]) { const g = c.createRadialGradient(...p, 1, ...p, 13); g.addColorStop(0, col); g.addColorStop(.45, col); g.addColorStop(1, 'rgba(160,170,175,0)'); c.fillStyle = g; c.beginPath(); c.arc(...p, 13, 0, 7); c.fill(); }
    fill(c => poly(c, [f([q * .6, .43]), f([q * .8, .47]), f([q * .82, .33]), f([q * .56, .31])], 5), '#101214', BLK); const e = f([q * .7, .385]); fill(c => { c.beginPath(); c.arc(...e, 8, 0, 7); }, '#f3efe2', '#002000', '#ffe2a0');
  }
  const lg = f([0, .70]); fill(c => { c.beginPath(); c.ellipse(lg[0], lg[1] + 5, 15, 8, 0, 0, 7); }, '#d7dde1', CH); C.strokeStyle = '#30363b'; C.lineWidth = 2.4; C.beginPath(); C.moveTo(lg[0] - 8, lg[1] + 8); C.lineTo(lg[0], lg[1]); C.lineTo(lg[0] + 8, lg[1] + 8); C.stroke();
  /* đuôi xe */
  if (sd) { const rr = (x, y) => uvEnd(x, y, true), rg = c => poly(c, [rr(-.6, 1.5), rr(.6, 1.5), rr(.73, 1.14), rr(-.73, 1.14)], 10); line(rg, '#08090b', 7); glass(rg, 0, rr(0, 1.5)[1], 0, rr(0, 1.1)[1]); }
  fill(c => poly(c, [r([-.95, .36]), r([.95, .36]), r([.95, 0]), r([-.95, 0])]), '#15171a', BLK);
  for (const q of [-1, 1]) { fill(c => poly(c, [r([q * .34, .85]), r([q * .95, .9]), r([q * .95, .72]), r([q * .55, .7]), r([q * .36, .77])], 6), '#9c1014', '#001800', '#a00a0a'); fill(c => poly(c, [r([q * .5, .79]), r([q * .95, .82]), r([q * .95, .79]), r([q * .5, .765])]), '#e9b9b0', '#002000', '#5a1a10'); fill(c => poly(c, [r([q * .62, .46]), r([q * .8, .48]), r([q * .8, .44]), r([q * .62, .42])]), '#8c1216', '#002000'); }
  C.strokeStyle = seam; C.lineWidth = 1.6; C.beginPath(); C.moveTo(...r([-.62, .62])); C.lineTo(...r([.62, .62])); C.stroke(); fill(c => poly(c, [r([-.32, .80]), r([.32, .80]), r([.32, .785]), r([-.32, .785])]), '#c9ced2', CH);
  // biển số trắng (số tự đặt)
  for (const [p, w] of [[f([0, .44]), 108], [r([0, .69]), 108]]) { fill(c => { c.beginPath(); c.roundRect(p[0] - w / 2, p[1] - 10, w, 20, 3); }, '#eef0ee', BLK); C.strokeStyle = '#222'; C.lineWidth = 1.2; C.strokeRect(p[0] - w / 2 + 2, p[1] - 8, w - 4, 16); C.fillStyle = '#14181c'; C.font = '700 19px Arial, sans-serif'; C.textAlign = 'center'; C.textBaseline = 'middle'; C.save(); C.translate(p[0], p[1] + 1); C.scale(1, YS); C.fillText(plate, 0, 0); C.restore(); }
  if (taxi) { C.fillStyle = '#fff'; C.font = '800 40px Arial'; const p = s([-.05, .7]); C.textAlign = 'center'; C.fillText('TAXI', p[0], p[1]); }
  const M = c => { const x = tex(c.canvas, { srgb: c !== O }); return x; };
  return { map: M(C), orm: M(O), emi: M(E) };
}
const tyre = new THREE.LatheGeometry([[.2, -.1], [.27, -.105], [.315, -.09], [.325, -.06], [.325, .06], [.315, .09], [.27, .105], [.2, .1]].map(p => new THREE.Vector2(...p)), 28).rotateZ(Math.PI / 2);
const rimTex = tex(canvas(256, 256, (c, w) => {
  c.translate(128, 128); c.fillStyle = '#0c0d0e'; c.beginPath(); c.arc(0, 0, 128, 0, 7); c.fill(); c.fillStyle = '#2a2d30'; c.beginPath(); c.arc(0, 0, 70, 0, 7); c.fill();
  const g = c.createLinearGradient(0, -128, 0, 128); g.addColorStop(0, '#f2f5f7'); g.addColorStop(.5, '#a9b0b6'); g.addColorStop(1, '#dfe4e8');
  for (let i = 0; i < 5; i++) { c.save(); c.rotate(i * Math.PI * .4); for (const q of [-1, 1]) { c.fillStyle = g; c.beginPath(); c.moveTo(q * 3, -20); c.lineTo(q * 14, -22); c.lineTo(q * 34, -120); c.lineTo(q * 13, -122); c.closePath(); c.fill(); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 2; c.stroke(); } c.restore(); }
  c.strokeStyle = g; c.lineWidth = 13; c.beginPath(); c.arc(0, 0, 119, 0, 7); c.stroke(); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 25, 0, 7); c.fill(); c.fillStyle = '#4a4f54'; c.beginPath(); c.arc(0, 0, 11, 0, 7); c.fill();
}));
const rim = (() => { const a = new THREE.CircleGeometry(.235, 28).rotateY(Math.PI / 2).translate(.075, 0, 0); const b = new THREE.CircleGeometry(.235, 28).rotateY(-Math.PI / 2).translate(-.075, 0, 0); return mergeGeometries([a, b]); })();
const mTyre = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: .92 }), mRim = new THREE.MeshStandardMaterial({ map: rimTex, roughness: .35, metalness: .55 }), mDark = new THREE.MeshStandardMaterial({ color: 0x08090a, roughness: 1 });
export const blobTex = tex(canvas(128, 128, c => { const g = c.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.92)'); g.addColorStop(.55, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }));
const mBlob = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: .8 }); export const blobMat = mBlob;
export const shadow = (w, l) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), mBlob); m.position.y = .022; m.renderOrder = 1; return m; };
const glowTex = tex(canvas(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }));
export const glow = (color, s) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.scale.setScalar(s); return m; };
export const lampMats = []; // vật liệu có đèn: main.js tăng độ sáng khi trời tối
let plateN = 10; const RP = () => { plateN = (plateN * 7919 + 131) % 100000; const s = String(plateN).padStart(5, '0'); return `59X-${s.slice(0, 3)}.${s.slice(3)}`; };
export function makeCar({ kind = 'sedan', color = '#7a1022', taxi = false, res = 1, plate } = {}) {
  const g = new THREE.Group(), T = carAtlas(kind, color, plate || RP(), taxi, res);
  const mat = new THREE.MeshPhysicalMaterial({ map: T.map, roughnessMap: T.orm, metalnessMap: T.orm, roughness: 1, metalness: 1, emissiveMap: T.emi, emissive: 0xffffff, emissiveIntensity: 1, clearcoat: 1, clearcoatRoughness: .06, alphaTest: .5, envMapIntensity: 1.15 }); lampMats.push(mat);
  g.add(new THREE.Mesh(carGeo(kind), mat)); const H = KIND[kind].H - 1.46;
  const b = new Bag(); b.box('d', 1.5, .5, 4.1, 0, .47, 0); // lòng gầm đen sau hốc bánh
  for (const q of [-1, 1]) { b.add('p', put(new THREE.SphereGeometry(1, 14, 10), q * 1.0, 1.0 + H * .4, .78, 0, q * .15, 0, .115, .075, .06), color); b.box('k', .1, .03, .06, q * .9, .965 + H * .4, .8, 0x111111); b.add('g', put(new THREE.CircleGeometry(.07, 12), q * 1.0, 1.0 + H * .4, .72, 0, Math.PI, 0, 1.4, .85, 1), 0x9fb0bb); }
  if (H) for (const q of [-1, 1]) b.box('k', .04, .04, 2, q * .56, 1.68, -.7, 0x9aa0a5);
  if (taxi) { b.box('t', .5, .15, .2, 0, KIND[kind].H + .07, -.1, 0xfff2b0); }
  b.build({ d: mDark, p: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .3, metalness: .35, clearcoat: 1 }), k: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), g: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .08, metalness: .9 }), t: new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffe08a, emissiveIntensity: .7 }) }, g);
  const wheels = []; for (const z of AX) for (const q of [-1, 1]) { const w = new THREE.Group(); w.add(new THREE.Mesh(tyre, mTyre), new THREE.Mesh(rim, mRim)); w.position.set(q * .79, WR, z); g.add(w); wheels.push(w); }
  g.add(shadow(2.7, 5.5));
  const hl = [-1, 1].map(q => { const s = glow(0xfff0cc, .8); s.position.set(q * .69, .665 + H * .56, 2.3); g.add(s); return s; }), tl = [-1, 1].map(q => { const s = glow(0xff2a18, .55); s.position.set(q * .66, .8 + H * .42, -2.32); g.add(s); return s; });
  g.userData = { type: 'car', hw: .92, hl: 2.3, wheels, head: hl, tail: tl, r: WR }; return g;
}

/* ---------- XE SỐ + NGƯỜI LÁI ---------- */
POSES.ride = Object.assign(clonePose(POSES.stand), { h: [0, .885, -.13], hr: [.12, 0, 0], sr: [.14, 0, 0], cr: [.06, 0, 0], nr: [-.22, 0, 0], aR: [-.3, 1.035, .3], eR: [-.8, -.7, -.5], aL: [.3, 1.035, .3], eL: [.8, -.7, -.5], rd: [-1, 0, .1], rn: [0, 0, 1], fL: [.17, .255, .1, 0, .12], fR: [-.17, .255, .1, 0, -.12] });
POSES.pillion = Object.assign(clonePose(POSES.stand), { h: [0, .93, -.46], hr: [.05, 0, 0], sr: [.1, 0, 0], nr: [-.05, .15, 0], aR: [-.2, 1.0, -.08], eR: [-1, -.4, -.5], aL: [.2, 1.0, -.08], eL: [1, -.4, -.5], fL: [.2, .3, -.22, 0, .2], fR: [-.2, .3, -.22, 0, -.2] });
const spokeTex = tex(canvas(256, 256, c => { c.translate(128, 128); c.strokeStyle = '#c4cace'; c.lineWidth = 1.6; for (let i = 0; i < 36; i++) { const a = i / 36 * 6.283, d = (i % 2 ? 1 : -1) * .35; c.beginPath(); c.moveTo(Math.cos(a + d) * 22, Math.sin(a + d) * 22); c.lineTo(Math.cos(a) * 122, Math.sin(a) * 122); c.stroke(); } c.strokeStyle = '#d6dbdf'; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, 121, 0, 7); c.stroke(); c.fillStyle = '#7e858b'; c.beginPath(); c.arc(0, 0, 25, 0, 7); c.fill(); c.fillStyle = '#4c5257'; c.beginPath(); c.arc(0, 0, 12, 0, 7); c.fill(); }));
const mSpoke = new THREE.MeshStandardMaterial({ map: spokeTex, alphaTest: .3, side: THREE.DoubleSide, roughness: .4, metalness: .5 });
const bikeTyre = new THREE.TorusGeometry(.262, .036, 8, 30).rotateY(Math.PI / 2), bikeSpoke = new THREE.CircleGeometry(.243, 30).rotateY(Math.PI / 2);
const mPaint = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .32, metalness: .25, clearcoat: 1, clearcoatRoughness: .1 }), mPlas = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72 }), mMetal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .28, metalness: .85 });
const mHead = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0cc, emissiveIntensity: 1.4 }), mTail = new THREE.MeshStandardMaterial({ color: 0xa01010, emissive: 0xff1a0a, emissiveIntensity: .8 });
const boxTex = {}; const cargoTex = (a, bg, ink = '#fff') => boxTex[a + bg] ||= tex(canvas(256, 256, (c, w) => { c.fillStyle = bg; c.fillRect(0, 0, w, w); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 5; c.strokeRect(14, 14, 228, 228); c.fillStyle = ink; c.textAlign = 'center'; c.font = '800 58px Arial'; { const W = a.split(' '); W.forEach((t, i) => { let f = 58; do { c.font = `800 ${f}px Arial`; f -= 2; } while (c.measureText(t).width > 200); c.fillText(t, 128, (W.length > 1 ? 118 : 152) + i * 62); }); } c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(20, 40, 216, 8); }));
export function makeBike({ color = '#23282c', cargo = null, cargoColor = '#1f7a4d', ink, parts = false } = {}) {
  const g = new THREE.Group(), b = new Bag(), dk = 0x141618, gy = 0x8d9499;
  // thân nhựa sơn: đuôi, ốp giữa, yếm trước, đầu đèn, chắn bùn
  b.add('p', side([[-.86, .735], [-.78, .80], [-.45, .755], [-.12, .69], [.02, .58], [.06, .46], [-.06, .44], [-.22, .52], [-.5, .60], [-.74, .67]], .25, .045), color);
  b.add('p', side([[.0, .60], [.18, .56], [.30, .62], [.36, .50], [.24, .40], [.04, .43]], .17, .035), color);
  for (const q of [-1, 1]) b.add('p', put(side([[.36, .90], [.42, .78], [.47, .60], [.42, .42], [.27, .27], [.17, .27], [.25, .42], [.30, .60], [.29, .80]], .05, .02), q * .125, 0, 0, 0, q * -.28, q * .05), color);
  b.add('p', side([[.33, .92], [.40, .88], [.47, .66], [.43, .5], [.36, .62], [.31, .8]], .2, .03), color);
  b.add('p', side([[.24, 1.03], [.36, 1.075], [.46, 1.0], [.48, .90], [.38, .87], [.27, .93]], .22, .06), color);
  b.add('p', side([[.33, .55], [.45, .635], [.62, .665], [.80, .60], [.90, .47], [.87, .46], [.77, .575], [.62, .63], [.47, .60], [.36, .52]], .1, .012), color);
  // yên, máy, sàn, khung
  b.add('k', side([[-.74, .845], [-.55, .855], [-.25, .80], [.02, .745], [.05, .70], [-.3, .735], [-.72, .785]], .25, .035), dk);
  b.add('m', put(new THREE.CylinderGeometry(.095, .11, .24, 14), .0, .32, .12, 1.35, 0, 0), gy); b.box('m', .23, .17, .28, 0, .30, -.04, 0x757c81); b.cyl('m', .085, .085, .27, 0, .31, -.05, 0x9aa1a6, 16, 0, Math.PI / 2);
  b.box('k', .1, .06, .34, 0, .5, -.38, dk); b.add('m', side([[.02, .32], [.0, .27], [-.6, .27], [-.63, .31], [-.6, .33]], .19, .012), 0x555b60);
  b.box('k', .06, .1, .5, .1, .315, -.33, dk);
  for (const q of [-1, 1]) {
    b.tube('m', [[q * .075, .86, .37], [q * .075, .55, .5], [q * .07, .295, .615]], .021, 0xaab0b5, 8); b.tube('m', [[q * .11, .68, -.5], [q * .11, .31, -.6]], .026, q > 0 ? 0xa8231f : 0xa8231f, 8);
    b.tube('k', [[0, .985, .34], [q * .14, 1.01, .33], [q * .25, 1.03, .27]], .013, dk, 6); b.cyl('k', .019, .019, .13, q * .32, 1.035, .245, dk, 8, 0, Math.PI / 2 - q * .12);
    b.tube('k', [[q * .2, 1.03, .31], [q * .27, 1.16, .33], [q * .31, 1.23, .32]], .006, dk, 5); b.add('k', put(new THREE.SphereGeometry(1, 12, 8), q * .325, 1.26, .315, 0, 0, 0, .062, .045, .016), dk); b.add('m', put(new THREE.CircleGeometry(.052, 14), q * .325, 1.26, .297, 0, Math.PI, 0, 1.05, .75, 1), 0xb9c8d2);
    b.cyl('k', .017, .017, .1, q * .17, .30, .12, dk, 8, 0, Math.PI / 2); b.cyl('k', .015, .015, .09, q * .18, .33, -.24, dk, 8, 0, Math.PI / 2);
    b.add('o', put(new THREE.SphereGeometry(1, 10, 8), q * .135, .93, .425, 0, 0, 0, .032, .025, .03), 0xff9a2a); b.add('o', put(new THREE.SphereGeometry(1, 10, 8), q * .1, .72, -.84, 0, 0, 0, .03, .02, .03), 0xff9a2a);
  }
  b.tube('m', [[-.08, .25, .16], [-.13, .22, .0], [-.15, .26, -.3], [-.155, .33, -.45]], .018, 0xb4babf, 8); b.add('m', put(new THREE.CylinderGeometry(.045, .038, .42, 14), -.16, .375, -.62, 1.36, 0, 0), 0xc3c9ce); b.box('k', .02, .045, .26, -.21, .4, -.6, dk);
  b.add('k', side([[-.8, .69], [-.93, .52], [-.95, .42], [-.92, .42], [-.88, .52], [-.76, .66]], .13, .006), dk); b.box('w', .17, .13, .008, 0, .60, -.905, 0xf0f0ee); b.tube('m', [[.1, .80, -.6], [.1, .84, -.86], [-.1, .84, -.86], [-.1, .80, -.6]], .013, 0xaab0b5, 6, 14);
  for (const k of ['p', 'k']) b.m[k] = b.m[k].map(x => { const y = toCreasedNormals(x, .75); return y; });
  const cg = new THREE.Group(); if (parts) return b; b.build({ p: mPaint, k: mPlas, m: mMetal, o: mPlas, w: mPlas }, cg); g.add(cg);
  const hd = new THREE.Mesh(put(new THREE.SphereGeometry(1, 16, 10), 0, .955, .512, .12, 0, 0, .088, .052, .035), mHead), td = new THREE.Mesh(put(new THREE.BoxGeometry(.15, .05, .03), 0, .745, -.875), mTail); g.add(hd, td);
  const wheels = [.62, -.61].map(z => { const w = new THREE.Group(); w.add(new THREE.Mesh(bikeTyre, mTyre), new THREE.Mesh(bikeSpoke, mSpoke)); w.position.set(0, .298, z); g.add(w); return w; });
  if (cargo) { const m = new THREE.MeshStandardMaterial({ map: cargoTex(cargo, cargoColor, ink), roughness: .75 }), x = new THREE.Mesh(new THREE.BoxGeometry(.44, .42, .42), m); x.position.set(0, 1.07, -.72); g.add(x); g.userData.box = x; }
  g.add(shadow(.85, 2.3)); const h = glow(0xfff0cc, .6), t = glow(0xff2a18, .4); h.position.set(0, .955, .56); t.position.set(0, .745, -.92); g.add(h, t);
  g.userData = { ...g.userData, type: 'bike', hw: .36, hl: .95, wheels, head: [h], tail: [t], r: .298 }; return g;
}
// Xe máy dựng dọc vỉa hè: một lần vẽ cho mỗi vật liệu (InstancedMesh), hình giản lược
let pk = null; export function parkBikes(list, group) { // list: [x, y, z, xoay, màu]
  if (!list.length) return; if (!pk) { const b = makeBike({ color: '#ffffff', parts: true }), low = g => { const m = mergeVertices(g, 1e-3); return cluster(m, .02); }, G = k => mergeGeometries(b.m[k].map(x => x.index ? x.toNonIndexed() : x)); const wh = mergeGeometries([.62, -.61].flatMap(z => [bikeTyre.clone().translate(0, .298, z)])), sp = mergeGeometries([.62, -.61].map(z => bikeSpoke.clone().translate(0, .298, z))); pk = [[low(G('p')), new THREE.MeshPhysicalMaterial({ roughness: .3, metalness: .25, clearcoat: 1, clearcoatRoughness: .1 }), 1], [low(G('k')), new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: .75 })], [low(G('m')), new THREE.MeshStandardMaterial({ color: 0x9aa0a5, roughness: .3, metalness: .85 })], [wh, mTyre], [sp, mSpoke]]; }
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), one = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
  for (const [g, m, tinted] of pk) { const I = new THREE.InstancedMesh(g, m, list.length); list.forEach(([x, y, z, a, col], i) => { M.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(0, a, -.13)), one); I.setMatrixAt(i, M); if (tinted) I.setColorAt(i, c.set(col)); }); I.computeBoundingSphere(); I.castShadow = I.receiveShadow = true; group.add(I); }
}
// Nướng tư thế ngồi lái thành hình tĩnh (không cần xương lúc chạy) + bản giản lược cho xe ở xa
function cluster(g, s) {
  const P = g.attributes.position, U = g.attributes.uv, key = new Map(), map = [], pos = [], uv = [], idx = [];
  for (let i = 0; i < P.count; i++) { const k = `${Math.round(P.getX(i) / s)},${Math.round(P.getY(i) / s)},${Math.round(P.getZ(i) / s)},${Math.round(U.getX(i) * 12)},${Math.round(U.getY(i) * 12)}`; let j = key.get(k); if (j === undefined) { j = pos.length / 3; key.set(k, j); pos.push(P.getX(i), P.getY(i), P.getZ(i)); uv.push(U.getX(i), U.getY(i)); } map[i] = j; }
  const I = g.index; for (let i = 0; i < I.count; i += 3) { const a = map[I.getX(i)], b = map[I.getX(i + 1)], c = map[I.getX(i + 2)]; if (a !== b && b !== c && a !== c) idx.push(a, b, c); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); o.setIndex(idx); o.computeVertexNormals(); return o;
}
const baked = {};
export function bakeRider(i, pose = 'ride') {
  return baked[i + pose] ||= loadPerson(i).then(src => {
    const m = skClone(src); m.updateMatrixWorld(true); const rig = new Rig(m); rig.apply(clonePose(POSES[pose])); m.updateMatrixWorld(true); const out = [], v = new THREE.Vector3();
    m.traverse(o => { if (!o.isSkinnedMesh) return; o.skeleton.update(); const n = o.geometry.attributes.position.count, p = new Float32Array(n * 3), uv = new Float32Array(n * 2), U = o.geometry.attributes.uv; for (let k = 0; k < n; k++) { o.getVertexPosition(k, v); v.applyMatrix4(o.matrixWorld); p[k * 3] = v.x; p[k * 3 + 1] = v.y; p[k * 3 + 2] = v.z; uv[k * 2] = U.getX(k); uv[k * 2 + 1] = U.getY(k); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(o.geometry.index.clone()); g.computeVertexNormals(); out.push({ near: g, mid: cluster(g, .022), far: cluster(g, .055), mat: o.material }); });
    const hb = rig.b.head.o, hp = hb.getWorldPosition(new THREE.Vector3()), hq = hb.getWorldQuaternion(new THREE.Quaternion()).multiply(rig.b.head.q.clone().invert()); return { parts: out, head: hp, hq };
  });
}
const helmetGeo = c => { const b = new Bag(); b.add('p', new THREE.SphereGeometry(.137, 22, 12, 0, 6.3, 0, 1.72).scale(.95, 1.02, 1.12), c); b.add('p', put(new THREE.TorusGeometry(.134, .009, 6, 24).rotateX(Math.PI / 2), 0, -.02, 0, 0, 0, 0, .95, 1, 1.12), 0x111111); b.add('p', put(new THREE.CylinderGeometry(.137, .15, .012, 20, 1, false, -1, 2), 0, .0, .045, .16, 0, 0), 0x14181b); return mergeGeometries(b.m.p); };
const hats = []; let hatOn = ''; // nón Noel đội lên nón bảo hiểm
const santa = () => { const b = new Bag(); b.add('p', put(new THREE.TorusGeometry(.125, .035, 8, 20).rotateX(Math.PI / 2), 0, .055, 0, 0, 0, 0, .95, 1, 1.1), 0xf4f1ea); b.add('p', put(new THREE.ConeGeometry(.125, .27, 16), 0, .19, -.025, -.3, 0, 0), 0xc4161f); b.add('p', new THREE.SphereGeometry(.045, 10, 8).translate(0, .315, -.075), 0xf8f6f0); return mergeGeometries(b.m.p); }; let sg = null;
export function setHat(id) { hatOn = id; hats.forEach(h => h.visible = id === 'noel'); }
export function addRider(bike, i, { helmet = 0x202327, pose = 'ride', lod = true } = {}) {
  const g = new THREE.Group(); bike.add(g); (bike.userData.riders ||= []).push(g);
  bakeRider(i, pose).then(({ parts, head, hq }) => {
    for (const p of parts) if (lod) { const L = new THREE.LOD(); L.addLevel(new THREE.Mesh(p.near, p.mat), 0); L.addLevel(new THREE.Mesh(p.mid, p.mat), 9); L.addLevel(new THREE.Mesh(p.far, p.mat), 30); g.add(L); } else g.add(new THREE.Mesh(p.near, p.mat));
    if (helmet != null) { const h = new THREE.Mesh(helmetGeo(helmet), mPaint), o = new THREE.Group(); h.position.set(0, .125, .012); o.position.copy(head); o.quaternion.copy(hq); o.add(h); const s = new THREE.Mesh(sg ||= santa(), mPlas); s.position.copy(h.position); s.visible = hatOn === 'noel'; hats.push(s); o.add(s); g.add(o); }
    g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  }).catch(e => console.warn('Không tải được người lái', e)); return g;
}
export function setDusk(k) { for (const m of lampMats) m.emissiveIntensity = .9 + k * 1.6; mHead.emissiveIntensity = 1.4 + k * 2; mTail.emissiveIntensity = .8 + k * 1.6; }
