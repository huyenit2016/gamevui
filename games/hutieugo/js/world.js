// Cảnh đường phố Sài Gòn ban đêm: dãy nhà phố, xe hủ tiếu gõ, bàn ghế vỉa hè, xe máy, đèn đường, dây điện.
// Toàn bộ hình khối + texture vẽ bằng code (canvas), không tải tài sản ngoài.
import * as THREE from 'three';
import { mat, makeBowl } from './char.js';

const SR = THREE.SRGBColorSpace;
function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = SR; t.anisotropy = 4;
  return t;
}
const rnd = (() => { let s = 12345; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();

// ---------------------------------------------------------------- texture
const TEX = {};
function tiles() { // gạch men trắng ngà, ron xám
  return TEX.tiles || (TEX.tiles = canvas(256, 256, (x, w) => {
    x.fillStyle = '#b9b2a4'; x.fillRect(0, 0, w, w);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const v = 236 - rnd() * 14;
      const g = x.createLinearGradient(i * 64, j * 64, i * 64 + 64, j * 64 + 64);
      g.addColorStop(0, `rgb(${v + 6},${v + 3},${v - 8})`); g.addColorStop(1, `rgb(${v - 8},${v - 10},${v - 18})`);
      x.fillStyle = g; x.fillRect(i * 64 + 3, j * 64 + 3, 58, 58);
      x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(i * 64 + 6, j * 64 + 6, 50, 3);
    }
  }));
}
function wood(c1 = '#7a2a1c', c2 = '#5a1d12') {
  const k = 'wood' + c1;
  return TEX[k] || (TEX[k] = canvas(256, 256, (x, w) => {
    x.fillStyle = c1; x.fillRect(0, 0, w, w);
    for (let i = 0; i < 70; i++) { x.strokeStyle = `rgba(30,8,4,${0.08 + rnd() * 0.12})`; x.lineWidth = 1 + rnd() * 2; x.beginPath(); const y = rnd() * w; x.moveTo(0, y); x.bezierCurveTo(80, y + rnd() * 10 - 5, 170, y + rnd() * 10 - 5, w, y + rnd() * 6 - 3); x.stroke(); }
    x.fillStyle = c2; for (let i = 0; i < 4; i++) x.fillRect(0, i * 64, w, 3);
  }));
}
function painted(seed) { // tranh kính vẽ tay trên tủ xe hủ tiếu: núi, sông, thuyền, mây (tự vẽ)
  return canvas(256, 192, (x, w, h) => {
    const r = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    const sky = x.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#f4e3b5'); sky.addColorStop(1, '#e9c27a');
    x.fillStyle = sky; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 3; i++) { x.fillStyle = ['#3d7a5a', '#2f6b8a', '#6b8f3d'][i]; x.beginPath(); x.moveTo(0, h * 0.7); for (let k = 0; k <= 8; k++) x.lineTo(k * w / 8, h * (0.35 + r() * 0.3) + i * 18); x.lineTo(w, h); x.lineTo(0, h); x.fill(); }
    x.fillStyle = '#3a6fb0'; x.fillRect(0, h * 0.78, w, h * 0.22);
    x.fillStyle = '#8b3a1a'; x.beginPath(); x.moveTo(w * 0.3, h * 0.8); x.lineTo(w * 0.6, h * 0.8); x.lineTo(w * 0.55, h * 0.88); x.lineTo(w * 0.35, h * 0.88); x.fill();
    x.fillStyle = '#f2f2e6'; x.beginPath(); x.moveTo(w * 0.45, h * 0.8); x.lineTo(w * 0.45, h * 0.55); x.lineTo(w * 0.58, h * 0.78); x.fill();
    x.fillStyle = '#c0392b'; x.beginPath(); x.arc(w * 0.8, h * 0.2, 16, 0, 7); x.fill();
    x.strokeStyle = '#2a1a10'; x.lineWidth = 6; x.strokeRect(3, 3, w - 6, h - 6);
    x.strokeStyle = '#d4a53a'; x.lineWidth = 2; x.strokeRect(9, 9, w - 18, h - 18);
  });
}
function signTex(text, sub, bg = '#b3261e', fg = '#ffd76a', w = 512, h = 128) {
  return canvas(w, h, (x) => {
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    x.strokeStyle = fg; x.lineWidth = 6; x.strokeRect(8, 8, w - 16, h - 16);
    x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `800 ${sub ? h * 0.42 : h * 0.55}px 'Baloo 2', 'Roboto', sans-serif`;
    x.fillText(text, w / 2, sub ? h * 0.4 : h / 2);
    if (sub) { x.font = `600 ${h * 0.2}px 'Roboto', sans-serif`; x.fillText(sub, w / 2, h * 0.78); }
  });
}
function streetSign() {
  return canvas(256, 96, (x, w, h) => {
    x.fillStyle = '#1f3f9a'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#fff'; x.lineWidth = 4; x.strokeRect(6, 6, w - 12, h - 12);
    x.fillStyle = '#fff'; x.textAlign = 'center';
    x.font = "600 20px 'Roboto', sans-serif"; x.fillText('ĐƯỜNG', w / 2, 34);
    x.font = "800 34px 'Roboto', sans-serif"; x.fillText('PASTEUR', w / 2, 72);
  });
}
function shutter() {
  return TEX.shut || (TEX.shut = canvas(128, 256, (x, w, h) => {
    for (let y = 0; y < h; y += 8) { const v = 120 + (y % 16 ? 10 : -10); x.fillStyle = `rgb(${v},${v + 4},${v + 8})`; x.fillRect(0, y, w, 8); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, y + 7, w, 1); }
    for (let i = 0; i < 18; i++) { x.fillStyle = `rgba(90,60,40,${rnd() * 0.15})`; x.fillRect(rnd() * w, rnd() * h, 20 + rnd() * 30, 3 + rnd() * 20); }
  }));
}
function asphalt() {
  return TEX.asp || (TEX.asp = (() => {
    const t = canvas(512, 512, (x, w) => {
      x.fillStyle = '#2a2c30'; x.fillRect(0, 0, w, w);
      for (let i = 0; i < 6000; i++) { const v = 30 + rnd() * 40; x.fillStyle = `rgba(${v},${v},${v + 4},.5)`; x.fillRect(rnd() * w, rnd() * w, 2, 2); }
      for (let i = 0; i < 6; i++) { x.fillStyle = 'rgba(10,12,16,.35)'; x.beginPath(); x.ellipse(rnd() * w, rnd() * w, 40 + rnd() * 60, 15 + rnd() * 25, rnd() * 3, 0, 7); x.fill(); }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 2); return t;
  })());
}
function pavers() {
  return TEX.pav || (TEX.pav = (() => {
    const t = canvas(256, 256, (x, w) => {
      x.fillStyle = '#3c3a38'; x.fillRect(0, 0, w, w);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 92 + rnd() * 26; x.fillStyle = `rgb(${v},${v - 4},${v - 10})`; x.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 3.4); return t;
  })());
}
function windowsTex(seed) {
  return canvas(256, 512, (x, w, h) => {
    let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    x.fillStyle = '#141a26'; x.fillRect(0, 0, w, h);
    for (let j = 0; j < 12; j++) for (let i = 0; i < 4; i++) {
      const on = r() < 0.45; x.fillStyle = on ? (r() < 0.5 ? '#ffd58a' : '#bfe0ff') : '#1d2433';
      x.globalAlpha = on ? 0.6 + r() * 0.4 : 1; x.fillRect(16 + i * 60, 20 + j * 40, 36, 24); x.globalAlpha = 1;
    }
  });
}
function glowTex() {
  return TEX.glow || (TEX.glow = canvas(128, 128, (x, w) => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, w);
  }));
}

