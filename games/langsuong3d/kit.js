// Đồ nghề dựng hình cho Làng Sương 3D: gộp hình theo vật liệu (ít lượt vẽ), tô màu đỉnh, texture vẽ bằng canvas, mái ngói cong.
import * as THREE from '../../vendor/three/three.module.js';
export { THREE };
export const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const col = new THREE.Color();
export function paint(g, c) { g = g.index ? g.toNonIndexed() : g; col.set(c); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
export function merge(list) {
  const out = new THREE.BufferGeometry(), n = list.reduce((t, g) => t + g.attributes.position.count, 0);
  for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) { const a = new Float32Array(n * s); let o = 0; for (const g of list) { const c = g.attributes.position.count, at = g.attributes[k]; if (at) a.set(at.array.length === c * s ? at.array : at.array.slice(0, c * s), o); else if (k === 'color') a.fill(1, o, o + c * s); o += c * s; } out.setAttribute(k, new THREE.BufferAttribute(a, s)); }
  list.forEach(g => g.dispose()); return out;
}
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler();
export const at = (g, x, y, z, rx, ry, rz, s) => g.applyMatrix4(M4.compose(new THREE.Vector3(x || 0, y || 0, z || 0), Q.setFromEuler(EU.set(rx || 0, ry || 0, rz || 0, 'YXZ')), new THREE.Vector3(1, 1, 1).multiplyScalar(s || 1)));
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n, o) => new THREE.CylinderGeometry(a, b, h, n || 8, 1, !!o), ball = (r, a, b) => new THREE.SphereGeometry(r, a || 14, b || 10);
// gom hình tĩnh theo vật liệu; push/pop để đặt cả cụm (nhà, đình) vào chỗ
export class Batch {
  constructor() { this.m = new Map(); this.st = [new THREE.Matrix4()]; }
  in(x, y, z, ry, s, f) { const t = this.st[this.st.length - 1].clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry || 0), new THREE.Vector3(s, s, s))); this.st.push(t); f(); this.st.pop(); }
  add(mat, g, c) { g = c ? paint(g, c) : g.index ? g.toNonIndexed() : g; g.applyMatrix4(this.st[this.st.length - 1]); if (!this.m.has(mat)) this.m.set(mat, []); this.m.get(mat).push(g); }
  build(scene, shadow) { for (const [mat, l] of this.m) { const me = new THREE.Mesh(merge(l), mat); me.castShadow = me.receiveShadow = shadow && !mat.userData.nosh; me.matrixAutoUpdate = false; scene.add(me); } this.m.clear(); }
}
// UV theo mét cho hộp: vân gỗ/gạch không bị kéo giãn
export function boxUV(w, h, d, s) { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)) > .5, ay = Math.abs(n.getY(i)) > .5; u.setXY(i, (ax ? p.getZ(i) : p.getX(i)) / s, (ay ? p.getZ(i) : p.getY(i)) / s); } return g; }
export function canvasTex(w, h, f, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
const speck = (x, w, h, r, n, a, cs) => { for (let i = 0; i < n; i++) { x.globalAlpha = a * r(); x.fillStyle = cs[(r() * cs.length) | 0]; const s = 1 + r() * 5; x.fillRect(r() * w, r() * h, s, s * (.4 + r())); } x.globalAlpha = 1; };
export function textures() {
  const r = rng(7);
  const tile = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#3a221c'; x.fillRect(0, 0, w, h); for (let j = 0; j < 8; j++) for (let i = -1; i < 8; i++) { const cx = i * 32 + (j % 2 ? 16 : 0) + 16, y = j * 32, v = 78 + r() * 50, g = x.createLinearGradient(0, y, 0, y + 38); g.addColorStop(0, `rgb(${v * .7},${v * .42},${v * .35})`); g.addColorStop(1, `rgb(${v * 1.35},${v * .72},${v * .55})`); x.fillStyle = g; x.beginPath(); x.moveTo(cx - 15, y); x.lineTo(cx + 15, y); x.lineTo(cx + 15, y + 22); x.arc(cx, y + 22, 15, 0, Math.PI); x.closePath(); x.fill(); x.strokeStyle = '#1b0f0c'; x.lineWidth = 2; x.stroke(); } speck(x, w, h, r, 260, .5, ['#4d5b3a', '#2a1a16', '#6b7350']); });
  const brick = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#6b5c50'; x.fillRect(0, 0, w, h); for (let j = 0; j < 16; j++) for (let i = -1; i < 8; i++) { const v = .75 + r() * .45; x.fillStyle = `rgb(${138 * v},${74 * v},${54 * v})`; x.fillRect(i * 32 + (j % 2 ? 16 : 0) + 1, j * 16 + 1, 30, 14); } speck(x, w, h, r, 700, .45, ['#2f241f', '#a08f7e', '#55603f']); });
  const plaster = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#b9a47c'; x.fillRect(0, 0, w, h); speck(x, w, h, r, 2600, .28, ['#8b7650', '#d3c29b', '#6d6147', '#56604a']); const g = x.createLinearGradient(0, h * .55, 0, h); g.addColorStop(0, '#3f463000'); g.addColorStop(1, '#3a4030b0'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  const wood = canvasTex(256, 256, (x, w, h) => { for (let i = 0; i < 8; i++) { const v = .7 + r() * .5; x.fillStyle = `rgb(${92 * v},${58 * v},${38 * v})`; x.fillRect(i * 32, 0, 31, h); x.fillStyle = '#1c100a'; x.fillRect(i * 32 + 30, 0, 2, h); for (let k = 0; k < 16; k++) { x.globalAlpha = .25; x.fillStyle = r() > .5 ? '#2a1710' : '#a27650'; x.fillRect(i * 32 + r() * 28, r() * h * .6, 1.5, 40 + r() * 160); } x.globalAlpha = 1; } });
  const ground = canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#8d8d7c'; x.fillRect(0, 0, w, h); speck(x, w, h, r, 9000, .4, ['#5f6350', '#b3ac93', '#4a4a3c', '#9aa07c', '#d0c6a8']); });
  const leaf = canvasTex(256, 256, (x, w, h) => { x.clearRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const a = r() * 6.28, d = r() * 70, px = w / 2 + Math.cos(a) * d, py = h / 2 + Math.sin(a) * d * .9, L = 34 + r() * 34, v = .55 + r() * .6; x.save(); x.translate(px, py); x.rotate(Math.PI / 2 + (r() - .5) * 2.3); x.fillStyle = `rgb(${88 * v},${134 * v},${66 * v})`; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(L * .4, 6, L, 0); x.quadraticCurveTo(L * .4, -6, 0, 0); x.fill(); x.restore(); } }, false);
  const door = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#ffb45c'; x.fillRect(0, 0, w, h); const g = x.createRadialGradient(w / 2, h * .6, 10, w / 2, h * .6, w * .7); g.addColorStop(0, '#fff0c0'); g.addColorStop(1, '#c4651e'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#2b1810'; for (let i = 0; i <= 4; i++) x.fillRect(i * 64 - 5, 0, 10, h); for (const y of [0, 60, 120, 176, 246]) x.fillRect(0, y, w, 9); x.fillRect(0, 180, w, 70); }, false);
  return { tile, brick, plaster, wood, ground, leaf, door };
}
// mái bốn phía cong đầu đao: up = độ hếch góc mái
export function roof(w, d, h, ridge, up, N) {
  N = N || 14; const V = 6, pos = [], uv = [], prof = v => h * (.5 * v + .5 * v * v);
  const lift = (u, v) => up * Math.pow(Math.abs(u), 4) * Math.pow(1 - v, 2), L = THREE.MathUtils.lerp;
  const put = (f, sx) => { for (let i = 0; i < N; i++) for (let j = 0; j < V; j++) for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]) { const u = a / N * 2 - 1, v = b / V, p = f(u, v); pos.push(p[0], p[1], p[2]); uv.push(p[3] / 1.6, v * Math.hypot(sx, h) / 1.6); } };
  put((u, v) => { const x = L(u * w / 2, u * ridge / 2, v); return [x, prof(v) + lift(u, v), L(d / 2, 0, v), x]; }, d / 2);
  put((u, v) => { const x = L(u * w / 2, u * ridge / 2, v); return [-x, prof(v) + lift(u, v), -L(d / 2, 0, v), x]; }, d / 2);
  put((u, v) => { const z = L(u * d / 2, 0, v); return [L(w / 2, ridge / 2, v), prof(v) + lift(u, v), -z, z]; }, (w - ridge) / 2);
  put((u, v) => { const z = L(u * d / 2, 0, v); return [-L(w / 2, ridge / 2, v), prof(v) + lift(u, v), z, z]; }, (w - ridge) / 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
