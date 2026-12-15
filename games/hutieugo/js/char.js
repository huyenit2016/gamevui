// Nhân vật hoạt hình 3D dựng hoàn toàn bằng code (không dùng mô hình tải về).
// Tỷ lệ kiểu phim hoạt hình: đầu to vừa phải, mắt có lòng trắng + mống mắt + đồng tử + điểm sáng, mí mắt chớp,
// lông mày, má hồng, miệng đổi theo cảm xúc. Khung xương: hông → đùi → cẳng chân → bàn chân; ngực → vai → cánh tay
// → cẳng tay → bàn tay; cổ → đầu. Mặt nhân vật hướng +Z.
import * as THREE from 'three';

// ---------------------------------------------------------------- vật liệu & hình học dùng chung
const MC = new Map(), GC = new Map();
export function mat(color, o = {}) {
  const k = color + JSON.stringify(o);
  if (!MC.has(k)) MC.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...o }));
  return MC.get(k);
}
const basic = (color) => { const k = 'b' + color; if (!MC.has(k)) MC.set(k, new THREE.MeshBasicMaterial({ color })); return MC.get(k); };
const geo = (k, f) => { if (!GC.has(k)) GC.set(k, f()); return GC.get(k); };
const cap = (r, len, seg = 12) => geo(`cap${r}_${len}_${seg}`, () => new THREE.CapsuleGeometry(r, len, 6, seg).translate(0, -len / 2 - r * 0.15, 0));
const sph = (r, w = 20, h = 14) => geo(`sph${r}_${w}`, () => new THREE.SphereGeometry(r, w, h));

function mesh(parent, g, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z); o.scale.set(sx, sy, sz);
  o.castShadow = true; o.receiveShadow = false;
  parent.add(o);
  return o;
}
function lathe(key, pts, seg = 24) {
  return geo(key, () => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg));
}

// ---------------------------------------------------------------- bảng màu
export const SKIN = ['#f9dcc4', '#f1c7a1', '#e0aa7d', '#c68a5c', '#9c6644'];
export const HAIR = ['#1a1210', '#2e1d14', '#4a2c1a', '#6b4226', '#9a9590', '#d9d4cc'];

// ---------------------------------------------------------------- kiểu nhân vật
// look: thông số ngoại hình. Mỗi kiểu khách có trang phục đặc trưng Sài Gòn.
export const TYPES = {
  vendorF: { name: 'Cô Ba bán hủ tiếu', sex: 'f', top: 'baba', topC: '#e8d9b5', pant: 'long', pantC: '#2b2622', hair: 'bun', apron: '#9e2b25', hat: 'none', shoe: 'sandal', shoeC: '#c0392b', h: 1.0 },
  vendorM: { name: 'Chú Tư bán hủ tiếu', sex: 'm', top: 'tee', topC: '#f2efe8', pant: 'long', pantC: '#3a4250', hair: 'short', apron: '#9e2b25', hat: 'none', shoe: 'sandal', shoeC: '#2e6fb3', h: 1.04 },
  student: { name: 'Sinh viên', sex: 'any', top: 'tee', topCs: ['#3a7bd5', '#f2c14e', '#e4572e', '#2d9d78', '#ffffff', '#8e5ea2'], pant: 'jeans', pantC: '#3b5a80', hairs: ['short', 'bob', 'pony', 'fringe'], shoe: 'sneaker', shoeC: '#f4f4f4', h: 0.98 },
  office: { name: 'Dân văn phòng', sex: 'any', top: 'shirt', topCs: ['#cfe3f6', '#ffffff', '#f4d6d6'], tie: '#1f3a5f', pant: 'long', pantC: '#262b33', hairs: ['short', 'side', 'bob', 'long'], shoe: 'leather', shoeC: '#2a1e18', h: 1.0 },
  rider: { name: 'Tài xế công nghệ', sex: 'm', top: 'jacket', topC: '#14a85b', pant: 'long', pantC: '#2f3238', hair: 'short', hat: 'helmet', hatC: '#14a85b', shoe: 'sneaker', shoeC: '#2a2a2a', h: 1.02 },
  grandma: { name: 'Bà cụ hàng xóm', sex: 'f', top: 'baba', topCs: ['#7b4f9e', '#a8344e', '#2f6d8a'], pant: 'long', pantC: '#1d1b1a', hair: 'bunGray', shoe: 'sandal', shoeC: '#5b3d2e', h: 0.92, old: true },
  tourist: { name: 'Khách du lịch', sex: 'any', top: 'hawaii', topCs: ['#ff8c42', '#3ec1d3', '#f6d55c'], pant: 'shorts', pantC: '#c2b280', hairs: ['blondShort', 'blondLong'], hat: 'bucket', hatC: '#e9dcc0', shoe: 'sneaker', shoeC: '#ffffff', h: 1.06, skinPick: [0, 1] },
  kid: { name: 'Bé đi ăn đêm', sex: 'any', top: 'school', topC: '#ffffff', pant: 'shorts', pantC: '#1f3a6b', hairs: ['short', 'pigtail'], shoe: 'sneaker', shoeC: '#e9e9e9', h: 0.72, kid: true },
};

const pick = (arr, r) => arr[Math.floor(r() * arr.length) % arr.length];