// ---------------------------------------------------------------- hình phụ trợ
function box(parent, w, h, d, m, x, y, z, cast = true) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o;
}
function cyl(parent, rt, rb, h, m, x, y, z, seg = 20) {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
}
const steel = () => mat('#d5d8dd', { metalness: 0.6, roughness: 0.32 });
const redPlastic = () => mat('#d8281f', { roughness: 0.45 });

// ---------------------------------------------------------------- dựng cảnh
export function buildWorld(scene, Q) {
  const W = { colliders: [], seats: [], tables: [], movers: [], steam: null, lamps: [], anchors: {} };
  scene.background = new THREE.Color('#0b1020');
  scene.fog = new THREE.Fog('#0b1020', 14, 38);
  W.farMats = []; W.sky = makeSky(scene);

  // ---- mặt đất
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 6.8), new THREE.MeshStandardMaterial({ map: pavers(), roughness: 0.85 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -0.6); ground.receiveShadow = true; scene.add(ground);
  const curb = box(scene, 40, 0.16, 0.25, mat('#8d8a84', { roughness: 0.8 }), 0, 0.03, 2.82, false);
  curb.position.y = 0.0;
  const road = new THREE.Mesh(new THREE.PlaneGeometry(60, 8), new THREE.MeshStandardMaterial({ map: asphalt(), roughness: 0.45, metalness: 0.15, color: '#9aa0aa' }));
  road.rotation.x = -Math.PI / 2; road.position.set(0, -0.08, 6.9); road.receiveShadow = true; scene.add(road);
  for (let i = -14; i <= 14; i++) { const d = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.12), mat('#e9e4d0', { roughness: 0.6 })); d.rotation.x = -Math.PI / 2; d.position.set(i * 2.2, -0.07, 6.9); scene.add(d); }
  const farWalk = new THREE.Mesh(new THREE.PlaneGeometry(60, 3), mat('#3a3836')); farWalk.rotation.x = -Math.PI / 2; farWalk.position.set(0, 0, 12.4); scene.add(farWalk);
  W.colliders.push({ x0: -30, x1: 30, z0: 2.7, z1: 30 }); // không cho xuống đường

  // ---- dãy nhà phía sau
  const wallZ = -3.4;
  // nhà chính: tường gạch men + cột xanh + gờ mái
  const tm = new THREE.MeshStandardMaterial({ map: tiles(), roughness: 0.35 });
  tm.map.wrapS = tm.map.wrapT = THREE.RepeatWrapping;
  const mkTiles = (w, h, x, y) => { const g = new THREE.PlaneGeometry(w, h); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 1.2, uv.getY(i) * h / 1.2); const o = new THREE.Mesh(g, tm); o.position.set(x, y, wallZ + 0.01); o.receiveShadow = true; scene.add(o); return o; };
  mkTiles(1.4, 3.0, -1.95, 1.5); mkTiles(1.4, 3.0, 1.95, 1.5); mkTiles(2.5, 0.75, 0, 2.62);
  box(scene, 0.35, 3.3, 0.5, mat('#5b86b0', { roughness: 0.6 }), -2.82, 1.65, wallZ + 0.1); // cột xanh
  box(scene, 6.2, 0.22, 0.75, mat('#9fb3c2', { roughness: 0.5 }), 0, 3.12, wallZ + 0.2); // gờ mái
  box(scene, 6.0, 0.08, 0.6, mat('#b8c8d4'), 0, 3.25, wallZ + 0.15);
  // cửa: lòng nhà sáng vàng ấm
  const door = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.25), new THREE.MeshStandardMaterial({ color: '#3b2516', emissive: '#ffb062', emissiveIntensity: 0.35, roughness: 1 }));
  door.position.set(0, 1.12, wallZ - 0.4); scene.add(door);
  box(scene, 2.6, 0.05, 0.4, mat('#6b4a32'), 0, 0.02, wallZ - 0.2, false);
  [-1, 1].forEach((s) => box(scene, 0.05, 2.25, 0.4, mat('#d9d2c4'), s * 1.25, 1.12, wallZ - 0.2, false));
  const inLight = new THREE.PointLight('#ffb06a', 6, 6, 1.6); inLight.position.set(0, 1.9, wallZ - 0.2); scene.add(inLight);
  // biển hiệu quán
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.42), new THREE.MeshStandardMaterial({ map: signTex('HỦ TIẾU GÕ', 'Nam Vang · Bò viên · Mì hoành thánh'), emissive: '#ffffff', emissiveMap: null, emissiveIntensity: 0.0, roughness: 0.6 }));
  sg.position.set(0, 2.62, wallZ + 0.03); scene.add(sg);
  [-1, 1].forEach((s) => { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), new THREE.MeshStandardMaterial({ map: signTex('Phúc', null, '#c62828', '#ffd76a', 128, 128) })); d.position.set(s * 1.3, 2.62, wallZ + 0.03); d.rotation.z = Math.PI / 4; scene.add(d); });
  // số nhà + đồng hồ điện + ống nước
  const num = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.2), new THREE.MeshStandardMaterial({ map: signTex('57/12', null, '#1f3f9a', '#ffffff', 256, 120) })); num.position.set(1.55, 2.25, wallZ + 0.03); scene.add(num);
  box(scene, 0.3, 0.36, 0.12, mat('#e2c23a', { roughness: 0.5 }), -2.25, 1.75, wallZ + 0.07);
  box(scene, 0.18, 0.08, 0.02, mat('#2a2a2a'), -2.25, 1.78, wallZ + 0.135);
  cyl(scene, 0.035, 0.035, 2.2, mat('#d07a2c'), -2.15, 0.6, wallZ + 0.09, 10);
  cyl(scene, 0.045, 0.045, 2.9, mat('#8c8f94', { metalness: 0.5, roughness: 0.4 }), -2.45, 1.4, wallZ + 0.1, 10);
  // tầng trên: ban công + cửa sổ sáng
  box(scene, 6.0, 2.6, 0.3, mat('#d8cdb5', { roughness: 0.9 }), 0, 4.6, wallZ - 0.6);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), new THREE.MeshStandardMaterial({ color: '#2a1d12', emissive: '#ffcf8a', emissiveIntensity: 0.55 })); win.position.set(-1.2, 4.6, wallZ - 0.44); scene.add(win);
  for (let i = 0; i < 9; i++) box(scene, 0.03, 0.8, 0.03, mat('#2b2b2b', { metalness: 0.6 }), -0.4 + i * 0.25, 3.75, wallZ + 0.12);
  box(scene, 2.4, 0.04, 0.05, mat('#2b2b2b'), 0.6, 4.15, wallZ + 0.12);
  // nhà bên trái: tạp hoá cửa cuốn kéo nửa
  const leftX = -6.6;
  box(scene, 7.2, 5.8, 0.4, mat('#c9b89a', { roughness: 0.9 }), leftX, 2.9, wallZ - 0.3);
  const sh1 = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.4), new THREE.MeshStandardMaterial({ map: shutter(), roughness: 0.6, metalness: 0.3 })); sh1.position.set(leftX, 2.45, wallZ - 0.08); scene.add(sh1);
  const shopIn = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.75), new THREE.MeshStandardMaterial({ color: '#2b3a32', emissive: '#d9f2e0', emissiveIntensity: 0.25 })); shopIn.position.set(leftX, 0.87, wallZ - 0.1); scene.add(shopIn);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) box(scene, 0.25 + rnd() * 0.2, 0.25, 0.25, mat(['#e74c3c', '#f1c40f', '#3498db', '#2ecc71', '#e67e22'][(i + j) % 5]), leftX - 2 + i * 1.3, 0.3 + j * 0.45, wallZ + 0.2, false);
  const neon = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.5), new THREE.MeshStandardMaterial({ map: signTex('TẠP HOÁ CÔ SÁU', null, '#0b2b1f', '#62ffb0', 512, 100), emissive: '#ffffff', emissiveMap: signTex('TẠP HOÁ CÔ SÁU', null, '#000000', '#62ffb0', 512, 100), emissiveIntensity: 1.4 }));
  neon.position.set(leftX, 3.45, wallZ - 0.08); scene.add(neon); W.neon = neon;
  const ng = new THREE.PointLight('#62ffb0', 3, 5, 1.8); ng.position.set(leftX, 3.0, wallZ + 0.6); scene.add(ng);
  // nhà bên phải: tường sơn xanh, cửa sắt, chậu cây
  const rightX = 6.6;
  box(scene, 7.2, 6.0, 0.4, mat('#4f7f8c', { roughness: 0.85 }), rightX, 3.0, wallZ - 0.3);
  const gate = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.3), mat('#2b3036', { metalness: 0.5, roughness: 0.5 })); gate.position.set(rightX - 0.5, 1.15, wallZ - 0.08); scene.add(gate);
  for (let i = 0; i < 12; i++) box(scene, 0.03, 2.3, 0.04, mat('#5d646c', { metalness: 0.6, roughness: 0.4 }), rightX - 1.6 + i * 0.2, 1.15, wallZ - 0.04, false);
  const winR = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.0), new THREE.MeshStandardMaterial({ color: '#1b2430', emissive: '#bfe0ff', emissiveIntensity: 0.25 })); winR.position.set(rightX + 2, 4.3, wallZ - 0.08); scene.add(winR);
  for (let i = 0; i < 3; i++) { const px = rightX + 1.6 + i * 0.6; cyl(scene, 0.17, 0.13, 0.32, mat('#a0522d'), px, 0.16, wallZ + 0.35, 14); const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 1), mat('#2e7d32', { roughness: 0.9, flatShading: true })); leaf.position.set(px, 0.55, wallZ + 0.35); leaf.castShadow = true; scene.add(leaf); }
  W.colliders.push({ x0: -30, x1: 30, z0: -30, z1: wallZ + 0.45 });
  // nhà cao tầng xa phía sau (bóng tối + cửa sổ sáng)
  for (let i = 0; i < 9; i++) {
    const h = 9 + rnd() * 12, w = 4 + rnd() * 3;
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: windowsTex(100 + i * 37), fog: true, color: '#9aa4b8' })); W.farMats.push(b.material);
    b.position.set(-22 + i * 5.5, h / 2, -12 - rnd() * 4); scene.add(b);
  }
  // dãy nhà bên kia đường
  for (let i = 0; i < 8; i++) {
    const h = 5 + rnd() * 4;
    const b = new THREE.Mesh(new THREE.PlaneGeometry(5.6, h), new THREE.MeshBasicMaterial({ map: windowsTex(900 + i * 11), color: '#7c8698' })); W.farMats.push(b.material);
    b.position.set(-21 + i * 6, h / 2, 14); b.rotation.y = Math.PI; scene.add(b);
  }

  // ---- dây điện chằng chịt
  const wireM = new THREE.LineBasicMaterial({ color: '#0a0a0a' });
  for (let k = 0; k < 9; k++) {
    const pts = []; const y0 = 4.4 + k * 0.08, sag = 0.4 + rnd() * 0.5, zz = 1.6 + rnd() * 0.5;
    for (let i = 0; i <= 30; i++) { const x = -20 + i * 40 / 30; const u = ((x + 20) % 10) / 10; pts.push(new THREE.Vector3(x, y0 - Math.sin(u * Math.PI) * sag, zz + (k % 3) * 0.05)); }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireM));
  }
  for (const px of [-10.4, 9.6]) { cyl(scene, 0.09, 0.12, 5.2, mat('#8d8f92', { roughness: 0.7 }), px, 2.6, 2.05, 10); W.colliders.push({ x0: px - 0.15, x1: px + 0.15, z0: 1.9, z1: 2.2 }); }

  // ---- đèn đường
  const lampX = -5.2;
  cyl(scene, 0.07, 0.1, 5.4, mat('#4a5058', { metalness: 0.6, roughness: 0.4 }), lampX, 2.7, 2.35, 12);
  const arm = box(scene, 1.6, 0.06, 0.06, mat('#4a5058', { metalness: 0.6 }), lampX + 0.75, 5.35, 2.35); arm.rotation.z = -0.08;
  const head = box(scene, 0.55, 0.12, 0.25, new THREE.MeshStandardMaterial({ color: '#ffe0a8', emissive: '#ffcc80', emissiveIntensity: 3 }), lampX + 1.45, 5.25, 2.35);
  const sl = new THREE.SpotLight('#ffcf8a', 60, 14, 0.75, 0.55, 1.4); sl.position.set(lampX + 1.45, 5.2, 2.35); sl.target.position.set(lampX + 1.6, 0, 1.6);
  sl.castShadow = Q.shadows && Q.level >= 2; sl.shadow.mapSize.set(1024, 1024); sl.shadow.bias = -0.0005;
  scene.add(sl, sl.target); W.colliders.push({ x0: lampX - 0.15, x1: lampX + 0.15, z0: 2.2, z1: 2.5 });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#ffcf8a', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); halo.position.copy(head.position); halo.scale.set(2.2, 2.2, 1); scene.add(halo);

  // ---- xe hủ tiếu gõ (trước cửa)
  const cart = new THREE.Group(); cart.position.set(0, 0, -2.25); scene.add(cart); W.cart = cart;
  const woodM = new THREE.MeshStandardMaterial({ map: wood(), roughness: 0.55 });
  box(cart, 1.9, 0.62, 0.78, woodM, 0, 0.52, 0);           // thân tủ dưới
  box(cart, 2.0, 0.05, 0.86, steel(), 0, 0.85, 0.02);       // mặt inox
  for (let i = 0; i < 3; i++) box(cart, 0.58, 0.48, 0.02, mat('#5e1e14', { roughness: 0.5 }), -0.62 + i * 0.62, 0.52, 0.4, false); // ô cửa tủ
  [[-0.7, 0.42], [0.7, 0.42]].forEach(([x]) => { const w = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 10, 24), mat('#1a1a1a', { roughness: 0.8 })); w.position.set(x, 0.22, 0.43); w.castShadow = true; cart.add(w); cyl(cart, 0.06, 0.06, 0.06, steel(), x, 0.22, 0.43).rotation.x = Math.PI / 2; });
  box(cart, 0.05, 0.05, 0.9, steel(), 1.1, 0.75, 0); // tay đẩy
  // tủ kính có tranh
  [-1, 0, 1].forEach((i) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.44), new THREE.MeshStandardMaterial({ map: painted(i * 91 + 300), roughness: 0.2, emissive: '#ffffff', emissiveMap: painted(i * 91 + 300), emissiveIntensity: 0.18 })); p.position.set(i * 0.62, 1.42, -0.34); cart.add(p); });
  [-0.95, -0.31, 0.31, 0.95].forEach((x) => box(cart, 0.04, 1.32, 0.04, mat('#5a1d12', { roughness: 0.5 }), x, 1.52, -0.33));
  [-0.95, 0.95].forEach((x) => box(cart, 0.04, 1.32, 0.04, mat('#5a1d12'), x, 1.52, 0.38));
  box(cart, 1.96, 0.04, 0.04, mat('#5a1d12'), 0, 1.66, -0.33);
  // mái che + diềm lượn sóng
  const roof = box(cart, 2.2, 0.06, 1.05, new THREE.MeshStandardMaterial({ map: wood('#8a2d1f'), roughness: 0.5 }), 0, 2.2, 0.02); roof.rotation.x = 0.06;
  const valShape = new THREE.Shape(); valShape.moveTo(-1.1, 0); valShape.lineTo(1.1, 0); valShape.lineTo(1.1, -0.12);
  for (let i = 10; i >= 0; i--) { const x = -1.1 + i * 0.22; valShape.quadraticCurveTo(x + 0.11, -0.26, x, -0.12); }
  const valM = new THREE.MeshStandardMaterial({ color: '#8f2416', roughness: 0.6, side: THREE.DoubleSide });
  const val = new THREE.Mesh(new THREE.ShapeGeometry(valShape), valM); val.position.set(0, 2.18, 0.56); cart.add(val);
  const valB = val.clone(); valB.position.z = -0.52; cart.add(valB);
  // bóng đèn treo + đèn sáng ấm có đổ bóng
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), new THREE.MeshStandardMaterial({ color: '#fff2c8', emissive: '#ffd27a', emissiveIntensity: 4 })); bulb.position.set(0, 2.02, 0.3); cart.add(bulb);
  const bh = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#ffcf80', transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending })); bh.scale.set(1.1, 1.1, 1); bulb.add(bh);
  const cl = new THREE.SpotLight('#ffc477', 38, 9, 1.05, 0.6, 1.3); cl.position.set(0, 2.0, 0.7); cl.target.position.set(0.8, 0, 2.6);
  cl.castShadow = Q.shadows; cl.shadow.mapSize.set(Q.level >= 2 ? 2048 : 1024, Q.level >= 2 ? 2048 : 1024); cl.shadow.bias = -0.0004; cl.shadow.radius = 4;
  cart.add(cl, cl.target); W.cartLight = cl;
  const fill = new THREE.PointLight('#ffb067', 5, 5, 1.6); fill.position.set(0, 1.6, 0.9); cart.add(fill);
  // nồi nước lèo + nồi nhỏ + chồng tô + chai lọ + ống đũa
  const pot = cyl(cart, 0.27, 0.25, 0.42, mat('#e1e4e8', { metalness: 0.55, roughness: 0.25 }), -0.55, 1.08, 0.02, 28);
  cyl(cart, 0.28, 0.28, 0.03, mat('#cfd3d8', { metalness: 0.55, roughness: 0.3 }), -0.55, 1.3, 0.02, 28);
  cyl(cart, 0.03, 0.03, 0.05, mat('#222'), -0.55, 1.33, 0.02, 8);
  cyl(cart, 0.17, 0.16, 0.24, mat('#e1e4e8', { metalness: 0.55, roughness: 0.28 }), -0.08, 0.99, -0.12, 24);
  for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) { const b = makeBowl(); b.position.set(0.42 + k * 0.28, 0.875 + i * 0.045, -0.12); cart.add(b); }
  [['#2b1a10', 0.16], ['#c0392b', 0.14], ['#e2b33a', 0.12], ['#3a2412', 0.15]].forEach(([c, h], i) => cyl(cart, 0.035, 0.04, h, mat(c, { roughness: 0.3 }), 0.12 + i * 0.09, 0.875 + h / 2, 0.22, 12));
  cyl(cart, 0.05, 0.05, 0.14, steel(), 0.85, 0.94, 0.24, 14);
  for (let i = 0; i < 8; i++) cyl(cart, 0.005, 0.005, 0.26, mat('#c9a26a'), 0.83 + (i % 3) * 0.02, 1.03, 0.22 + (i % 2) * 0.03, 4);
  // khay topping (để người chơi thấy nguyên liệu)
  const tray = [['#f08a5d', -0.25], ['#b5654a', -0.05], ['#6b4a3a', 0.15], ['#f3e6c8', 0.35], ['#3fa34d', 0.6], ['#f2f2dc', 0.8]];
  tray.forEach(([c, x]) => { box(cart, 0.17, 0.03, 0.14, steel(), x, 0.885, 0.26, false); for (let i = 0; i < 5; i++) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), mat(c)); o.position.set(x + (i % 3 - 1) * 0.04, 0.91, 0.26 + (i < 3 ? -0.03 : 0.03)); o.scale.y = 0.6; cart.add(o); } });
  W.potWorld = new THREE.Vector3(-0.55, 1.35, -2.23);
  W.cartFront = new THREE.Vector3(0, 0, -1.3); // chỗ đứng nấu
  W.colliders.push({ x0: -1.15, x1: 1.2, z0: -2.75, z1: -1.75 });
  // hơi nước bốc lên từ nồi
  W.steam = makeSteam(scene, W.potWorld);

  // ---- bàn + ghế
  const TABLES = [
    { id: 'table1', x: 2.4, z: -0.4, rot: 0.15 },
    { id: 'table2', x: -2.5, z: -0.1, rot: -0.1 },
    { id: 'table3', x: 5.6, z: 0.3, rot: 0.3 },
  ];
  TABLES.forEach((T) => {
    const g = new THREE.Group(); g.position.set(T.x, 0, T.z); g.rotation.y = T.rot; scene.add(g); g.visible = false;
    box(g, 1.15, 0.04, 0.7, steel(), 0, 0.72, 0);
    [-1, 1].forEach((s) => { const l = box(g, 0.03, 0.95, 0.03, mat('#2a2a2a', { metalness: 0.6, roughness: 0.4 }), s * 0.4, 0.36, 0); l.rotation.x = 0.7; const l2 = l.clone(); l2.rotation.x = -0.7; g.add(l2); });
    // hộp giấy ăn + lọ ớt + ống đũa
    box(g, 0.14, 0.08, 0.1, mat('#f2d64b'), -0.38, 0.78, -0.18);
    cyl(g, 0.03, 0.03, 0.09, mat('#c0392b', { roughness: 0.3 }), 0.4, 0.785, -0.2, 10);
    cyl(g, 0.04, 0.04, 0.12, steel(), 0.3, 0.8, -0.22, 12);
    const seats = [];
    [[-0.78, 0.0], [0.78, 0.0], [0.0, 0.62]].forEach(([sx, sz], i) => {
      const st = new THREE.Group(); st.position.set(sx, 0, sz); g.add(st);
      cyl(st, 0.17, 0.2, 0.04, redPlastic(), 0, 0.44, 0, 20);
      const leg = cyl(st, 0.15, 0.21, 0.42, redPlastic(), 0, 0.21, 0, 20); leg.material = mat('#c8221a', { roughness: 0.5, side: THREE.DoubleSide });
      const wp = new THREE.Vector3(); st.getWorldPosition(wp);
      const face = Math.atan2(-sx, -sz) + T.rot; // nhìn vào bàn
      seats.push({ table: T.id, i, pos: wp, face, busy: null, bowlPos: new THREE.Vector3() });
    });
    g.updateMatrixWorld(true);
    seats.forEach((s, i) => { const p = [[-0.78, 0], [0.78, 0], [0, 0.62]][i]; s.pos = new THREE.Vector3(p[0], 0, p[1]).applyMatrix4(g.matrixWorld); s.bowlPos = new THREE.Vector3(p[0] * 0.55, 0.745, p[1] * 0.45).applyMatrix4(g.matrixWorld); });
    W.tables.push({ ...T, g, seats, col: { x0: T.x - 0.6, x1: T.x + 0.6, z0: T.z - 0.38, z1: T.z + 0.38 } });
  });

  // ---- xe tay ga vàng dựng góc trái
  const sc = makeScooter('#f2c94c'); sc.position.set(-4.3, 0, 1.0); sc.rotation.y = 0.7; scene.add(sc);
  W.colliders.push({ x0: -4.95, x1: -3.65, z0: 0.55, z1: 1.45 });

  // ---- cột biển tên đường sọc đỏ trắng
  const pole = new THREE.Group(); pole.position.set(4.3, 0, 2.3); scene.add(pole);
  for (let i = 0; i < 8; i++) cyl(pole, 0.05, 0.05, 0.36, mat(i % 2 ? '#f4f4f4' : '#d0302a', { roughness: 0.5 }), 0, 0.18 + i * 0.36, 0, 12);
  cyl(pole, 0.06, 0.06, 0.06, mat('#eee'), 0, 2.92, 0, 12);
  const sign1 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.28, 0.02), [mat('#1f3f9a'), mat('#1f3f9a'), mat('#1f3f9a'), mat('#1f3f9a'), new THREE.MeshStandardMaterial({ map: streetSign() }), new THREE.MeshStandardMaterial({ map: streetSign() })]);
  sign1.position.set(-0.4, 2.55, 0); pole.add(sign1);
  const sign2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.24, 0.6), mat('#1f3f9a')); sign2.position.set(0, 2.82, -0.3); pole.add(sign2);
  W.colliders.push({ x0: 4.2, x1: 4.4, z0: 2.2, z1: 2.4 });

  // ---- cây me vỉa hè
  const tree = new THREE.Group(); tree.position.set(-8.6, 0, 1.6); scene.add(tree);
  cyl(tree, 0.16, 0.24, 3.6, mat('#4a3426', { roughness: 0.95 }), 0, 1.8, 0, 10);
  for (let i = 0; i < 7; i++) { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9 + rnd() * 0.5, 1), mat(['#244d2b', '#2e5e33', '#1f4426'][i % 3], { flatShading: true, roughness: 0.9 })); f.position.set((rnd() - 0.5) * 2, 3.6 + rnd() * 1.2, (rnd() - 0.5) * 1.6); f.castShadow = true; tree.add(f); }
  W.colliders.push({ x0: -8.85, x1: -8.35, z0: 1.35, z1: 1.85 });

  // ---- dây đèn lồng (nâng cấp)
  const lanterns = new THREE.Group(); lanterns.visible = false; scene.add(lanterns); W.lanterns = lanterns;
  for (let i = 0; i < 9; i++) {
    const x = -3.6 + i * 0.95, y = 3.45 - Math.sin((i / 8) * Math.PI) * 0.25;
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), new THREE.MeshStandardMaterial({ color: '#e63b2e', emissive: '#ff4a2a', emissiveIntensity: 1.6, roughness: 0.6 }));
    l.scale.y = 1.2; l.position.set(x, y, -1.35); lanterns.add(l);
    cyl(lanterns, 0.07, 0.07, 0.03, mat('#d4a53a', { metalness: 0.6 }), x, y + 0.16, -1.35, 10);
  }
  const lpl = new THREE.PointLight('#ff6a3d', 4, 7, 1.6); lpl.position.set(0.2, 2.5, -1.0); lanterns.add(lpl);

  // ---- xe máy chạy ngoài đường
  for (let i = 0; i < 7; i++) {
    const dir = i % 2 ? -1 : 1;
    const m = makeMoto(['#c0392b', '#2c3e50', '#ecf0f1', '#16a085', '#8e44ad', '#f39c12', '#34495e'][i]);
    m.position.set(-24 + i * 7, 0, dir > 0 ? 5.2 : 8.4); m.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(m);
    W.movers.push({ o: m, dir, speed: 5 + rnd() * 4 });
  }

  // ---- ánh sáng chung
  const hemi = new THREE.HemisphereLight('#5b6c9c', '#2a1e18', 0.55); scene.add(hemi);
  const moon = new THREE.DirectionalLight('#8fa6ff', 0.5); moon.position.set(-8, 14, 10); scene.add(moon);
  // ánh sáng hắt từ phố (đèn xe, biển hiệu bên kia đường) để thấy rõ mặt nhân vật
  const street = new THREE.DirectionalLight('#ffd2a6', 0.9); street.position.set(2, 3, 12); scene.add(street);
  // mặt trời chiều (đổ bóng dài lúc hoàng hôn)
  const sun = new THREE.DirectionalLight('#ffd6a0', 0); sun.castShadow = Q.shadows;
  sun.shadow.mapSize.set(Q.level >= 2 ? 2048 : 1024, Q.level >= 2 ? 2048 : 1024); sun.shadow.bias = -0.0006;
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 12, bottom: -12, near: 1, far: 90 });
  sun.target.position.set(0, 0, 0); scene.add(sun, sun.target);
  W.env = { hemi, moon, street, sun, sl, head: head.material, halo: halo.material, neon: neon.material, ng, door: door.material, win: win.material, winR: winR.material, shopIn: shopIn.material, lpl, ground: ground.material, road: road.material, inLight };
  W.tarp = makeTarp(); W.tarp.visible = false; scene.add(W.tarp);
  W.rainFx = makeRain(scene, Q);
  W.wet = 0; W.lampOn = 1; W.flash = 0; W.flashT = 10;
  return W;
}

