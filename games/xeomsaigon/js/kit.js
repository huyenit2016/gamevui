// Đồ nghề dựng hình: gộp hình theo vật liệu, texture canvas, nội suy đường cong.
import * as THREE from 'three';
import { mergeGeometries } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
export { THREE, mergeGeometries };
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
export function canvas(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; }
export function tex(c, { srgb = true, rep = null, aniso = 8 } = {}) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } t.anisotropy = aniso; return t; }
// Nội suy bậc ba đơn điệu qua các điểm [[x,y],…]: thân xe trơn, không bị gợn
export function curve(p) {
  const n = p.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d[i] = (p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]);
  m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
  return x => { if (x <= p[0][0]) return p[0][1]; if (x >= p[n - 1][0]) return p[n - 1][1]; let i = 0; while (x > p[i + 1][0]) i++; const h = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * p[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * p[i + 1][1] + (t3 - t2) * h * m[i + 1]; };
}
const M = new THREE.Matrix4(), Qn = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ');
export function put(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { g.applyMatrix4(M.compose(new THREE.Vector3(x, y, z), Qn.setFromEuler(E.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz))); return g; }
export function tint(g, color) { const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
// Gom hình theo tên vật liệu rồi gộp một lần
export class Bag {
  constructor() { this.m = {}; }
  add(mat, g, color) { if (g.index) g = g.toNonIndexed(); for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); tint(g, color ?? 0xffffff); (this.m[mat] ||= []).push(g); return g; }
  box(mat, w, h, d, x, y, z, color, ry = 0) { return this.add(mat, put(new THREE.BoxGeometry(w, h, d), x, y, z, 0, ry), color); }
  cyl(mat, r0, r1, h, x, y, z, color, seg = 8, rx = 0, rz = 0) { return this.add(mat, put(new THREE.CylinderGeometry(r0, r1, h, seg), x, y, z, rx, 0, rz), color); }
  tube(mat, pts, r, color, seg = 5, n = 10) { return this.add(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n, r, seg), color); }
  build(mats, into = new THREE.Group()) { for (const k in this.m) { const mesh = new THREE.Mesh(mergeGeometries(this.m[k]), mats[k]); mesh.name = k; into.add(mesh); } return into; }
}
// Mặt phẳng đứng có vùng UV [u0,v0,u1,v1]
export function plane(w, h, uv) { const g = new THREE.PlaneGeometry(w, h); if (uv) { const a = g.attributes.uv; for (let i = 0; i < 4; i++) a.setXY(i, lerp(uv[0], uv[2], a.getX(i)), lerp(uv[1], uv[3], a.getY(i))); } return g; }
// Khối đùn theo hình cạnh bên: điểm [z, y], bề rộng theo x, có bo cạnh
export function side(pts, w, bevel = .02, curveIt = true) {
  const s = new THREE.Shape(); if (curveIt) { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), true, 'catmullrom', .35).getPoints(pts.length * 5); s.setFromPoints(c.map(p => new THREE.Vector2(p.x, p.y))); } else s.setFromPoints(pts.map(p => new THREE.Vector2(...p)));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.001, w - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 4 });
  g.translate(0, 0, -(w - bevel * 2) / 2); g.rotateY(-Math.PI / 2); return g; // hình (x→z, y→y), dày theo x
}