/** Tạo nhân vật. type: khoá trong TYPES; rnd: hàm ngẫu nhiên (để tái lập được). */
export function makeCharacter(type, rnd = Math.random, over = {}) {
  const T = TYPES[type] || TYPES.student;
  let sex = T.sex === 'any' ? (rnd() < 0.5 ? 'f' : 'm') : T.sex;
  const look = {
    sex,
    skin: T.skinPick ? SKIN[pick(T.skinPick, rnd)] : SKIN[Math.floor(rnd() * 4)],
    hairC: T.hair === 'bunGray' ? HAIR[4 + Math.floor(rnd() * 2)] : (T.hairs && T.hairs[0].startsWith('blond') ? '#d9b46a' : HAIR[Math.floor(rnd() * 4)]),
    hair: T.hair || (T.hairs ? pick(T.hairs.filter((h) => sex === 'f' ? !['short', 'side', 'blondShort'].includes(h) || T.hairs.length < 3 : !['bob', 'pony', 'long', 'pigtail', 'blondLong'].includes(h) || T.hairs.length < 2), rnd) : 'short'),
    top: T.top, topC: T.topC || pick(T.topCs, rnd), pant: T.pant, pantC: T.pantC, apron: T.apron, tie: T.tie,
    hat: T.hat || 'none', hatC: T.hatC, shoe: T.shoe, shoeC: T.shoeC,
    h: T.h * (0.96 + rnd() * 0.08), old: !!T.old, kid: !!T.kid,
    ...over,
  };
  if (!look.hair) look.hair = sex === 'f' ? 'bob' : 'short';
  return build(look);
}