function makeSteam(scene, at) {
  const n = 26, g = new THREE.Group(); scene.add(g);
  const m = new THREE.SpriteMaterial({ map: glowTex(), color: '#ffffff', transparent: true, opacity: 0.18, depthWrite: false });
  const parts = [];
  for (let i = 0; i < n; i++) { const s = new THREE.Sprite(m.clone()); g.add(s); parts.push({ s, t: i / n * 2.6 }); }
  return {
    update(dt, strong = 1) {
      for (const p of parts) {
        p.t += dt; if (p.t > 2.6) p.t -= 2.6;
        const u = p.t / 2.6;
        p.s.position.set(at.x + Math.sin(p.t * 2 + p.t * p.t) * 0.12 * u, at.y + u * 1.1, at.z + Math.cos(p.t * 1.7) * 0.08 * u);
        const sc = 0.25 + u * 0.7; p.s.scale.set(sc, sc, 1);
        p.s.material.opacity = Math.sin(u * Math.PI) * 0.22 * strong;
      }
    },
  };
}

export function makeScooter(color) {
  const g = new THREE.Group();
  const body = mat(color, { roughness: 0.3, metalness: 0.1 });
  const dark = mat('#1d1d1d', { roughness: 0.7 });
  const add = (geom, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(geom, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  add(new THREE.SphereGeometry(0.4, 24, 16), body, 0, 0.42, -0.35, 0.85, 0.8, 1.3);            // thân sau
  add(new THREE.CapsuleGeometry(0.11, 0.5, 6, 16), mat('#e3a35a', { roughness: 0.6 }), 0, 0.74, -0.3).rotation.x = Math.PI / 2; // yên
  add(new THREE.BoxGeometry(0.42, 0.08, 0.6), body, 0, 0.26, 0.15);                              // sàn để chân
  add(new THREE.CylinderGeometry(0.26, 0.3, 0.8, 20, 1, true, -1.2, 2.4), mat(color, { side: THREE.DoubleSide, roughness: 0.3 }), 0, 0.62, 0.45).rotation.x = -0.25; // yếm
  add(new THREE.SphereGeometry(0.22, 18, 12), body, 0, 0.28, 0.6, 1, 0.8, 1.1);                  // chắn bùn trước
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 10), dark, 0, 0.82, 0.55).rotation.x = -0.25;
  add(new THREE.CapsuleGeometry(0.03, 0.55, 4, 8), mat('#d9d9d9', { metalness: 0.8, roughness: 0.3 }), 0, 1.15, 0.47).rotation.z = Math.PI / 2;
  add(new THREE.SphereGeometry(0.1, 16, 12), body, 0, 1.15, 0.53, 1, 1, 0.8);
  add(new THREE.CircleGeometry(0.075, 18), new THREE.MeshStandardMaterial({ color: '#fffbe6', emissive: '#fff2c4', emissiveIntensity: 0.6 }), 0, 1.15, 0.62);
  [[0, 0.17, 0.62], [0, 0.17, -0.5]].forEach(([x, y, z]) => { const w = add(new THREE.TorusGeometry(0.14, 0.055, 10, 22), dark, x, y, z); w.rotation.y = Math.PI / 2; add(new THREE.CylinderGeometry(0.07, 0.07, 0.07, 12), mat('#bbb', { metalness: 0.8 }), x, y, z).rotation.z = Math.PI / 2; });
  return g;
}

