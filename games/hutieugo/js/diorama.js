// Các mô hình theo phong cách "diorama" của ảnh mẫu: tường gạch men nổi khối + cột xanh + gờ mái, xe hủ tiếu tủ gỗ đỏ
// có tranh kính và diềm lượn sóng, bàn inox chân xếp chữ X, ghế nhựa đỏ vuông, xe Vespa vàng, cột biển sọc đỏ trắng,
// nền bê tông xám có viên đá lát rời. Mọi thứ dựng bằng code, bo cạnh mềm như đồ chơi đất sét.
import * as THREE from 'three';
import { mat, makeBowl, setBowlFill } from './char.js';

const SR = THREE.SRGBColorSpace;
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = SR; t.anisotropy = 4; return t;
}
function add(parent, geo, m, x = 0, y = 0, z = 0, cast = true) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o;
}
const GC = new Map();
const G = (k, f) => { if (!GC.has(k)) GC.set(k, f()); return GC.get(k); };

/** Khối hộp bo tròn cạnh (đùn hình chữ nhật bo góc + vát mép). Gốc ở tâm. */
export function rbox(w, h, d, r = 0.03, seg = 3) {
  return G(`rb${w}_${h}_${d}_${r}`, () => {
    r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
    const s = new THREE.Shape(), x = -w / 2 + r, y = -h / 2 + r, ww = w - 2 * r, hh = h - 2 * r;
    s.moveTo(x, y - r); s.lineTo(x + ww, y - r); s.quadraticCurveTo(x + ww + r, y - r, x + ww + r, y);
    s.lineTo(x + ww + r, y + hh); s.quadraticCurveTo(x + ww + r, y + hh + r, x + ww, y + hh + r);
    s.lineTo(x, y + hh + r); s.quadraticCurveTo(x - r, y + hh + r, x - r, y + hh); s.lineTo(x - r, y); s.quadraticCurveTo(x - r, y - r, x, y - r);
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(1e-3, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r * 0.98, bevelSegments: seg, curveSegments: 4 });
    g.translate(0, 0, -(d - 2 * r) / 2); g.computeVertexNormals();
    return g;
  });
}
const steel = () => mat('#dfe2e6', { metalness: 0.65, roughness: 0.28 });
const darkWood = () => mat('#5a1a10', { roughness: 0.5 });