// ---------------------------------------------------------------- dựng khung + hình
function build(L) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body); // body.scale = chiều cao
  const s = L.h;
  body.scale.setScalar(s);
  const skin = mat(L.skin, { roughness: 0.55 });
  const top = mat(L.topC, { roughness: 0.85 });
  const pant = mat(L.pantC, { roughness: 0.9 });
  const hairM = mat(L.hairC, { roughness: 0.6 });
  const shoeM = mat(L.shoeC || '#333', { roughness: 0.6 });
  const R = { root, body };

  const hipY = L.kid ? 0.5 : 0.78;
  const hips = new THREE.Group(); hips.position.y = hipY; body.add(hips); R.hips = hips;
  const legLen = L.kid ? 0.22 : 0.34;

  // ---- chân
  const leg = (side) => {
    const thigh = new THREE.Group(); thigh.position.set(side * 0.095, -0.02, 0); hips.add(thigh);
    const long = L.pant !== 'shorts';
    mesh(thigh, cap(0.078, legLen * 0.86), long ? pant : skin, 0, 0, 0);
    if (!long) mesh(thigh, cap(0.088, legLen * 0.45), pant, 0, 0, 0); // ống quần short
    const shin = new THREE.Group(); shin.position.y = -legLen; thigh.add(shin);
    mesh(shin, cap(0.062, legLen * 0.86), long ? pant : skin, 0, 0, 0);
    if (long && L.pant === 'jeans') mesh(shin, cap(0.066, 0.02), mat('#2c4766'), 0, -legLen * 0.86, 0); // gấu quần
    const foot = new THREE.Group(); foot.position.y = -legLen - 0.02; shin.add(foot);
    if (L.shoe === 'sandal') {
      mesh(foot, geo('sole', () => new THREE.BoxGeometry(0.1, 0.022, 0.24)), shoeM, 0, -0.035, 0.04);
      mesh(foot, sph(0.05, 14, 10), skin, 0, -0.005, 0.06, 1, 0.6, 2.0); // mu bàn chân
      mesh(foot, geo('strap', () => new THREE.TorusGeometry(0.05, 0.012, 6, 14, Math.PI)), shoeM, 0, -0.02, 0.07).rotation.set(0, Math.PI / 2, 0);
    } else {
      mesh(foot, sph(0.065, 16, 12), shoeM, 0, -0.01, 0.05, 1, 0.62, 1.9);
      mesh(foot, geo('soleS', () => new THREE.BoxGeometry(0.12, 0.025, 0.25)), mat(L.shoe === 'leather' ? '#140e0a' : '#dcdcdc'), 0, -0.04, 0.05);
    }
    return { thigh, shin, foot };
  };
  R.lL = leg(-1); R.lR = leg(1);

  // ---- thân
  const spine = new THREE.Group(); spine.position.y = 0.02; hips.add(spine); R.spine = spine;
  const torsoH = L.kid ? 0.32 : 0.43;
  const fem = L.sex === 'f';
  const prof = fem
    ? [[0.001, -0.06], [0.15, -0.06], [0.16, 0.0], [0.135, 0.14], [0.155, 0.27], [0.16, 0.34], [0.15, 0.4], [0.085, 0.46], [0.001, 0.47]]
    : [[0.001, -0.06], [0.155, -0.06], [0.16, 0.0], [0.155, 0.14], [0.175, 0.3], [0.18, 0.38], [0.165, 0.43], [0.09, 0.47], [0.001, 0.48]];
  const tor = mesh(spine, lathe('torso' + L.sex, prof, 28), L.top === 'jacket' ? top : top, 0, 0, 0, 1, torsoH / 0.46, 0.72);
  tor.receiveShadow = true;
  // phần hông/quần
  mesh(hips, lathe('pelvis', [[0.001, -0.1], [0.15, -0.1], [0.165, -0.02], [0.158, 0.05], [0.001, 0.06]], 24), pant, 0, 0, 0, 1, 1, 0.75);
  if (L.top === 'baba') { // vạt áo bà ba dài qua hông
    mesh(spine, lathe('babaHem', [[0.168, -0.14], [0.163, 0.02], [0.001, 0.03]], 24), top, 0, 0, 0, 1, 1, 0.74);
    for (let i = 0; i < 4; i++) mesh(spine, sph(0.012, 8, 6), mat('#d8c89a'), 0.03, 0.34 - i * 0.1, 0.118 + (i < 1 ? -0.004 : 0));
  }
  if (L.top === 'shirt') { // cổ áo + cà vạt
    mesh(spine, geo('collar', () => new THREE.TorusGeometry(0.075, 0.018, 8, 20)), top, 0, 0.44, 0.0, 1, 0.6, 1).rotation.x = Math.PI / 2;
    if (L.tie) { const tm = mat(L.tie); mesh(spine, geo('tieK', () => new THREE.BoxGeometry(0.035, 0.03, 0.02)), tm, 0, 0.415, 0.112); mesh(spine, geo('tie', () => new THREE.ConeGeometry(0.03, 0.3, 4).rotateZ(Math.PI).translate(0, -0.15, 0)), tm, 0, 0.4, 0.118, 1, 1, 0.35); }
  }
  if (L.top === 'jacket') { // sọc phản quang + khoá kéo
    mesh(spine, geo('stripe', () => new THREE.CylinderGeometry(0.165, 0.165, 0.035, 24, 1, true)), mat('#e8f5ee', { roughness: 0.4 }), 0, 0.22, 0, 1, 1, 0.74);
    mesh(spine, geo('zip', () => new THREE.BoxGeometry(0.012, 0.4, 0.01)), mat('#0d6e3b'), 0, 0.22, 0.118);
    mesh(spine, geo('hoodC', () => new THREE.TorusGeometry(0.09, 0.03, 8, 20)), top, 0, 0.45, -0.01, 1, 0.7, 1).rotation.x = Math.PI / 2;
  }
  if (L.top === 'hawaii') for (let i = 0; i < 9; i++) mesh(spine, sph(0.022, 8, 6), mat(['#ffffff', '#e94f37', '#4caf50'][i % 3]), (i % 3 - 1) * 0.09, 0.08 + Math.floor(i / 3) * 0.11, 0.118 - Math.abs(i % 3 - 1) * 0.02, 1, 1, 0.3);
  if (L.top === 'school') mesh(spine, geo('kerch', () => new THREE.ConeGeometry(0.06, 0.12, 3).rotateZ(Math.PI)), mat('#d62828'), 0, 0.37, 0.11, 1, 1, 0.3);
  if (L.apron) { // tạp dề: mảnh trụ cong ôm thân + dây đeo cổ + túi
    const am = mat(L.apron, { roughness: 0.9, side: THREE.DoubleSide });
    mesh(spine, geo('apron', () => new THREE.CylinderGeometry(0.172, 0.19, 0.5, 20, 1, true, -0.85, 1.7)), am, 0, 0.06, 0, 1, 1, 0.76);
    mesh(spine, geo('apronBib', () => new THREE.CylinderGeometry(0.16, 0.168, 0.16, 16, 1, true, -0.55, 1.1)), am, 0, 0.36, 0.004, 1, 1, 0.76);
    mesh(spine, geo('apronPocket', () => new THREE.CylinderGeometry(0.195, 0.197, 0.08, 12, 1, true, -0.4, 0.8)), mat('#7d1f1a', { side: THREE.DoubleSide }), 0, -0.06, 0, 1, 1, 0.76);
    [-1, 1].forEach((sd) => mesh(spine, cap(0.008, 0.12, 4), am, sd * 0.06, 0.52, 0.07).rotation.set(-0.5, 0, sd * 0.5));
  }
  // ---- tay
  const shoulderY = torsoH - 0.05;
  const arm = (side) => {
    const sh = new THREE.Group(); sh.position.set(side * (fem ? 0.165 : 0.185), shoulderY, 0); spine.add(sh);
    mesh(sh, sph(0.056, 16, 12), top, side * -0.01, -0.012, 0, 1, 0.85, 0.9); // vai
    const longSleeve = ['baba', 'shirt', 'jacket'].includes(L.top);
    const up = 0.24 * (L.kid ? 0.75 : 1);
    mesh(sh, cap(0.056, up * 0.82), longSleeve ? top : skin, 0, 0, 0);
    if (!longSleeve) mesh(sh, geo('sleeve', () => new THREE.CylinderGeometry(0.058, 0.064, 0.13, 16).translate(0, -0.06, 0)), top, 0, 0, 0);
    const elbow = new THREE.Group(); elbow.position.y = -up; sh.add(elbow);
    mesh(elbow, cap(0.046, up * 0.8), longSleeve && L.top !== 'shirt' ? top : skin, 0, 0, 0);
    const hand = new THREE.Group(); hand.position.y = -up * 0.98; elbow.add(hand);
    mesh(hand, sph(0.056, 14, 10), skin, 0, -0.035, 0.005, 0.82, 1.05, 0.6);
    mesh(hand, cap(0.018, 0.035, 8), skin, side * -0.035, -0.02, 0.025).rotation.z = side * 0.6; // ngón cái
    return { sh, elbow, hand };
  };
  R.aL = arm(-1); R.aR = arm(1);

  // ---- đầu
  const neck = new THREE.Group(); neck.position.y = torsoH - 0.01; spine.add(neck); R.neck = neck;
  mesh(neck, geo('neck', () => new THREE.CylinderGeometry(0.05, 0.058, 0.07, 14)), skin, 0, 0.025, 0);
  const head = new THREE.Group(); head.position.y = 0.045; neck.add(head); R.head = head;
  const HR = L.kid ? 0.165 : 0.158; // bán kính đầu (to kiểu hoạt hình)
  const hy = HR * 1.05;
  mesh(head, sph(HR, 32, 24), skin, 0, hy, 0, 1, 1.07, 1.02);
  mesh(head, sph(HR * 0.82, 24, 16), skin, 0, hy - HR * 0.42, 0.012, 0.86, 0.68, 0.9); // cằm/má
  // tai
  [-1, 1].forEach((sd) => mesh(head, sph(0.03, 12, 8), skin, sd * HR * 0.98, hy - 0.005, -0.005, 0.55, 1, 0.8));
  // mắt
  const eyeY = hy + HR * 0.02, eyeX = HR * 0.37, eyeZ = HR * 0.86;
  R.eyes = [];
  R.lids = [];
  [-1, 1].forEach((sd) => {
    const e = new THREE.Group(); e.position.set(sd * eyeX, eyeY, eyeZ); head.add(e);
    mesh(e, sph(HR * 0.25, 20, 14), mat('#fbfbf8', { roughness: 0.25 }), 0, 0, 0, 0.95, 1.2, 0.5);
    const iris = mesh(e, sph(HR * 0.17, 16, 12), mat(L.hairC.startsWith('#d9b4') ? '#3d6e9e' : '#3b2417', { roughness: 0.2 }), 0, -HR * 0.01, HR * 0.08, 1, 1.15, 0.45);
    mesh(iris, sph(HR * 0.08, 12, 8), basic('#0a0605'), 0, 0, HR * 0.05, 1, 1, 0.6);
    mesh(e, sph(HR * 0.045, 8, 6), basic('#ffffff'), HR * 0.05, HR * 0.07, HR * 0.17); // điểm sáng
    // mí trên (chớp mắt bằng scale y)
    const lid = mesh(e, geo('lid' + HR, () => new THREE.SphereGeometry(HR * 0.262, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)), skin, 0, 0, 0, 0.97, 0.12, 0.56);
    lid.rotation.x = 0.0; R.lids.push(lid);
    // lông mày
    const brow = mesh(head, cap(HR * 0.04, HR * 0.24, 8), hairM, sd * eyeX, eyeY + HR * 0.36, eyeZ + HR * 0.04);
    brow.rotation.z = Math.PI / 2 + sd * (L.old ? 0.25 : 0.12);
    R.eyes.push(e);
    if (sd < 0) R.browL = brow; else R.browR = brow;
  });
  // mũi + má hồng
  mesh(head, sph(HR * 0.12, 12, 8), skin, 0, hy - HR * 0.12, HR * 1.0, 0.9, 0.8, 0.9);
  [-1, 1].forEach((sd) => mesh(head, sph(HR * 0.15, 12, 8), mat('#f08a7a', { transparent: true, opacity: L.old ? 0.15 : 0.32, roughness: 1 }), sd * HR * 0.55, hy - HR * 0.2, HR * 0.8, 1, 0.6, 0.35));
  // miệng: 3 dạng (cười / mở ăn / buồn) – bật tắt theo cảm xúc
  const mouthM = mat('#9c3d3d', { roughness: 0.5 });
  const smile = mesh(head, geo('smile' + HR, () => new THREE.TorusGeometry(HR * 0.17, HR * 0.025, 6, 18, Math.PI).rotateZ(Math.PI)), mouthM, 0, hy - HR * 0.32, HR * 0.93);
  const open = mesh(head, sph(HR * 0.1, 12, 8), mat('#5a1f22'), 0, hy - HR * 0.4, HR * 0.9, 1.1, 0.85, 0.4); open.visible = false;
  const sad = mesh(head, geo('sad' + HR, () => new THREE.TorusGeometry(HR * 0.13, HR * 0.022, 6, 16, Math.PI)), mouthM, 0, hy - HR * 0.47, HR * 0.9); sad.visible = false;
  R.mouth = { smile, open, sad };
  if (L.old) [-1, 1].forEach((sd) => mesh(head, cap(0.004, 0.05, 4), mat('#b88a6e'), sd * HR * 0.5, hy + HR * 0.02, HR * 0.86).rotation.z = Math.PI / 2 + sd * 0.4); // nếp nhăn khoé mắt

  // ---- tóc
  hairStyle(head, L, HR, hy, hairM);
  // ---- mũ
  hatStyle(head, L, HR, hy);

  // chỗ cầm đồ (tô, đũa)
  R.holdR = new THREE.Group(); R.holdR.position.set(0, -0.08, 0.03); R.aR.hand.add(R.holdR);
  R.holdL = new THREE.Group(); R.holdL.position.set(0, -0.08, 0.03); R.aL.hand.add(R.holdL);
  R.look = L;
  R.hipY = hipY;
  root.userData.rig = R;
  return { root, rig: R, anim: new Animator(R) };
}