function makeMoto(color) {
  const g = new THREE.Group();
  const add = (geom, m, x, y, z) => { const o = new THREE.Mesh(geom, m); o.position.set(x, y, z); g.add(o); return o; };
  add(new THREE.BoxGeometry(0.34, 0.32, 1.25), mat(color, { roughness: 0.35 }), 0, 0.55, 0);
  [0.55, -0.55].forEach((z) => add(new THREE.TorusGeometry(0.24, 0.07, 8, 18), mat('#111'), 0, 0.28, z).rotation.y = Math.PI / 2);
  add(new THREE.CapsuleGeometry(0.16, 0.42, 4, 10), mat(['#2e4057', '#7a3b3b', '#3b6e4a', '#ddd'][Math.floor(rnd() * 4)]), 0, 1.2, -0.05);
  add(new THREE.SphereGeometry(0.15, 12, 10), mat(['#ffcc00', '#e74c3c', '#ffffff', '#2c3e50'][Math.floor(rnd() * 4)], { roughness: 0.3 }), 0, 1.68, -0.02);
  const hl = add(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff7d6', emissiveIntensity: 5 }), 0, 0.85, 0.66);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.9, 3.2, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#fff4c8', transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  cone.rotation.x = -Math.PI / 2; cone.position.set(0, 0.6, 2.2); g.add(cone);
  const tl = add(new THREE.BoxGeometry(0.16, 0.06, 0.03), new THREE.MeshStandardMaterial({ color: '#f00', emissive: '#ff2020', emissiveIntensity: 3 }), 0, 0.7, -0.64);
  hl.castShadow = tl.castShadow = false;
  return g;
}

export function updateWorld(W, dt, t) {
  for (const m of W.movers) {
    m.o.position.x += m.dir * m.speed * dt;
    if (m.o.position.x > 26) m.o.position.x = -26; if (m.o.position.x < -26) m.o.position.x = 26;
  }
  if (W.neon) W.neon.material.emissiveIntensity = (1.3 + (Math.sin(t * 13) > 0.97 ? -1.0 : 0) + Math.sin(t * 2) * 0.1) * W.lampOn + 0.15;
}

// ---------------------------------------------------------------- trời, ngày đêm, mưa
function makeSky(scene) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color('#060a18') }, bot: { value: new THREE.Color('#1a2240') }, sunDir: { value: new THREE.Vector3(-1, 0.1, 0.3).normalize() }, sunCol: { value: new THREE.Color('#000000') } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bot; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.15,0.0,1.0); vec3 c = mix(bot, top, pow(h,0.8)); float s = max(dot(normalize(vP), sunDir),0.0); c += sunCol*(pow(s,40.0)*1.5 + pow(s,4.0)*0.35); gl_FragColor = vec4(c,1.0); }',
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(80, 32, 16), m); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);
  scene.background = null;
  return sky;
}
function makeTarp() { // bạt sọc xanh trắng che khu bàn ghế
  const g = new THREE.Group();
  const tex = canvas(256, 64, (x, w, h) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#f3f3ef' : '#2f6fb0'; x.fillRect(i * w / 8, 0, w / 8, h); } });
  tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(4, 1);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 3.2, 8, 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, side: THREE.DoubleSide }));
  cloth.rotation.x = -Math.PI / 2 + 0.1; cloth.position.set(1.6, 2.6, -0.15); cloth.castShadow = true; g.add(cloth);
  const pm = mat('#9aa0a6', { metalness: 0.6, roughness: 0.4 });
  [[-3.6, 1.35], [6.8, 1.35]].forEach(([x, z]) => cyl(g, 0.03, 0.03, 2.5, pm, x, 1.25, z, 8));
  return g;
}
function makeRain(scene, Q) {
  const N = [700, 1400, 2200][Q.level], pos = new Float32Array(N * 6), sp = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 6] = (Math.random() - 0.5) * 30; pos[i * 6 + 1] = Math.random() * 10; pos[i * 6 + 2] = -3 + Math.random() * 15; sp[i] = 8 + Math.random() * 4; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#b9c7de', transparent: true, opacity: 0.5, depthWrite: false }));
  lines.frustumCulled = false; lines.visible = false; scene.add(lines);
  const SN = 90, ring = new THREE.InstancedMesh(new THREE.RingGeometry(0.03, 0.05, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#d7e2f2', transparent: true, opacity: 0.45, depthWrite: false }), SN);
  ring.frustumCulled = false; ring.visible = false; scene.add(ring);
  const sp2 = Array.from({ length: SN }, () => ({ x: 0, z: 0, t: Math.random() }));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  return {
    update(dt, rain, cx, tarpOn) {
      lines.visible = ring.visible = rain > 0.02;
      if (!lines.visible) return;
      const n = Math.floor(N * Math.min(1, rain * 1.1)), len = 0.35 + rain * 0.25, wind = 0.12;
      for (let i = 0; i < n; i++) {
        const o = i * 6; let y = pos[o + 1] - sp[i] * dt;
        let x = pos[o] - wind * sp[i] * dt, z = pos[o + 2];
        const under = tarpOn && x > -3.6 && x < 6.8 && z > -1.7 && z < 1.4 && y < 2.6;
        if (y < 0 || under || z < -3.3 && y < 3.2 || Math.abs(x - cx) > 15) { y = 8 + Math.random() * 2; x = cx + (Math.random() - 0.5) * 30; z = -3 + Math.random() * 15; }
        pos[o] = x; pos[o + 1] = y; pos[o + 2] = z;
        pos[o + 3] = x + wind * len; pos[o + 4] = y + len; pos[o + 5] = z;
      }
      geo.setDrawRange(0, n * 2); geo.attributes.position.needsUpdate = true;
      lines.material.opacity = 0.25 + rain * 0.35;
      const sn = Math.floor(SN * rain);
      for (let i = 0; i < SN; i++) {
        const s = sp2[i]; s.t += dt * 2.6;
        if (s.t >= 1) { s.t = 0; s.x = cx + (Math.random() - 0.5) * 22; s.z = -2.8 + Math.random() * 12; if (tarpOn && s.x > -3.6 && s.x < 6.8 && s.z > -1.7 && s.z < 1.4) s.z = 2 + Math.random() * 8; }
        const k = i < sn ? 0.4 + s.t * 1.6 : 0;
        m4.compose(v.set(s.x, s.z > 2.7 ? -0.06 : 0.01, s.z), q, sc.set(k, 1, k)); ring.setMatrixAt(i, m4);
      }
      ring.instanceMatrix.needsUpdate = true;
    },
  };
}
const C = (h) => new THREE.Color(h);
const SKY = { dayT: C('#5d9be0'), dayB: C('#d6e6f2'), duskT: C('#3a4c8c'), duskB: C('#ff9a5a'), nightT: C('#060a18'), nightB: C('#1a2240'), rainT: C('#3d4450'), rainB: C('#6f7884'), rainNT: C('#07090e'), rainNB: C('#151a22') };
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const tc = new THREE.Color(), bc = new THREE.Color(), t2 = new THREE.Color(), b2 = new THREE.Color();
/** Đặt ánh sáng/trời theo giờ h (16–24) và cường độ mưa 0..1; dt để mặt đất ướt dần/khô dần. */
export function setEnv(W, scene, h, rain, dt = 0) {
  const E = W.env, day = smooth(18.6, 17.2, h), dusk = Math.max(0, 1 - Math.abs(h - 17.95) / 0.75) * (1 - rain * 0.8);
  const on = smooth(17.55, 18.1, h); W.lampOn = on;
  tc.copy(SKY.nightT).lerp(SKY.dayT, day).lerp(SKY.duskT, dusk * 0.7);
  bc.copy(SKY.nightB).lerp(SKY.dayB, day).lerp(SKY.duskB, dusk);
  t2.copy(SKY.rainNT).lerp(SKY.rainT, day); b2.copy(SKY.rainNB).lerp(SKY.rainB, day);
  tc.lerp(t2, rain * 0.85); bc.lerp(b2, rain * 0.85);
  if (W.flash > 0) { tc.lerp(C('#c9d4ff'), W.flash * 0.6); bc.lerp(C('#e6ecff'), W.flash * 0.6); }
  const U = W.sky.material.uniforms; U.top.value.copy(tc); U.bot.value.copy(bc);
  scene.fog.color.copy(bc); scene.fog.far = 38 - rain * 12; scene.fog.near = 14 - rain * 6;
  // mặt trời: lặn ở hướng tây (−x) khoảng 18:05
  const alt = Math.max(-0.05, (18.1 - h) * 0.22), sd = new THREE.Vector3(-Math.cos(alt), Math.sin(alt), 0.35).normalize();
  U.sunDir.value.copy(sd); U.sunCol.value.set('#ffb070').multiplyScalar(smooth(18.35, 17.6, h) * (1 - rain));
  E.sun.position.copy(sd).multiplyScalar(40); E.sun.intensity = smooth(18.15, 17.3, h) * 2.4 * (1 - rain * 0.85);
  E.sun.color.set('#ffffff').lerp(C('#ff9a4a'), smooth(16.6, 17.9, h));
  E.hemi.color.set('#5b6c9c').lerp(C('#bcd6ff'), day); E.hemi.groundColor.set('#2a1e18').lerp(C('#7a6a58'), day);
  E.hemi.intensity = (0.55 + day * 0.65) * (1 - rain * 0.3) + W.flash * 2.5;
  E.moon.intensity = (1 - day) * 0.5; E.street.intensity = 0.3 + (1 - day) * 0.6;
  E.sl.intensity = 60 * on; E.head.emissiveIntensity = 0.2 + 3 * on; E.halo.opacity = 0.55 * on;
  E.ng.intensity = 3 * on; E.lpl.intensity = 4 * on;
  E.win.emissiveIntensity = 0.15 + 0.4 * on; E.winR.emissiveIntensity = 0.05 + 0.2 * on; E.shopIn.emissiveIntensity = 0.1 + 0.15 * on;
  W.farMats.forEach((m) => m.color.set('#9aa4b8').lerp(C('#d5dce6'), day));
  // mặt đất ướt: bóng loáng, tối màu, phản chiếu đèn
  W.wet = Math.max(0, Math.min(1, W.wet + (rain > 0.1 ? dt * 0.12 * rain * 3 : -dt * 0.015)));
  const wet = Math.max(W.wet, rain > 0.1 ? Math.min(rain, 0.3) : 0);
  E.ground.roughness = 0.85 - wet * 0.6; E.ground.color.set('#ffffff').lerp(C('#80848c'), wet * 0.8);
  E.road.roughness = 0.45 - wet * 0.37; E.road.color.set('#9aa0aa').lerp(C('#5a6070'), wet * 0.7); E.road.metalness = 0.15 + wet * 0.25;
}
/** Sét khi mưa to; trả về true khi vừa có tia sét (để phát tiếng sấm). */
export function updateWeather(W, dt, rain, cx, tarpOn) {
  W.rainFx.update(dt, rain, cx, tarpOn);
  W.tarp.visible = tarpOn;
  W.flash = Math.max(0, W.flash - dt * 3);
  if (rain > 0.75) { W.flashT -= dt; if (W.flashT <= 0) { W.flashT = 9 + Math.random() * 14; W.flash = 1; return true; } }
  return false;
}