// ---------------------------------------------------------------- texture
function woodTex(base = '#7a2418') {
  return canvasTex(256, 256, (x, w) => {
    x.fillStyle = base; x.fillRect(0, 0, w, w);
    for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(25,6,3,${0.06 + Math.random() * 0.12})`; x.lineWidth = 1 + Math.random() * 2; x.beginPath(); const xx = Math.random() * w; x.moveTo(xx, 0); x.bezierCurveTo(xx + Math.random() * 8 - 4, 90, xx + Math.random() * 8 - 4, 170, xx + Math.random() * 6 - 3, w); x.stroke(); }
    for (let i = 0; i < 4; i++) { x.fillStyle = 'rgba(20,4,2,.55)'; x.fillRect(i * 64, 0, 3, w); x.fillStyle = 'rgba(255,200,160,.08)'; x.fillRect(i * 64 + 3, 0, 2, w); }
  });
}
/** Tranh kính dân gian tự vẽ: nền kem, người, cờ, mây, viền xanh đỏ. */
function folkPanel(seed, red) {
  let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return canvasTex(256, 200, (x, w, h) => {
    if (red) {
      x.fillStyle = '#b3201a'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#e8c55a'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = "800 64px 'Baloo 2', serif"; x.fillText('HỦ', w / 2, h * 0.36); x.fillText('TIẾU', w / 2, h * 0.72);
      x.strokeStyle = '#e8c55a'; x.lineWidth = 5; x.strokeRect(10, 10, w - 20, h - 20);
      return;
    }
    x.fillStyle = '#efe4c8'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#9fc3d6'; x.fillRect(0, 0, w, h * 0.35);
    for (let i = 0; i < 4; i++) { x.fillStyle = 'rgba(255,255,255,.8)'; x.beginPath(); x.ellipse(r() * w, r() * h * 0.3, 24, 9, 0, 0, 7); x.fill(); }
    x.fillStyle = '#c9a55a'; x.fillRect(0, h * 0.72, w, h * 0.28);
    for (let i = 0; i < 5; i++) { // người vẽ kiểu tranh dân gian
      const px = 25 + i * 50 + r() * 10, py = h * 0.48 + r() * 20;
      x.fillStyle = ['#2e5aa8', '#b3261e', '#2f7a4a', '#d08a2a', '#6a3d8a'][(i + seed) % 5];
      x.beginPath(); x.moveTo(px - 13, py + 50); x.lineTo(px + 13, py + 50); x.lineTo(px + 7, py); x.lineTo(px - 7, py); x.fill();
      x.fillStyle = '#f2d2b0'; x.beginPath(); x.arc(px, py - 8, 8, 0, 7); x.fill();
      x.fillStyle = '#1b1b1b'; x.beginPath(); x.arc(px, py - 11, 8, Math.PI, 0); x.fill();
      if (r() < 0.5) { x.strokeStyle = '#7a4a20'; x.lineWidth = 3; x.beginPath(); x.moveTo(px + 10, py + 5); x.lineTo(px + 22, py - 30); x.stroke(); x.fillStyle = '#d32f2f'; x.fillRect(px + 22, py - 30, 16, 10); }
    }
    x.strokeStyle = '#2b4f8c'; x.lineWidth = 8; x.strokeRect(4, 4, w - 8, h - 8);
    x.strokeStyle = '#b3201a'; x.lineWidth = 3; x.strokeRect(12, 12, w - 24, h - 24);
  });
}
function plateTex(text, sub, bg, fg, w = 256, h = 128, border = true) {
  return canvasTex(w, h, (x) => {
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    if (border) { x.strokeStyle = fg; x.lineWidth = Math.max(4, h * 0.05); x.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h - h * 0.16); }
    x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (sub) { x.font = `600 ${h * 0.22}px Roboto, sans-serif`; x.fillText(sub, w / 2, h * 0.32); x.font = `800 ${h * 0.34}px Roboto, sans-serif`; x.fillText(text, w / 2, h * 0.66); }
    else { x.font = `800 ${h * 0.5}px 'Baloo 2', Roboto, sans-serif`; x.fillText(text, w / 2, h * 0.54); }
  });
}
function menuTex() {
  return canvasTex(200, 280, (x, w, h) => {
    x.fillStyle = '#f7f5ee'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#b3261e'; x.font = "800 26px 'Baloo 2', sans-serif"; x.textAlign = 'center'; x.fillText('THỰC ĐƠN', w / 2, 34);
    x.textAlign = 'left'; x.fillStyle = '#333'; x.font = '15px Roboto, sans-serif';
    ['HT Nam Vang  45k', 'HT bò viên   40k', 'HT xương    40k', 'Mì hoành thánh 40k', 'Thêm trứng  5k', 'Trà đá      2k'].forEach((t, i) => x.fillText(t, 16, 70 + i * 32));
  });
}

// ---------------------------------------------------------------- mặt tiền nhà
/** Mặt tiền có ô cửa chứa xe hủ tiếu. front: z mặt tường; back: z tường lùi. */
export function buildFacade(scene, W, { front = -2.0, back = -3.4, opening = 1.3, openH = 2.55, x0 = -2.95, x1 = 3.05, height = 3.0 } = {}) {
  const grp = new THREE.Group(); scene.add(grp);
  const grout = mat('#c9c2b4', { roughness: 0.9 });
  const plaster = mat('#ece6da', { roughness: 0.85 });
  // khối tường (ron) phía sau gạch
  add(grp, new THREE.BoxGeometry(-opening - x0, height, front - back), grout, (x0 - opening) / 2, height / 2, (front + back) / 2);
  add(grp, new THREE.BoxGeometry(x1 - opening, height, front - back), grout, (x1 + opening) / 2, height / 2, (front + back) / 2);
  add(grp, new THREE.BoxGeometry(opening * 2, height - openH, front - back), grout, 0, (height + openH) / 2, (front + back) / 2);
  // lòng ô cửa: tường trát trắng + trần
  [-1, 1].forEach((s) => add(grp, new THREE.BoxGeometry(0.02, openH, front - back), plaster, s * (opening - 0.01), openH / 2, (front + back) / 2, false));
  add(grp, new THREE.BoxGeometry(opening * 2, 0.02, front - back), plaster, 0, openH - 0.01, (front + back) / 2, false);
  // gạch men nổi khối (InstancedMesh)
  const T = 0.45, tg = rbox(0.41, 0.41, 0.09, 0.045, 3); // gạch to, bo phồng như ảnh mẫu
  const tm = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3, metalness: 0 });
  const pos = [], cols = [];
  for (let x = -opening - T / 2; x > x0; x -= T) cols.push(x);
  for (let x = opening + T / 2; x < x1; x += T) cols.push(x);
  for (let x = -opening + T / 2; x < opening; x += T) cols.push([x]); // cột phía trên ô cửa
  for (let y = T / 2; y < height; y += T) {
    cols.forEach((c) => { if (Array.isArray(c)) { if (y > openH) pos.push([c[0], y, front + 0.03, 0]); } else pos.push([c, y, front + 0.03, 0]); });
    for (let z = front - T / 2; z > back; z -= T) pos.push([x1 + 0.03, y, z, 1]); // mặt bên phải
  }
  const inst = new THREE.InstancedMesh(tg, tm, pos.length); inst.castShadow = true; inst.receiveShadow = true;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qs = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2), one = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
  pos.forEach(([x, y, z, side], i) => {
    m4.compose(new THREE.Vector3(x, y, z), side ? qs : q, one); inst.setMatrixAt(i, m4);
    const v = 0.92 + Math.random() * 0.06; inst.setColorAt(i, c.setRGB(v, v * 0.98, v * 0.94));
  });
  grp.add(inst);
  // cột xanh bên trái
  const pillar = mat('#6f97bf', { roughness: 0.6 });
  add(grp, rbox(0.46, height + 0.15, front - back + 0.2, 0.04), pillar, x0 - 0.23, (height + 0.15) / 2, (front + back) / 2 + 0.1);
  // gờ mái xám xanh
  add(grp, rbox(x1 - x0 + 0.7, 0.24, front - back + 0.4, 0.06), mat('#a9bac6', { roughness: 0.55 }), (x0 + x1) / 2 - 0.12, height + 0.12, (front + back) / 2 + 0.05);
  // bậc gạch đỏ dưới xe
  const rt = rbox(0.28, 0.06, 0.28, 0.02, 2), rm = mat('#b3412c', { roughness: 0.45 }), rp = [];
  for (let x = -opening + 0.15; x < opening; x += 0.3) for (let z = back + 0.15; z < front + 0.32; z += 0.3) rp.push([x, z]);
  const red = new THREE.InstancedMesh(rt, rm, rp.length); red.receiveShadow = true;
  rp.forEach(([x, z], i) => { m4.compose(new THREE.Vector3(x, 0.03, z), q, one); red.setMatrixAt(i, m4); }); grp.add(red);
  // đồng hồ điện + ống nước (trên cột xanh)
  const px = x0 - 0.23, pz = front + 0.14;
  add(grp, rbox(0.28, 0.34, 0.12, 0.03), mat('#e9c736', { roughness: 0.45 }), px, 2.05, pz);
  add(grp, new THREE.BoxGeometry(0.16, 0.1, 0.01), mat('#3b3b3b', { roughness: 0.3 }), px, 2.08, pz + 0.065, false);
  const pipe = (r, col, xo) => { const o = add(grp, new THREE.CylinderGeometry(r, r, 1.85, 12), mat(col, { roughness: 0.4, metalness: 0.2 }), px + xo, 0.93, pz + 0.02); return o; };
  pipe(0.03, '#d98a3a', 0.06); pipe(0.042, '#9ea3a8', -0.08);
  const bend = add(grp, new THREE.TorusGeometry(0.1, 0.042, 8, 12, Math.PI / 2), mat('#9ea3a8', { roughness: 0.4, metalness: 0.2 }), px - 0.18, 1.86, pz + 0.02); bend.rotation.z = 0;
  add(grp, new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12), mat('#7d8389'), px - 0.08, 1.0, pz + 0.02);
  // biển hiệu + 2 ô "Phúc" + số nhà + thực đơn
  const sign = add(grp, rbox(1.4, 0.34, 0.05, 0.02), [mat('#b3201a')][0], 0, openH + 0.22, front + 0.12);
  const face = add(grp, new THREE.PlaneGeometry(1.32, 0.28), new THREE.MeshStandardMaterial({ map: plateTex('HỦ TIẾU GÕ', null, '#b3201a', '#f0c94e', 512, 110), roughness: 0.5 }), 0, openH + 0.22, front + 0.148, false);
  face.userData.sign = 1; sign.userData.sign = 1;
  [-1, 1].forEach((s) => { const d = add(grp, rbox(0.3, 0.3, 0.04, 0.02), mat('#c62828'), s * 1.02, openH + 0.22, front + 0.11); d.rotation.z = Math.PI / 4; const f = add(grp, new THREE.PlaneGeometry(0.26, 0.26), new THREE.MeshStandardMaterial({ map: plateTex('Phúc', null, '#c62828', '#f0c94e', 128, 128, false) }), s * 1.02, openH + 0.22, front + 0.133, false); f.rotation.z = Math.PI / 4; });
  add(grp, rbox(0.46, 0.22, 0.04, 0.02), mat('#1f3f9a'), opening + 0.45, 2.25, front + 0.12);
  add(grp, new THREE.PlaneGeometry(0.42, 0.18), new THREE.MeshStandardMaterial({ map: plateTex('57/12', null, '#1f3f9a', '#ffffff', 256, 110) }), opening + 0.45, 2.25, front + 0.143, false);
  add(grp, new THREE.BoxGeometry(0.3, 0.42, 0.01), new THREE.MeshStandardMaterial({ map: menuTex(), roughness: 0.8 }), opening + 0.45, 1.7, front + 0.085, false);
  W.colliders.push({ x0: x0 - 0.5, x1: -opening, z0: -30, z1: front + 0.12 }, { x0: opening, x1: x1 + 0.1, z0: -30, z1: front + 0.08 });
  return grp;
}

// ---------------------------------------------------------------- xe hủ tiếu
export function buildCart(scene, W, Q) {
  const cart = new THREE.Group(); cart.position.set(0, 0, -2.25); scene.add(cart);
  const wt = woodTex(); wt.wrapS = wt.wrapT = THREE.RepeatWrapping;
  const woodM = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.45 });
  const dw = darkWood();
  // tủ dưới + ô ván + khung
  add(cart, rbox(2.0, 0.72, 0.8, 0.03), woodM, 0, 0.64, 0);
  for (let i = 0; i < 4; i++) add(cart, rbox(0.42, 0.52, 0.03, 0.012), woodM, -0.72 + i * 0.48, 0.64, 0.41);
  add(cart, rbox(2.06, 0.07, 0.86, 0.02), dw, 0, 0.27, 0);
  // bánh xe to + bánh nhỏ
  [[-0.72, 0.45], [0.72, 0.45]].forEach(([x, z]) => {
    const w = add(cart, new THREE.TorusGeometry(0.19, 0.07, 12, 28), mat('#151515', { roughness: 0.85 }), x, 0.26, z); w.rotation.y = 0;
    add(cart, new THREE.CylinderGeometry(0.12, 0.12, 0.05, 20), mat('#2a2a2a', { roughness: 0.6 }), x, 0.26, z).rotation.x = Math.PI / 2;
    add(cart, new THREE.CylinderGeometry(0.05, 0.05, 0.08, 16), steel(), x, 0.26, z).rotation.x = Math.PI / 2;
  });
  // mặt inox (dày, nhô ra trước)
  add(cart, rbox(2.16, 0.06, 1.0, 0.025), steel(), 0, 1.02, 0.06);
  // tay đẩy inox bên phải
  const h1 = add(cart, new THREE.CylinderGeometry(0.025, 0.025, 0.5, 10), steel(), 1.2, 0.85, 0.2); h1.rotation.z = Math.PI / 2;
  const h2 = add(cart, new THREE.CylinderGeometry(0.03, 0.03, 0.3, 10), mat('#7a2418'), 1.42, 0.85, 0.2); h2.rotation.x = Math.PI / 2;
  // khung tủ kính
  const postX = [-1.0, -0.34, 0.34, 1.0];
  postX.forEach((x) => { add(cart, rbox(0.05, 1.2, 0.05, 0.012), dw, x, 1.65, 0.42); add(cart, rbox(0.05, 1.2, 0.05, 0.012), dw, x, 1.65, -0.38); });
  [-1.0, 1.0].forEach((x) => add(cart, rbox(0.05, 1.2, 0.05, 0.012), dw, x, 1.65, 0.02));
  // tranh kính mặt trước (dải trên) có viền lượn sóng phía dưới
  [[-0.67, 11, false], [0, 0, true], [0.67, 29, false]].forEach(([x, seed, red]) => {
    const t = folkPanel(seed + 3, red);
    add(cart, new THREE.PlaneGeometry(0.62, 0.48), new THREE.MeshStandardMaterial({ map: t, roughness: 0.25, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.12, side: THREE.DoubleSide }), x, 1.95, 0.43, false);
  });
  // tranh kính mặt sau + hai bên
  [[-0.67, 5], [0, 17], [0.67, 41]].forEach(([x, seed]) => { const t = folkPanel(seed); add(cart, new THREE.PlaneGeometry(0.62, 0.95), new THREE.MeshStandardMaterial({ map: t, roughness: 0.3, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.1 }), x, 1.72, -0.37, false); });
  [-1, 1].forEach((s) => { const t = folkPanel(s > 0 ? 61 : 71); const p = add(cart, new THREE.PlaneGeometry(0.78, 0.48), new THREE.MeshStandardMaterial({ map: t, roughness: 0.25, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.1, side: THREE.DoubleSide }), s * 1.01, 1.95, 0.02, false); p.rotation.y = Math.PI / 2; });
  const scallop = (w, depth, n) => { // diềm gỗ lượn sóng
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, -depth * 0.5);
    for (let i = n; i > 0; i--) { const xa = -w / 2 + i * w / n, xb = xa - w / n; s.quadraticCurveTo((xa + xb) / 2, -depth * 1.5, xb, -depth * 0.5); }
    s.lineTo(-w / 2, 0);
    return new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 8 });
  };
  const valM = mat('#6e1d12', { roughness: 0.45 });
  add(cart, scallop(2.04, 0.07, 9), valM, 0, 1.72, 0.42);              // dưới dải tranh trước
  const sv = (s) => { const o = add(cart, scallop(0.84, 0.07, 4), valM, s * 1.02, 1.72, 0.02); o.rotation.y = Math.PI / 2 * s; };
  sv(-1); sv(1);
  // mái gỗ + diềm lượn sóng sâu
  add(cart, rbox(2.28, 0.09, 1.16, 0.03), new THREE.MeshStandardMaterial({ map: wt, roughness: 0.45, color: '#c25a48' }), 0, 2.3, 0.04);
  add(cart, scallop(2.28, 0.1, 8), valM, 0, 2.27, 0.6);
  [-1, 1].forEach((s) => { const o = add(cart, scallop(1.14, 0.1, 4), valM, s * 1.13, 2.27, 0.03); o.rotation.y = Math.PI / 2 * s; });
  // đồ trên mặt inox: nồi nhôm nắp vòm, chén gỗ, chai nước tương/dầu, chồng tô trắng
  const al = mat('#d9dce0', { metalness: 0.7, roughness: 0.3 });
  add(cart, new THREE.CylinderGeometry(0.28, 0.26, 0.36, 32), al, -0.6, 1.23, 0.0);
  const lid = add(cart, new THREE.SphereGeometry(0.29, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2.6), al, -0.6, 1.36, 0.0); lid.scale.y = 0.7;
  add(cart, new THREE.SphereGeometry(0.04, 12, 8), mat('#2a2a2a'), -0.6, 1.53, 0.0);
  const woodBowl = mat('#b07a45', { roughness: 0.55 });
  [[-0.15, 0.22], [0.08, 0.28], [-0.05, 0.02]].forEach(([x, z]) => { const b = add(cart, new THREE.SphereGeometry(0.085, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), woodBowl, x, 1.13, z); b.material.side = THREE.DoubleSide; add(cart, new THREE.CircleGeometry(0.075, 16).rotateX(-Math.PI / 2), mat('#c9853a', { roughness: 0.3 }), x, 1.1, z, false); });
  const btl = (x, z, h, c, cap) => { add(cart, new THREE.CylinderGeometry(0.035, 0.04, h, 14), mat(c, { roughness: 0.2 }), x, 1.05 + h / 2, z); add(cart, new THREE.CylinderGeometry(0.018, 0.03, 0.06, 10), mat(c, { roughness: 0.2 }), x, 1.08 + h, z); add(cart, new THREE.CylinderGeometry(0.02, 0.02, 0.03, 10), mat(cap), x, 1.12 + h, z); };
  btl(0.22, 0.05, 0.2, '#2b1a10', '#c0392b'); btl(0.33, 0.12, 0.17, '#d9a62b', '#1b1b1b'); btl(0.27, -0.12, 0.16, '#b72d1e', '#e8e8e8');
  for (let k = 0; k < 3; k++) for (let i = 0; i < (k === 1 ? 9 : 7); i++) { const b = makeBowl(); b.scale.setScalar(1.05); b.position.set(0.55 + k * 0.22, 1.05 + i * 0.045, -0.1 + (k === 1 ? 0.12 : 0)); cart.add(b); }
  const sample = makeBowl(); setBowlFill(sample, { noodle: 'hu', broth: 0.9, items: ['tom', 'thit'], herbs: ['hanh'] }); sample.position.set(0.05, 1.05, -0.2); cart.add(sample);
  // ống đũa + khay topping nhỏ
  add(cart, new THREE.CylinderGeometry(0.045, 0.045, 0.14, 14), steel(), 0.92, 1.12, 0.3);
  for (let i = 0; i < 9; i++) add(cart, new THREE.CylinderGeometry(0.005, 0.005, 0.28, 4), mat('#d0782f'), 0.9 + (i % 3) * 0.02, 1.2, 0.29 + (i % 2) * 0.03);
  [['#f08a5d', -0.3], ['#b5654a', -0.15], ['#3fa34d', 0.0]].forEach(([c, x]) => { add(cart, rbox(0.13, 0.03, 0.11, 0.01), steel(), x, 1.065, 0.38, false); for (let i = 0; i < 4; i++) { const o = add(cart, new THREE.SphereGeometry(0.02, 8, 6), mat(c), x + (i % 2 - 0.5) * 0.05, 1.085, 0.38 + (i < 2 ? -0.025 : 0.025), false); o.scale.y = 0.6; } });
  W.potWorld = new THREE.Vector3(-0.6, 1.45, -2.25);
  W.cartFront = new THREE.Vector3(0, 0, -1.3);
  W.colliders.push({ x0: -1.45, x1: 1.5, z0: -3.5, z1: -1.7 }); // xe + cả lòng ô cửa phía sau (không có khe kẹt)
  return cart;
}

// ---------------------------------------------------------------- bàn + ghế
export function makeStool() {
  const g = new THREE.Group();
  const m = mat('#d8321f', { roughness: 0.42 });
  // mặt ghế vuông bo góc có lỗ tròn
  const s = new THREE.Shape(); const a = 0.16, r = 0.05;
  s.moveTo(-a + r, -a); s.lineTo(a - r, -a); s.quadraticCurveTo(a, -a, a, -a + r); s.lineTo(a, a - r); s.quadraticCurveTo(a, a, a - r, a); s.lineTo(-a + r, a); s.quadraticCurveTo(-a, a, -a, a - r); s.lineTo(-a, -a + r); s.quadraticCurveTo(-a, -a, -a + r, -a);
  const hole = new THREE.Path(); hole.absarc(0, 0, 0.025, 0, Math.PI * 2, true); s.holes.push(hole);
  const top = add(g, G('stoolTop', () => new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2, curveSegments: 6 }).rotateX(-Math.PI / 2)), m, 0, 0.42, 0);
  top.castShadow = true;
  // váy ghế + 4 chân xoè
  [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([dx, dz]) => { const sk = add(g, G('skirt', () => new THREE.BoxGeometry(0.3, 0.07, 0.02)), m, dx * 0.15, 0.39, dz * 0.15); sk.rotation.y = dx ? Math.PI / 2 : 0; });
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dx, dz]) => {
    const l = add(g, G('sleg', () => new THREE.BoxGeometry(0.06, 0.4, 0.06)), m, dx * 0.165, 0.2, dz * 0.165);
    l.rotation.z = -dx * 0.12; l.rotation.x = dz * 0.12;
  });
  return g;
}
export function buildTable(g) {
  const st = steel(), blk = mat('#1d1d1f', { roughness: 0.4, metalness: 0.4 });
  add(g, rbox(1.2, 0.035, 0.74, 0.015), st, 0, 0.74, 0);
  add(g, rbox(1.16, 0.05, 0.7, 0.01), mat('#b8bcc2', { metalness: 0.6, roughness: 0.35 }), 0, 0.71, 0, false);
  // chân xếp chữ X ở hai đầu
  [-0.48, 0.48].forEach((x) => {
    [1, -1].forEach((s) => { const l = add(g, G('xleg', () => new THREE.CylinderGeometry(0.018, 0.018, 0.92, 8)), blk, x, 0.36, 0); l.rotation.x = s * 0.62; });
    const foot = add(g, G('xfoot', () => new THREE.CylinderGeometry(0.02, 0.02, 0.62, 8)), blk, x, 0.03, 0); foot.rotation.x = Math.PI / 2;
  });
  const bar = add(g, G('xbar', () => new THREE.CylinderGeometry(0.015, 0.015, 0.96, 8)), blk, 0, 0.36, 0); bar.rotation.z = Math.PI / 2;
  // đồ trên bàn: hộp giấy vàng, ống đũa, khay gia vị, ly trà, chén nước chấm
  add(g, rbox(0.16, 0.1, 0.12, 0.015), mat('#f2d14b', { roughness: 0.5 }), -0.42, 0.81, -0.2);
  add(g, new THREE.BoxGeometry(0.05, 0.02, 0.005), mat('#ffffff'), -0.42, 0.87, -0.2, false);
  add(g, new THREE.CylinderGeometry(0.045, 0.04, 0.14, 14), st, -0.22, 0.83, -0.24);
  for (let i = 0; i < 8; i++) add(g, new THREE.CylinderGeometry(0.005, 0.005, 0.27, 4), mat('#e07a2c'), -0.235 + (i % 3) * 0.015, 0.93, -0.25 + (i % 2) * 0.02, false);
  add(g, rbox(0.28, 0.03, 0.14, 0.01), mat('#b07a45', { roughness: 0.55 }), 0.3, 0.775, -0.24);
  [['#2b1a10', 0.22], ['#b72d1e', 0.31], ['#d9a62b', 0.39]].forEach(([c, x]) => add(g, new THREE.CylinderGeometry(0.025, 0.03, 0.12, 12), mat(c, { roughness: 0.2 }), x, 0.85, -0.24));
  add(g, new THREE.CylinderGeometry(0.035, 0.03, 0.09, 14, 1, true), new THREE.MeshStandardMaterial({ color: '#e8d9a0', transparent: true, opacity: 0.55, roughness: 0.1, side: THREE.DoubleSide }), 0.12, 0.8, 0.12, false);
  add(g, new THREE.CircleGeometry(0.032, 14).rotateX(-Math.PI / 2), mat('#b8862a', { roughness: 0.2 }), 0.12, 0.78, 0.12, false);
  // sọt rác nhựa xanh dưới bàn
  const bt = canvasTex(64, 64, (x) => { x.fillStyle = '#2f5fb8'; x.fillRect(0, 0, 64, 64); x.fillStyle = 'rgba(10,20,60,.65)'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) x.fillRect(i * 8 + 2, j * 8 + 2, 4, 4); });
  bt.wrapS = bt.wrapT = THREE.RepeatWrapping; bt.repeat.set(4, 2);
  const bin = add(g, new THREE.CylinderGeometry(0.14, 0.11, 0.26, 20, 1, true), new THREE.MeshStandardMaterial({ map: bt, roughness: 0.6, side: THREE.DoubleSide }), 0.15, 0.13, -0.05);
  bin.receiveShadow = true;
}

// ---------------------------------------------------------------- xe Vespa vàng
export function makeVespa(color = '#f4d35e') {
  const g = new THREE.Group();
  const body = mat(color, { roughness: 0.3 }), dark = mat('#161616', { roughness: 0.8 }), chrome = mat('#d8d8d8', { metalness: 0.8, roughness: 0.25 });
  const S = (r, sx, sy, sz, m, x, y, z) => { const o = add(g, new THREE.SphereGeometry(r, 32, 20), m, x, y, z); o.scale.set(sx, sy, sz); return o; };
  S(0.38, 0.95, 0.78, 1.2, body, 0, 0.47, -0.32);                           // thân sau bầu tròn
  add(g, rbox(0.4, 0.1, 0.62, 0.04), body, 0, 0.27, 0.18);                  // sàn để chân
  const seat = add(g, new THREE.CapsuleGeometry(0.15, 0.42, 8, 16), mat('#d98b4e', { roughness: 0.55 }), 0, 0.86, -0.3); seat.rotation.x = Math.PI / 2; seat.scale.set(1.15, 1, 0.75);
  const shield = add(g, new THREE.CylinderGeometry(0.3, 0.36, 0.9, 28, 1, false, -1.35, 2.7), mat(color, { roughness: 0.3, side: THREE.DoubleSide }), 0, 0.68, 0.36); shield.rotation.x = -0.16;
  S(0.2, 1.4, 1.2, 0.9, body, 0, 1.08, 0.5);                                // đầu xe tròn ôm cổ lái
  S(0.26, 1, 0.8, 1.2, body, 0, 0.34, 0.66);                                // chắn bùn trước
  add(g, new THREE.CylinderGeometry(0.035, 0.035, 0.6, 10), body, 0, 0.95, 0.56).rotation.x = -0.2;
  const bar = add(g, new THREE.CapsuleGeometry(0.03, 0.62, 4, 8), chrome, 0, 1.24, 0.52); bar.rotation.z = Math.PI / 2;
  [-1, 1].forEach((s) => add(g, new THREE.CapsuleGeometry(0.03, 0.08, 4, 8), dark, s * 0.36, 1.24, 0.52).rotation.z = Math.PI / 2);
  const lamp = add(g, new THREE.CylinderGeometry(0.15, 0.15, 0.1, 28), body, 0, 1.24, 0.62); lamp.rotation.x = Math.PI / 2;
  add(g, new THREE.CylinderGeometry(0.16, 0.16, 0.03, 28), dark, 0, 1.24, 0.68).rotation.x = Math.PI / 2;
  add(g, new THREE.CircleGeometry(0.125, 28), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff6da', emissiveIntensity: 0.15, roughness: 0.1 }), 0, 1.24, 0.697, false);
  [[0.66], [-0.55]].forEach(([z]) => { const w = add(g, new THREE.TorusGeometry(0.13, 0.065, 12, 24), dark, 0, 0.18, z); w.rotation.y = Math.PI / 2; add(g, new THREE.CylinderGeometry(0.07, 0.07, 0.1, 16), chrome, 0, 0.18, z).rotation.z = Math.PI / 2; });
  add(g, new THREE.CylinderGeometry(0.02, 0.02, 0.28, 8), dark, 0.12, 0.14, 0.0).rotation.z = 0.5; // chân chống
  return g;
}

// ---------------------------------------------------------------- cột biển tên đường
export function makeSignPole() {
  const g = new THREE.Group();
  for (let i = 0; i < 8; i++) add(g, new THREE.CylinderGeometry(0.065, 0.065, 0.37, 16), mat(i % 2 ? '#f4f2ee' : '#c9302a', { roughness: 0.45 }), 0, 0.185 + i * 0.37, 0);
  add(g, rbox(0.16, 0.08, 0.16, 0.03), mat('#f4f2ee'), 0, 3.0, 0);
  add(g, rbox(0.22, 0.06, 0.22, 0.02), mat('#5a5856'), 0, 0.03, 0);
  const plate = (w, h, text, sub) => {
    const p = new THREE.Group();
    add(p, rbox(w, h, 0.035, 0.012), mat('#1f3f9a', { roughness: 0.4 }), 0, 0, 0);
    const t = plateTex(text, sub, '#1f3f9a', '#ffffff', 256, Math.round(256 * h / w));
    [1, -1].forEach((s) => { const f = add(p, new THREE.PlaneGeometry(w - 0.02, h - 0.02), new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 }), 0, 0, s * 0.019, false); if (s < 0) f.rotation.y = Math.PI; });
    return p;
  };
  const s1 = plate(0.62, 0.26, 'PASTEUR', 'ĐƯỜNG'); s1.position.set(-0.36, 2.45, 0); g.add(s1);
  const s2 = plate(0.5, 0.2, 'LÝ TỰ TRỌNG', 'ĐƯỜNG'); s2.rotation.y = Math.PI / 2; s2.position.set(0, 2.78, -0.3); g.add(s2);
  return g;
}

// ---------------------------------------------------------------- nền diorama
export function buildBase(scene) {
  const g = new THREE.Group(); scene.add(g);
  add(g, rbox(8.2, 0.5, 6.3, 0.08), mat('#5a5a5c', { roughness: 0.85 }), 0.7, -0.255, -0.5);
  return g;
}
/** Viên đá lát xám rời rạc trên vỉa hè (như ảnh mẫu). */
export function scatterPavers(scene, rnd) {
  const geo = rbox(0.32, 0.04, 0.22, 0.015, 2), m = mat('#bdbab4', { roughness: 0.8 });
  const pts = [];
  for (let i = 0; i < 26; i++) { const x = -3.5 + rnd() * 7.8, z = -1.7 + rnd() * 4.2; if (Math.abs(x) < 1.6 && z < -1.2) continue; pts.push([x, z, rnd() * 0.3 - 0.15]); pts.push([x + 0.35, z + (rnd() - 0.5) * 0.05, rnd() * 0.3 - 0.15]); }
  const inst = new THREE.InstancedMesh(geo, m, pts.length); inst.receiveShadow = true;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  pts.forEach(([x, z, r], i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r); m4.compose(new THREE.Vector3(x, 0.012, z), q, one); inst.setMatrixAt(i, m4); });
  scene.add(inst);
  return inst;
}