function hairStyle(head, L, HR, hy, m) {
  const H = L.hair;
  if (H === 'none') return;
  // chỏm tóc: bán cầu nghiêng ra sau → chân tóc phía trước cao hơn trán, phía sau phủ gáy
  const capG = geo('hairCap' + HR, () => new THREE.SphereGeometry(HR * 1.075, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.55));
  const c = mesh(head, capG, m, 0, hy + HR * 0.04, -HR * 0.02, 1.02, 1.04, 1.05); c.rotation.x = -0.55;
  const back = mesh(head, sph(HR * 0.98, 24, 16), m, 0, hy - HR * 0.02, -HR * 0.2, 1.06, 1.06, 0.95); // gáy
  back.scale.multiplyScalar(['short', 'blondShort', 'side'].includes(H) ? 0.97 : 1.02);
  // tóc mái: các lọn dẹt men theo chân tóc
  const fringe = (n, sp, lift = 0) => {
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * sp;
      const f = mesh(head, sph(HR * 0.3, 14, 10), m, Math.sin(a) * HR * 0.86, hy + HR * (0.62 + lift) - Math.abs(a) * HR * 0.12, Math.cos(a) * HR * 0.72, 1.0, 0.5, 0.6);
      f.rotation.set(-0.7, a, (i - (n - 1) / 2) * 0.1);
    }
  };
  if (H === 'short' || H === 'blondShort') fringe(5, 1.7, 0.05);
  if (H === 'side') { fringe(4, 1.4, 0.05); mesh(head, sph(HR * 0.45, 16, 10), m, HR * 0.35, hy + HR * 0.82, HR * 0.4, 1.4, 0.45, 1.2).rotation.z = -0.3; }
  if (H === 'fringe') fringe(7, 2.1, -0.1);
  if (H === 'bob' || H === 'blondLong' || H === 'long') {
    fringe(6, 1.9);
    const len = H === 'bob' ? 0.5 : 1.25;
    [-1, 1].forEach((sd) => mesh(head, cap(HR * 0.3, HR * len, 12), m, sd * HR * 0.88, hy + HR * 0.25, -HR * 0.12, 1, 1, 1.25).rotation.z = sd * 0.1);
    mesh(head, cap(HR * 0.6, HR * len * 0.9, 14), m, 0, hy + HR * 0.15, -HR * 0.5, 1.5, 1, 0.75);
  }
  if (H === 'pony') {
    fringe(6, 1.9);
    const p = new THREE.Group(); p.position.set(0, hy + HR * 0.5, -HR * 1.0); head.add(p);
    mesh(p, geo('ptie', () => new THREE.TorusGeometry(HR * 0.12, HR * 0.04, 8, 16)), mat('#e04f6a'), 0, 0, 0);
    const t = mesh(p, cap(HR * 0.2, HR * 1.0, 12), m, 0, -HR * 0.05, -HR * 0.1); t.rotation.x = 0.4;
  }
  if (H === 'pigtail') {
    fringe(6, 1.9);
    [-1, 1].forEach((sd) => { mesh(head, sph(HR * 0.09, 8, 6), mat('#ff6fa0'), sd * HR * 0.98, hy + HR * 0.15, -HR * 0.32); mesh(head, cap(HR * 0.17, HR * 0.55, 10), m, sd * HR * 1.08, hy + HR * 0.05, -HR * 0.34).rotation.z = sd * 0.5; });
  }
  if (H === 'bun' || H === 'bunGray') {
    fringe(5, 1.5, 0.08);
    mesh(head, sph(HR * 0.4, 18, 12), m, 0, hy + HR * 0.45, -HR * 1.0);
    mesh(head, geo('bunTie' + HR, () => new THREE.TorusGeometry(HR * 0.3, HR * 0.05, 8, 20)), mat(H === 'bunGray' ? '#3a2a20' : '#c0392b'), 0, hy + HR * 0.42, -HR * 0.84).rotation.x = 0.3;
    if (H === 'bun') mesh(head, cap(0.005, HR * 0.9, 4), mat('#c9a26a'), 0, hy + HR * 0.65, -HR * 1.0).rotation.z = 1.2; // trâm cài
  }
}

function hatStyle(head, L, HR, hy) {
  if (L.hat === 'helmet') {
    const m = mat(L.hatC || '#14a85b', { roughness: 0.35, metalness: 0.1 });
    mesh(head, geo('helm' + HR, () => new THREE.SphereGeometry(HR * 1.22, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.55)), m, 0, hy + HR * 0.08, -HR * 0.05, 1, 1.05, 1.08);
    mesh(head, geo('helmRim' + HR, () => new THREE.TorusGeometry(HR * 1.2, HR * 0.06, 8, 28)), mat('#0d3d24'), 0, hy + HR * 0.07, -HR * 0.05, 1, 1, 1.08).rotation.x = Math.PI / 2;
    mesh(head, geo('helmBrim' + HR, () => new THREE.CylinderGeometry(HR * 1.1, HR * 1.1, HR * 0.04, 20, 1, false, -0.9, 1.8)), m, 0, hy + HR * 0.1, HR * 0.12);
  }
  if (L.hat === 'bucket') {
    const m = mat(L.hatC || '#e9dcc0', { roughness: 0.95 });
    mesh(head, lathe('bucket' + HR, [[HR * 1.75, -0.005], [HR * 1.7, 0.01], [HR * 1.1, 0.03], [HR * 1.04, HR * 0.9], [HR * 0.6, HR * 1.05], [0.001, HR * 1.07]], 28), m, 0, hy + HR * 0.25, -HR * 0.03);
  }
  if (L.hat === 'towel') { // khăn rằn caro đen trắng vắt vai phải
    const g = head.parent.parent; // spine
    const t = mesh(g, geo('towel', () => new THREE.BoxGeometry(0.11, 0.012, 0.5)), mat('#ffffff', { map: checkTex(), roughness: 1 }), 0.15, 0.4, 0.0);
    t.rotation.set(0.0, 0, -0.35);
    const e1 = mesh(g, geo('towelEnd', () => new THREE.BoxGeometry(0.11, 0.2, 0.012)), mat('#ffffff', { map: checkTex(), roughness: 1 }), 0.21, 0.28, 0.2);
    const e2 = mesh(g, geo('towelEnd'), mat('#ffffff', { map: checkTex(), roughness: 1 }), 0.21, 0.28, -0.2);
    e1.rotation.z = e2.rotation.z = -0.15;
  }
  if (L.hat === 'nonla') {
    mesh(head, geo('nonla' + HR, () => new THREE.ConeGeometry(HR * 3.0, HR * 1.6, 32, 1, true)), mat('#e8d6a6', { side: THREE.DoubleSide, roughness: 0.9 }), 0, hy + HR * 1.25, 0);
  }
}

let _check = null;
function checkTex() {
  if (_check) return _check;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'); x.fillStyle = '#f4f1ea'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#1b1b1b';
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) x.fillRect(i * 8, j * 8, 8, 8);
  _check = new THREE.CanvasTexture(c); _check.colorSpace = THREE.SRGBColorSpace; _check.wrapS = _check.wrapT = THREE.RepeatWrapping; _check.repeat.set(1, 3);
  return _check;
}

// ---------------------------------------------------------------- hoạt hoạ
// Tư thế = tập góc khớp. Các tư thế được nội suy mượt; đi bộ cộng thêm dao động theo pha bước.
const POSES = {
  stand: {},
  sit: { hipsY: -0.39, thighX: -1.5, shinX: 1.45, armX: -0.35, elbowX: -0.5 },
  carry: { armX: -0.55, elbowX: -0.95, armZ: 0.12 },
  call: { hipsY: -0.39, thighX: -1.5, shinX: 1.45, aRx: -2.7, aRz: -0.25, eRx: -0.2, aLx: -0.35, eLx: -0.5 },
  angry: { armX: 0.25, armZ: 0.25, spineX: 0.05 },
  cook: { aRx: -0.9, eRx: -0.8, aLx: -0.6, eLx: -1.0, spineX: 0.12 },
  eat: { hipsY: -0.39, thighX: -1.5, shinX: 1.45, aLx: -0.8, eLx: -1.25, aRx: -0.9, eRx: -1.3, spineX: 0.08 },
  wave: { aRx: -2.5, aRz: -0.5, eRx: -0.5 },
  happy: { aRx: -2.6, aRz: -0.3, aLx: -2.6, aLz: 0.3 },
};
const lerp = (a, b, k) => a + (b - a) * k;

export class Animator {
  constructor(R) {
    this.R = R; this.pose = 'stand'; this.cur = {}; this.ph = Math.random() * 10; this.t = Math.random() * 10;
    this.blinkT = 1 + Math.random() * 3; this.mood = 'smile'; this.speed = 0; this.lookYaw = 0; this.chew = 0;
  }
  set(pose) { this.pose = pose; }
  setMood(m) {
    if (this.mood === m) return;
    this.mood = m;
    const M = this.R.mouth;
    M.smile.visible = m === 'smile' || m === 'happy';
    M.open.visible = m === 'eat' || m === 'call';
    M.sad.visible = m === 'sad' || m === 'angry';
    const bz = m === 'angry' ? 0.45 : m === 'sad' ? -0.2 : 0.12;
    this.R.browL.rotation.z = Math.PI / 2 - bz; this.R.browR.rotation.z = Math.PI / 2 + bz;
  }
  /** dt giây; speed m/s (đi bộ). */
  update(dt, speed = 0) {
    const R = this.R, P = POSES[this.pose] || POSES.stand, c = this.cur, k = 1 - Math.exp(-dt * 9);
    this.t += dt;
    const walk = Math.min(1, speed / 1.4) * (this.pose === 'sit' || this.pose === 'eat' ? 0 : 1);
    this.ph += dt * (4 + speed * 3.2);
    const sw = Math.sin(this.ph) * 0.55 * walk, sw2 = Math.cos(this.ph);
    const g = (key, def = 0) => { c[key] = lerp(c[key] ?? def, P[key] ?? def, k); return c[key]; };
    const hipsY = g('hipsY'), thighX = g('thighX'), shinX = g('shinX'), armX = g('armX'), elbowX = g('elbowX', -0.12), armZ = g('armZ', 0.06);
    const spineX = g('spineX');
    const aRx = g('aRx', armX), aRz = g('aRz', 0), eRx = g('eRx', elbowX), aLx = g('aLx', armX), aLz = g('aLz', 0), eLx = g('eLx', elbowX);
    const breath = Math.sin(this.t * 2.1) * 0.012;
    // hông nhún theo bước
    R.hips.position.y = R.hipY + hipsY + Math.abs(Math.sin(this.ph)) * 0.035 * walk - 0.02 * walk;
    R.hips.rotation.y = sw * 0.12;
    R.spine.rotation.set(spineX + 0.05 * walk + breath, -sw * 0.18, 0);
    // chân
    R.lL.thigh.rotation.x = thighX - sw; R.lR.thigh.rotation.x = thighX + sw;
    R.lL.shin.rotation.x = shinX + Math.max(0, -sw2) * 0.9 * walk + 0.05 * walk;
    R.lR.shin.rotation.x = shinX + Math.max(0, sw2) * 0.9 * walk + 0.05 * walk;
    R.lL.foot.rotation.x = -(thighX + shinX) * (walk ? 0.3 : 1) * 0 + (this.pose === 'sit' || this.pose === 'eat' ? 0.05 : 0);
    R.lR.foot.rotation.x = R.lL.foot.rotation.x;
    // tay: các tư thế cầm nắm không vung
    const swingA = ['carry', 'call', 'cook', 'eat', 'wave', 'happy'].includes(this.pose) ? 0 : sw * 0.9;
    R.aL.sh.rotation.set(aLx + swingA + (this.pose === 'stand' ? breath * 2 : 0), 0, -(armZ + aLz));
    R.aR.sh.rotation.set(aRx - swingA + (this.pose === 'stand' ? breath * 2 : 0), 0, armZ + aRz);
    R.aL.elbow.rotation.x = eLx - Math.max(0, swingA) * 0.4;
    R.aR.elbow.rotation.x = eRx - Math.max(0, -swingA) * 0.4;
    // các động tác lặp
    if (this.pose === 'eat') { // gắp đưa lên miệng
      const e = (Math.sin(this.t * 3.2) + 1) / 2;
      R.aR.sh.rotation.x = -0.6 - e * 0.65; R.aR.elbow.rotation.x = -1.2 - e * 0.85;
      this.R.mouth.open.visible = e > 0.7; this.R.mouth.smile.visible = e <= 0.7;
      R.head.rotation.x = 0.15 - e * 0.12;
    } else if (this.pose === 'cook') {
      const e = Math.sin(this.t * 4);
      R.aR.sh.rotation.x = -0.9 + e * 0.12; R.aR.sh.rotation.y = e * 0.25;
    } else if (this.pose === 'wave' || this.pose === 'call') {
      R.aR.elbow.rotation.z = Math.sin(this.t * 8) * 0.35;
    } else if (this.pose === 'happy') {
      R.aL.elbow.rotation.z = Math.sin(this.t * 10) * 0.3; R.aR.elbow.rotation.z = -Math.sin(this.t * 10) * 0.3;
      R.hips.position.y += Math.abs(Math.sin(this.t * 8)) * 0.05;
    } else if (this.pose === 'angry') {
      R.hips.position.y += Math.abs(Math.sin(this.t * 6)) * 0.015;
      R.head.rotation.z = Math.sin(this.t * 6) * 0.08;
    } else {
      R.aR.elbow.rotation.z = 0; R.aL.elbow.rotation.z = 0; R.aR.sh.rotation.y = 0;
    }
    // đầu: nhìn quanh nhẹ khi đứng/ngồi chờ
    if (this.pose !== 'eat') {
      const idleLook = walk > 0.1 ? 0 : Math.sin(this.t * 0.6) * 0.35 * (Math.sin(this.t * 0.23) > 0 ? 1 : 0.2);
      R.neck.rotation.y = lerp(R.neck.rotation.y, this.lookYaw + idleLook, k * 0.6);
      if (this.pose !== 'angry') R.head.rotation.z = Math.sin(this.t * 1.3) * 0.03;
      R.head.rotation.x = lerp(R.head.rotation.x, this.pose === 'carry' ? 0.25 : 0, k);
    }
    // chớp mắt
    this.blinkT -= dt;
    let lid = this.mood === 'angry' ? 0.5 : this.mood === 'happy' ? 0.55 : 0.12;
    if (this.blinkT < 0) { lid = 1.05; if (this.blinkT < -0.12) this.blinkT = 2 + Math.random() * 3.5; }
    for (const l of R.lids) l.scale.y = lerp(l.scale.y, lid, this.blinkT < 0 ? 1 : k);
  }
}

// ---------------------------------------------------------------- đồ cầm tay
const bowlTex = (() => {
  if (typeof document === 'undefined' && typeof OffscreenCanvas === 'undefined') return null;
  const c = typeof document !== 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(256, 64);
  c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#fbfbf7'; x.fillRect(0, 0, 256, 64);
  x.strokeStyle = '#2d55a5'; x.lineWidth = 4;
  x.beginPath(); x.moveTo(0, 8); x.lineTo(256, 8); x.stroke();
  x.lineWidth = 2;
  for (let i = 0; i < 16; i++) { x.beginPath(); x.arc(i * 16 + 8, 34, 6, 0, Math.PI * 2); x.stroke(); x.beginPath(); x.moveTo(i * 16, 50); x.quadraticCurveTo(i * 16 + 8, 42, i * 16 + 16, 50); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

/** Tô sành men xanh trắng; fill: {noodle:'hu'|'mi', broth, items:[...], herbs:[...]} để vẽ phần bên trong. */
export function makeBowl(fill) {
  const g = new THREE.Group();
  const outer = lathe('bowl', [[0.001, 0], [0.045, 0], [0.05, 0.012], [0.095, 0.05], [0.12, 0.1], [0.118, 0.104], [0.09, 0.058], [0.04, 0.02], [0.001, 0.02]], 32);
  const m = new THREE.Mesh(outer, new THREE.MeshStandardMaterial({ map: bowlTex, roughness: 0.25, side: THREE.DoubleSide }));
  m.castShadow = true; g.add(m);
  if (fill) setBowlFill(g, fill);
  return g;
}
const FILL_COL = { tom: '#f08a5d', thit: '#b5654a', bovien: '#6b4a3a', xuong: '#e8d3b5', hoanh: '#f3e6c8', trung: '#f7ecd2', hanh: '#3fa34d', gia: '#f2f2dc' };
export function setBowlFill(g, f) {
  let inner = g.getObjectByName('fill');
  if (inner) g.remove(inner);
  inner = new THREE.Group(); inner.name = 'fill'; g.add(inner);
  const lv = f.broth === true ? 1 : Math.max(0, Math.min(1, +f.broth || 0)); // mức nước lèo 0..1
  if (lv > 0.02) {
    const b = new THREE.Mesh(geo('broth', () => new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2)), mat('#c98a3a', { roughness: 0.15, transparent: true, opacity: 0.88 }));
    b.position.y = 0.024 + lv * 0.064; const r = 0.044 + lv * 0.064; b.scale.set(r, 1, r); inner.add(b);
  }
  if (f.noodle) {
    const nm = mat(f.noodle === 'mi' ? '#f0c95a' : '#f6f1e4', { roughness: 0.6 });
    for (let i = 0; i < 9; i++) {
      const n = new THREE.Mesh(geo('nood', () => new THREE.TorusGeometry(0.04, 0.007, 5, 14)), nm);
      n.position.set(Math.cos(i * 2.4) * 0.04, 0.083 + (i % 3) * 0.004, Math.sin(i * 2.4) * 0.04); n.rotation.set(Math.PI / 2 + (i % 3) * 0.3, 0, i);
      inner.add(n);
    }
  }
  (f.items || []).forEach((it, i) => {
    const a = i * 2.1 + 0.5, r = 0.055;
    const shape = it === 'tom' ? geo('shrimp', () => new THREE.TorusGeometry(0.018, 0.009, 6, 10, Math.PI * 1.4)) : it === 'xuong' ? geo('bone', () => new THREE.CapsuleGeometry(0.012, 0.04, 4, 8).rotateZ(Math.PI / 2)) : sph(it === 'bovien' ? 0.018 : 0.02, 10, 8);
    const o = new THREE.Mesh(shape, mat(FILL_COL[it] || '#ccc', { roughness: 0.6 }));
    o.position.set(Math.cos(a) * r, 0.098, Math.sin(a) * r);
    if (it === 'thit' || it === 'hoanh') o.scale.set(1.4, 0.4, 1.1);
    inner.add(o);
  });
  (f.herbs || []).forEach((h) => {
    for (let i = 0; i < (h === 'gia' ? 7 : 9); i++) {
      const o = new THREE.Mesh(h === 'gia' ? geo('sprout', () => new THREE.CapsuleGeometry(0.004, 0.035, 3, 5).rotateZ(Math.PI / 2)) : geo('scal', () => new THREE.CylinderGeometry(0.006, 0.006, 0.006, 6)), mat(FILL_COL[h]));
      o.position.set(Math.cos(i * 1.7 + (h === 'gia' ? 1 : 0)) * 0.07 * Math.random(), 0.1, Math.sin(i * 1.7) * 0.07 * Math.random()); o.rotation.y = i;
      inner.add(o);
    }
  });
}

export function makeChopsticks() {
  const g = new THREE.Group();
  const m = mat('#c9a26a', { roughness: 0.7 });
  [-1, 1].forEach((s) => { const c = new THREE.Mesh(geo('chop', () => new THREE.CylinderGeometry(0.004, 0.006, 0.24, 6)), m); c.position.set(s * 0.008, -0.04, 0.06); c.rotation.x = 1.2; g.add(c); });
  return g;
}
