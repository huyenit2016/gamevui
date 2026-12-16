// Hủ Tiếu Gõ 3D – Đêm Sài Gòn: khởi tạo renderer, camera, điều khiển, HUD, bảng nấu, chợ.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildWorld, updateWorld, setEnv, updateWeather } from './world.js';
import { makeCharacter, makeBowl, setBowlFill } from './char.js';
import { MENU, ING, UPGRADES, TOPPINGS, fmtMoney } from './data.js';
import { Game, loadSave, writeSave, defaultSave, lerpAng, clamp } from './game.js';
import * as SFX from './audio.js';

const $ = (s) => document.querySelector(s);
const qs = new URLSearchParams(location.search);
const IS_TOUCH = qs.get('touch') === '1' || (matchMedia('(pointer:coarse)').matches && 'ontouchstart' in window);
if (IS_TOUCH) document.body.classList.add('touch');
const QKEY = 'hutieugo_q';
let qName = qs.get('q') || (() => { try { return localStorage.getItem(QKEY); } catch (e) { return null; } })() || (IS_TOUCH ? 'low' : 'mid');
if (!['low', 'mid', 'high'].includes(qName)) qName = 'mid';
const Q = { name: qName, level: { low: 0, mid: 1, high: 2 }[qName], shadows: qName !== 'low' };

// ---------------------------------------------------------------- renderer
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: Q.level > 0, powerPreference: 'high-performance', preserveDrawingBuffer: qs.has('shot') });
renderer.setPixelRatio(Math.min(devicePixelRatio, [1, 1.5, 2][Q.level]));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = Q.shadows; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 120);

// môi trường phản chiếu tối (cho inox/kim loại): vài mảng sáng ấm + lạnh
(() => {
  const env = new THREE.Scene(); env.background = new THREE.Color('#0d1222');
  const add = (c, i, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
  add('#ffb066', 3, 0, 4, 3, 3, 1.5); add('#ffcf8a', 2, -4, 3, -2, 2, 2); add('#62ffb0', 1, -5, 2, 1, 1.5, 0.6); add('#6f86c8', 0.8, 0, 8, 0, 12, 12);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, 0.02).texture; pm.dispose();
})();

const W = buildWorld(scene, Q);
let composer = null;
if (Q.level >= 2) {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(512, 512), 0.55, 0.5, 0.82));
  composer.addPass(new OutputPass());
}
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  composer && composer.setSize(w, h);
}
addEventListener('resize', resize); resize();

// ---------------------------------------------------------------- trạng thái
const S = loadSave();
SFX.setSound(S.sound !== false);
const UI = { toast, paid };
const G = new Game(scene, W, S, UI);
let player = null, pAnim = null, pRig = null;
function makePlayer() {
  if (player) scene.remove(player);
  const c = makeCharacter(S.char || 'vendorF', seeded(7));
  player = c.root; pAnim = c.anim; pRig = c.rig;
  player.position.set(0.3, 0, -1.2); player.rotation.y = 0.2;
  scene.add(player);
  G.carry.forEach((b, i) => (i ? pRig.holdL : pRig.holdR).add(b.mesh));
}
function seeded(s) { return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
makePlayer();

let mode = 'title'; // title | play | cook | pause | sum
const TITLE_H = +(qs.get('h') || 18.25), TITLE_RAIN = +(qs.get('rain') || 0);
if (qs.has('rain')) G.forceRain = +qs.get('rain');
function forecast() {
  const w = G.weather; if (G.forceRain != null) return;
  setTimeout(() => toast(w ? `📻 Dự báo: khoảng ${Math.floor(w.start)}h${String(Math.round((w.start % 1) * 60)).padStart(2, '0')} trời mưa${w.peak > 0.75 ? ' to, có sấm sét' : ''}.` : '📻 Dự báo: hôm nay trời quang, không mưa.'), 2200);
}
const cam = { yaw: -0.4, pitch: 0.5, dist: 6.6, tx: 0, ty: 1, tz: -1 };
W.setDiorama(true);

// ---------------------------------------------------------------- điều khiển
const keys = {};
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  keys[e.code] = true;
  if (mode === 'play') {
    if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); doAction(); }
    if (e.code === 'KeyG') doKnock();
    if (e.code === 'Escape' || e.code === 'KeyP') openPause();
  } else if (mode === 'cook') {
    if (e.code === 'Escape') closeCook();
    if (e.code === 'Space' && !e.repeat) { e.preventDefault(); if (stepKey() === 'drain') shake(); else holdDown(); }
    if (e.code === 'Enter') { e.preventDefault(); if (!$('#cookGo').hidden) $('#cookGo').click(); else $('#cookNext').click(); }
    if (e.code === 'Backspace') $('#cookBack').click();
  } else if (mode === 'pause' && e.code === 'Escape') resume();
});
addEventListener('keyup', (e) => { keys[e.code] = false; if (mode === 'cook' && e.code === 'Space') holdUp(); });
addEventListener('blur', () => releaseInput());

const joy = { id: null, x: 0, y: 0, cx: 0, cy: 0 };
const joyEl = $('#joy'), joyKnob = joyEl.querySelector('i');
joyEl.addEventListener('pointerdown', (e) => { e.preventDefault(); joy.id = e.pointerId; const r = joyEl.getBoundingClientRect(); joy.cx = r.left + r.width / 2; joy.cy = r.top + r.height / 2; joyEl.setPointerCapture(e.pointerId); joyMove(e); });
joyEl.addEventListener('pointermove', (e) => { if (e.pointerId === joy.id) joyMove(e); });
const joyEnd = (e) => { if (e.pointerId !== joy.id) return; joyReset(); };
function joyReset() { joy.id = null; joy.x = joy.y = 0; joyKnob.style.transform = ''; }
joyEl.addEventListener('pointerup', joyEnd); joyEl.addEventListener('pointercancel', joyEnd); joyEl.addEventListener('lostpointercapture', joyEnd);
// đổi màn hình (nấu, tạm dừng, tổng kết, ẩn tab) thì thả cần + phím, kẻo nhân vật tự đi khi quay lại
function releaseInput() { joyReset(); for (const k in keys) keys[k] = false; }
document.addEventListener('visibilitychange', releaseInput);
function joyMove(e) {
  let dx = e.clientX - joy.cx, dy = e.clientY - joy.cy; const m = Math.hypot(dx, dy), R = 50;
  if (m > R) { dx *= R / m; dy *= R / m; }
  joy.x = dx / R; joy.y = dy / R; joyKnob.style.transform = `translate(${dx}px,${dy}px)`;
}
// kéo để xoay máy quay, chụm/cuộn để thu phóng
const drag = { id: null, x: 0, y: 0, pts: new Map(), pinch: 0 };
canvas.addEventListener('pointerdown', (e) => { drag.pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (drag.id == null) { drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; } SFX.initAudio(); });
canvas.addEventListener('pointermove', (e) => {
  const p = drag.pts.get(e.pointerId); if (!p) return;
  if (drag.pts.size === 2) {
    p.x = e.clientX; p.y = e.clientY; const [a, b] = [...drag.pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (drag.pinch) cam.dist = clamp(cam.dist * drag.pinch / d, 3.2, 10); drag.pinch = d; return;
  }
  p.x = e.clientX; p.y = e.clientY;
  if (e.pointerId !== drag.id || mode === 'title') return;
  cam.yaw = clamp(cam.yaw - (e.clientX - drag.x) * 0.006, -1.25, 1.25);
  cam.pitch = clamp(cam.pitch + (e.clientY - drag.y) * 0.004, 0.18, 1.05);
  drag.x = e.clientX; drag.y = e.clientY;
});
const dEnd = (e) => { drag.pts.delete(e.pointerId); drag.pinch = 0; if (e.pointerId === drag.id) drag.id = null; };
canvas.addEventListener('pointerup', dEnd); canvas.addEventListener('pointercancel', dEnd);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.dist = clamp(cam.dist * (1 + Math.sign(e.deltaY) * 0.1), 3.2, 10); }, { passive: false });

// ---------------------------------------------------------------- di chuyển + va chạm
const PR = 0.26;
function movePlayer(dt) { // chia bước nhỏ để máy FPS thấp vẫn đi đúng tốc độ và không xuyên vật cản
  let sp = 0; const n = Math.ceil(dt / 0.034);
  for (let i = 0; i < n; i++) sp = moveStep(dt / n);
  return sp;
}
function moveStep(dt) {
  let ix = 0, iz = 0;
  if (keys.KeyW || keys.ArrowUp) iz -= 1; if (keys.KeyS || keys.ArrowDown) iz += 1;
  if (keys.KeyA || keys.ArrowLeft) ix -= 1; if (keys.KeyD || keys.ArrowRight) ix += 1;
  ix += joy.x; iz += joy.y;
  let m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; m = 1; }
  const run = keys.ShiftLeft || keys.ShiftRight || Math.hypot(joy.x, joy.y) > 0.95;
  const sp = (run ? 3.6 : 2.6) * m;
  if (sp > 0.05) {
    // hướng theo máy quay
    const c = Math.cos(cam.yaw), s = Math.sin(cam.yaw);
    const wx = ix * c + iz * s, wz = -ix * s + iz * c;
    const p = player.position;
    p.x += wx * sp * dt; p.z += wz * sp * dt;
    collide(p);
    player.rotation.y = lerpAng(player.rotation.y, Math.atan2(wx, wz), Math.min(1, dt * 12));
  }
  return sp;
}
function collide(p) { for (let k = 0; k < 3; k++) collideOnce(p); }
function collideOnce(p) {
  p.x = clamp(p.x, -11, 11); p.z = clamp(p.z, -3, 2.45);
  for (const st of G.activeSeats()) { // ghế nhựa (và khách đang ngồi) là vật cản tròn
    const dx = p.x - st.pos.x, dz = p.z - st.pos.z, d = Math.hypot(dx, dz), R2 = PR + 0.2;
    if (d < R2) { const ux = d > 1e-5 ? dx / d : 0, uz = d > 1e-5 ? dz / d : 1; p.x = st.pos.x + ux * R2; p.z = st.pos.z + uz * R2; }
  }
  for (const b of G.colliders()) {
    const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1);
    const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
    if (d < PR) {
      if (d > 1e-5) { p.x = cx + dx / d * PR; p.z = cz + dz / d * PR; }
      else { // bên trong hộp: đẩy ra cạnh gần nhất
        const opts = [[b.x0 - PR - p.x, 0], [b.x1 + PR - p.x, 0], [0, b.z0 - PR - p.z], [0, b.z1 + PR - p.z]].sort((a, c) => Math.hypot(...a) - Math.hypot(...c))[0];
        p.x += opts[0]; p.z += opts[1];
      }
    }
  }
}

// ---------------------------------------------------------------- hành động theo ngữ cảnh
const actBtn = $('#act');
let curAct = null;
function findAction() {
  const p = player.position;
  let best = null, bd = 1.7;
  for (const c of G.customers) {
    if (c.state !== 'waitOrder' && !(c.state === 'waitFood' && G.carry.length)) continue;
    const d = Math.hypot(c.root.position.x - p.x, c.root.position.z - p.z);
    if (d < bd) { bd = d; best = c; }
  }
  if (best) return best.state === 'waitOrder' ? { k: 'take', c: best, t: 'TƯƠNG TÁC', h: 'Nhận đơn của khách' } : { k: 'give', c: best, t: 'GIAO MÓN', h: 'Bưng tô cho khách' };
  const dc = Math.hypot(p.x - W.cartFront.x, p.z - W.cartFront.z);
  if (dc < 1.5) {
    if (G.carry.length >= G.carryMax()) return { k: 'none', t: 'NẤU HỦ TIẾU', h: 'Tay đang bưng tô – mang ra cho khách trước đã' };
    return { k: 'cook', t: 'NẤU HỦ TIẾU', h: 'Nấu một tô hủ tiếu' };
  }
  return null;
}
function hintText() {
  const wo = G.customers.filter((c) => c.state === 'waitOrder').length;
  const wf = G.customers.filter((c) => c.state === 'waitFood' && !c.cooked).length;
  if (G.carry.length) return '🥣 Đang bưng tô – tới bàn khách đang chờ để giao';
  if (wo) return `❗ ${wo} khách đang gọi món – đi tới gần và bấm TƯƠNG TÁC`;
  if (wf) return `🍜 ${wf} đơn chưa nấu – về xe hủ tiếu bấm NẤU HỦ TIẾU`;
  if (G.cashPiles.length) return '💵 Có tiền khách để lại trên bàn – đi ngang qua để thu';
  if (G.running && !G.customers.length) return '🥢 Vắng khách? Bấm GÕ để gõ mõ gọi khách';
  return '';
}
function doAction() {
  SFX.initAudio();
  const a = curAct; if (!a) return;
  if (a.k === 'take') { G.takeOrder(a.c); faceTo(a.c.root.position); }
  else if (a.k === 'give') {
    const sc = G.deliver(a.c); faceTo(a.c.root.position);
    if (sc != null) { attachCarry(); toast(sc >= 0.95 ? '⭐ Hoàn hảo!' : sc >= 0.75 ? '👍 Đúng món' : sc >= 0.4 ? '😕 Chưa đúng ý khách' : '❌ Sai món!'); }
  } else if (a.k === 'cook') openCook();
  else if (a.k === 'none') toast(a.h);
}
function faceTo(v) { player.rotation.y = Math.atan2(v.x - player.position.x, v.z - player.position.z); }
function attachCarry() {
  [pRig.holdR, pRig.holdL].forEach((h) => [...h.children].forEach((o) => h.remove(o)));
  G.carry.forEach((b, i) => { b.mesh.position.set(0, -0.02, 0.06); b.mesh.rotation.set(0, 0, 0); (i ? pRig.holdL : pRig.holdR).add(b.mesh); });
}
actBtn.addEventListener('click', () => doAction());
function doKnock() { SFX.initAudio(); if (G.knock()) { toast(S.up.speaker ? '🥢 Cóc cóc cóc! Tiếng mõ vang xa…' : '🥢 Cóc cóc! Khách sắp tới…'); knockAnim = 0.5; } }
let knockAnim = 0;
$('#knock').addEventListener('click', doKnock);

// ---------------------------------------------------------------- bảng nấu chi tiết (6 bước)
// 1 chọn sợi → 2 trụng (giữ, thả trong vùng xanh) → 3 xóc ráo (chạm 3 lần) → 4 xếp topping → 5 chan nước lèo (giữ tới vạch) → 6 rắc rau → múc ra.
const STEPS = [['noodle', 'Sợi'], ['boil', 'Trụng'], ['drain', 'Xóc ráo'], ['top', 'Topping'], ['broth', 'Nước lèo'], ['herb', 'Rau']];
const CK = { forId: null, step: 0, noodle: null, items: new Set(), herbs: new Set(), boil: 0, boiling: false, q: null, shakes: 0, broth: 0, pouring: false, bq: null, spill: false };
const ZONE = () => (S.up.pot ? [0.52, 0.86] : [0.6, 0.8]);
const BZONE = [0.72, 0.9];
const COOK_POS = new THREE.Vector3(-0.3, 0, -1.3);
let prevBowl = null, strainer = null;
function makeStrainer() {
  const g = new THREE.Group();
  const h = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.34, 6), new THREE.MeshStandardMaterial({ color: '#8a5a2b', roughness: 0.7 })); h.position.y = -0.08; g.add(h);
  const net = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.11, 14, 1, true), new THREE.MeshStandardMaterial({ color: '#c9ccd1', metalness: 0.6, roughness: 0.4, wireframe: true })); net.position.y = -0.3; net.rotation.x = Math.PI; g.add(net);
  return g;
}
function openCook() {
  releaseInput(); mode = 'cook'; $('#cook').hidden = false; document.body.classList.add('cooking'); actBtn.classList.add('off');
  const pend = G.customers.filter((c) => c.state === 'waitFood' && !c.cooked);
  Object.assign(CK, { forId: pend[0] ? pend[0].id : null, step: 0, noodle: null, boil: 0, q: null, boiling: false, shakes: 0, broth: 0, pouring: false, bq: null, spill: false });
  CK.items.clear(); CK.herbs.clear();
  player.position.copy(COOK_POS); player.rotation.y = Math.PI; pAnim.set('cook');
  if (!prevBowl) { prevBowl = makeBowl(); prevBowl.position.set(0.32, 0.876, -1.95); }
  scene.add(prevBowl); updateBowl();
  strainer = strainer || makeStrainer(); pRig.holdR.add(strainer);
  renderCook();
}
function closeCook() {
  mode = 'play'; $('#cook').hidden = true; document.body.classList.remove('cooking'); CK.boiling = CK.pouring = false;
  prevBowl && scene.remove(prevBowl); strainer && strainer.parent && strainer.parent.remove(strainer);
  pAnim.set(G.carry.length ? 'carry' : 'stand');
}
function updateBowl() {
  if (!prevBowl) return;
  setBowlFill(prevBowl, { noodle: CK.step >= 3 ? CK.noodle : null, broth: CK.broth, items: [...CK.items], herbs: [...CK.herbs] });
}
const stepKey = () => STEPS[CK.step][0];
function canNext() {
  const k = stepKey();
  if (k === 'noodle') return !!CK.noodle;
  if (k === 'boil') return CK.q != null && !CK.boiling;
  if (k === 'broth') return CK.bq != null && !CK.pouring;
  return true;
}
function goStep(i) {
  if (i > CK.step && !canNext()) return;
  CK.step = clamp(i, 0, STEPS.length - 1);
  if (stepKey() === 'drain' || stepKey() === 'top' || stepKey() === 'broth' || stepKey() === 'herb') { strainer && strainer.parent && stepKey() !== 'drain' && strainer.parent.remove(strainer); }
  updateBowl(); renderCook();
}
function renderCook() {
  const st = S.stock, k = stepKey();
  const pend = G.customers.filter((c) => c.state === 'waitFood' && !c.cooked);
  $('#ordSel').innerHTML = pend.map((c) => `<button class="opt ${c.id === CK.forId ? 'on' : ''}" data-o="${c.id}">${MENU[c.order.dish].icon} ${MENU[c.order.dish].name.replace('Hủ tiếu ', 'HT ')}</button>`).join('') + `<button class="opt ${CK.forId == null ? 'on' : ''}" data-o="">Tô tự chọn</button>`;
  const c = G.customers.find((x) => x.id === CK.forId);
  if (c) { const d = MENU[c.order.dish]; $('#want').innerHTML = `<b>${d.icon} ${d.name}</b> · ${d.noodle === 'mi' ? 'sợi mì' : 'sợi hủ tiếu'} · ${d.items.map((x) => ING[x].icon + ' ' + ING[x].name).join(', ')}${c.order.extraT ? ` · <b style="color:#b3261e">${c.order.extraT}</b>` : ''}`; }
  else $('#want').textContent = 'Chưa có đơn chờ – nấu sẵn một tô tuỳ ý.';
  $('#stepBar').innerHTML = STEPS.map(([, t], i) => `<button class="stp ${i === CK.step ? 'on' : i < CK.step ? 'done' : ''}" data-s="${i}" ${i > CK.step ? 'disabled' : ''}>${i + 1}. ${t}</button>`).join('');
  let h = '';
  if (k === 'noodle') {
    h = `<div class="lab">Chọn loại sợi cho vào vợt</div><div class="row">${['hu', 'mi'].map((x) => `<button class="opt bigopt ${CK.noodle === x ? 'on' : ''}" data-n="${x}" ${st[x] > 0 ? '' : 'disabled'}>${ING[x].icon} ${x === 'hu' ? 'Hủ tiếu' : 'Mì trứng'}<small>còn ${st[x]}</small></button>`).join('')}</div>`;
  } else if (k === 'boil') {
    const z = ZONE();
    h = `<div class="lab">Nhúng vợt vào nồi nước sôi – giữ nút, thả khi vạch vào vùng xanh (chín tới)</div>
      <div class="meter" id="boilBar"><div class="z" style="left:${z[0] * 100}%;width:${(z[1] - z[0]) * 100}%"></div><div class="f" style="width:${CK.boil * 100}%"></div></div>
      <button id="boilBtn" class="hold ${CK.q != null ? 'done' : ''}">${CK.q == null ? 'Giữ để trụng' : CK.q >= 0.95 ? '✓ Sợi chín tới, dai ngon!' : CK.boil < z[0] ? '✓ Hơi sống (giữ tiếp để trụng thêm)' : '✓ Hơi nhũn'}</button>`;
  } else if (k === 'drain') {
    h = `<div class="lab">Xóc vợt cho ráo nước (chạm 3 lần) rồi trút sợi vào tô</div>
      <div class="dots">${[0, 1, 2].map((i) => `<i class="${i < CK.shakes ? 'on' : ''}"></i>`).join('')}</div>
      <button id="shakeBtn" class="hold ${CK.shakes >= 3 ? 'done' : ''}">${CK.shakes >= 3 ? '✓ Đã ráo nước' : '🫨 Xóc vợt'}</button>`;
  } else if (k === 'top') {
    h = `<div class="lab">Xếp topping lên mặt tô</div><div class="row">${TOPPINGS.map((x) => `<button class="opt ${CK.items.has(x) ? 'on' : ''}" data-t="${x}" ${st[x] > 0 ? '' : 'disabled'}>${ING[x].icon} ${ING[x].name}<small>${st[x]}</small></button>`).join('')}</div>`;
  } else if (k === 'broth') {
    h = `<div class="lab">Múc nước lèo chan vào tô – giữ nút, thả khi tới vạch (đừng để tràn)</div>
      <div class="meter" id="brothBar"><div class="z" style="left:${BZONE[0] * 100}%;width:${(BZONE[1] - BZONE[0]) * 100}%"></div><div class="f broth" style="width:${CK.broth * 100}%"></div></div>
      <button id="brothBtn" class="hold ${CK.bq != null ? 'done' : ''}" ${st.nuoc > 0 ? '' : 'disabled'}>${st.nuoc > 0 ? (CK.bq == null ? 'Giữ để chan nước lèo' : CK.spill ? '✓ Tràn ra ngoài một chút…' : CK.bq >= 0.95 ? '✓ Vừa tới vạch!' : '✓ Hơi ít nước (giữ tiếp để chan thêm)') : 'Hết nước lèo!'}</button>`;
  } else {
    h = `<div class="lab">Rắc hành lá, giá (theo ý khách)</div><div class="row">${['hanh', 'gia'].map((x) => `<button class="opt bigopt ${CK.herbs.has(x) ? 'on' : ''}" data-h="${x}" ${st[x] > 0 ? '' : 'disabled'}>${ING[x].icon} ${ING[x].name}<small>${st[x]}</small></button>`).join('')}</div>`;
  }
  $('#stepBody').innerHTML = h;
  const last = CK.step === STEPS.length - 1;
  $('#cookBack').disabled = CK.step === 0;
  $('#cookNext').hidden = last; $('#cookNext').disabled = !canNext();
  $('#cookNext').textContent = k === 'drain' && CK.shakes < 3 ? 'Bỏ qua ›' : 'Tiếp ›';
  $('#cookGo').hidden = !last;
  $('#cookGo').disabled = !(CK.noodle && CK.q != null && CK.bq != null) || G.carry.length >= G.carryMax();
  $('#helper').hidden = !(S.up.helper && c);
}
$('#cook').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.id === 'boilBtn' || b.id === 'brothBtn') return; // nút giữ dùng pointer
  SFX.click();
  if (b.dataset.o !== undefined) { CK.forId = b.dataset.o ? +b.dataset.o : null; }
  else if (b.dataset.s !== undefined) { goStep(+b.dataset.s); return; }
  else if (b.dataset.n) { if (CK.noodle !== b.dataset.n) { CK.noodle = b.dataset.n; CK.boil = 0; CK.q = null; } goStep(1); return; }
  else if (b.dataset.t) { CK.items.has(b.dataset.t) ? CK.items.delete(b.dataset.t) : CK.items.add(b.dataset.t); updateBowl(); }
  else if (b.dataset.h) { CK.herbs.has(b.dataset.h) ? CK.herbs.delete(b.dataset.h) : CK.herbs.add(b.dataset.h); updateBowl(); }
  else if (b.id === 'shakeBtn') { shake(); return; }
  else if (b.id === 'cookNext') { goStep(CK.step + 1); return; }
  else if (b.id === 'cookBack') { goStep(CK.step - 1); return; }
  else return;
  renderCook();
});
function shake() {
  if (CK.shakes >= 3) return;
  CK.shakes++; SFX.pour(0.25); shakeAnim = 0.25;
  renderCook();
  if (CK.shakes >= 3) setTimeout(() => mode === 'cook' && stepKey() === 'drain' && goStep(3), 350);
}
let shakeAnim = 0;
// nút giữ (trụng / chan nước lèo)
$('#stepBody').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('#boilBtn,#brothBtn'); if (!b || b.disabled) return;
  e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (er) { /* bỏ qua */ }
  holdDown();
});
$('#stepBody').addEventListener('pointerup', holdUp); $('#stepBody').addEventListener('pointercancel', holdUp);
function holdDown() { const k = stepKey(); if (k === 'boil') boilDown(); else if (k === 'broth') pourDown(); }
function holdUp() { if (CK.boiling) boilUp(); if (CK.pouring) pourUp(); }
function boilDown() { if (!CK.noodle || (CK.q != null && CK.boil >= ZONE()[0])) return; CK.boiling = true; SFX.bubble(); }
function boilUp() {
  if (!CK.boiling) return; CK.boiling = false;
  const [a, b] = ZONE(), v = CK.boil;
  CK.q = v >= a && v <= b ? 1 : v < a ? Math.max(0, 1 - (a - v) * 2.2) : Math.max(0.2, 1 - (v - b) * 3);
  renderCook();
}
function pourDown() { if (!(S.stock.nuoc > 0) || CK.spill || (CK.bq != null && CK.broth >= BZONE[0])) return; CK.pouring = true; SFX.pour(); }
function pourUp() {
  if (!CK.pouring) return; CK.pouring = false;
  const v = CK.broth;
  CK.bq = CK.spill ? 0.4 : v >= BZONE[0] && v <= BZONE[1] ? 1 : v < BZONE[0] ? Math.max(0, 1 - (BZONE[0] - v) * 2) : Math.max(0.5, 1 - (v - BZONE[1]) * 4);
  renderCook();
}
function cookTick(dt) {
  if (CK.boiling) {
    CK.boil = Math.min(1, CK.boil + dt * (S.up.pot ? 0.5 : 0.42));
    const f = document.querySelector('#boilBar .f'); if (f) f.style.width = CK.boil * 100 + '%';
    if (Math.random() < dt * 4) SFX.bubble();
    if (CK.boil >= 1) boilUp();
  }
  if (CK.pouring) {
    CK.broth = Math.min(1, CK.broth + dt * 0.45);
    const f = document.querySelector('#brothBar .f'); if (f) f.style.width = CK.broth * 100 + '%';
    if (CK.broth >= 1) { CK.spill = true; toast('💦 Tràn nước lèo rồi!'); pourUp(); }
    updateBowlBroth();
  }
}
function cookArms(dt) { // hoạt cảnh tay (chạy sau Animator): nhúng vợt khi trụng, xóc vợt
  const R = pRig;
  if (stepKey() === 'boil' || stepKey() === 'noodle') { R.aR.sh.rotation.x = -1.0 + (CK.boiling ? Math.sin(performance.now() / 120) * 0.08 : 0); R.aR.sh.rotation.y = 0.5; }
  if (stepKey() === 'drain' && shakeAnim > 0) { shakeAnim -= dt; R.aR.sh.rotation.x = -1.1 + Math.sin(shakeAnim * 60) * 0.25; }
}
let bLast = -1;
function updateBowlBroth() { const v = Math.round(CK.broth * 20); if (v !== bLast) { bLast = v; updateBowl(); } }
$('#cookGo').addEventListener('click', () => {
  if ($('#cookGo').disabled) return;
  finishCook({ noodle: CK.noodle, items: [...CK.items], herbs: [...CK.herbs], q: CK.q ?? 0, bq: CK.bq ?? 0, drain: CK.shakes >= 3 });
});
$('#helper').addEventListener('click', () => {
  const c = G.customers.find((x) => x.id === CK.forId); if (!c) return;
  finishCook(perfectSpec(c));
});
function perfectSpec(c) {
  const d = MENU[c.order.dish];
  return { noodle: d.noodle, items: [...d.items], herbs: c.order.extra === 'nohanh' ? ['gia'] : c.order.extra === 'nogia' ? ['hanh'] : ['hanh', 'gia'], q: 1, bq: 1, drain: true };
}
function finishCook(spec) {
  const r = G.cook(spec, CK.forId);
  if (!r) { toast('Tay đã đầy!'); return; }
  if (r.error) { toast(r.error); return; }
  closeCook(); attachCarry(); pAnim.set('carry');
  const good = spec.q >= 0.95 && spec.bq >= 0.95 && spec.drain;
  toast(good ? '🍜 Tô hủ tiếu nóng hổi, thơm phức!' : '🍜 Xong một tô!');
}
$('#cookX').addEventListener('click', closeCook);

// ---------------------------------------------------------------- HUD
const bubbles = $('#bubbles');
const bubEls = new Map();
const v3 = new THREE.Vector3();
function project(obj, up = 0.35) {
  obj.getWorldPosition(v3); v3.y += up; v3.project(camera);
  if (v3.z > 1) return null;
  return { x: (v3.x * 0.5 + 0.5) * innerWidth, y: (-v3.y * 0.5 + 0.5) * innerHeight };
}
function updateBubbles() {
  const seen = new Set();
  for (const c of G.customers) {
    seen.add(c.id);
    let el = bubEls.get(c.id);
    if (!el) { el = document.createElement('div'); el.className = 'bb'; el.innerHTML = '<div class="say" hidden></div><div class="ring" hidden><span></span></div>'; bubbles.appendChild(el); bubEls.set(c.id, el); }
    const p = project(c.rig.head, 0.32);
    if (!p || mode === 'title') { el.style.display = 'none'; continue; }
    el.style.display = ''; el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
    const say = el.firstChild, ring = el.lastChild;
    say.hidden = !(c.sayT > 0); if (!say.hidden && say.textContent !== c.say) say.textContent = c.say;
    const waiting = c.state === 'waitOrder' || c.state === 'waitFood';
    ring.hidden = !waiting;
    if (waiting) {
      const pc = Math.max(0, c.pat / c.patMax);
      ring.style.setProperty('--p', pc * 100 + '%'); ring.style.setProperty('--c', pc > 0.5 ? '#3ccf7a' : pc > 0.25 ? '#ffc94d' : '#e2463a');
      const ic = c.state === 'waitOrder' ? '❗' : MENU[c.order.dish].icon; ring.classList.toggle('ok', !!c.cooked);
      if (ring.firstChild.textContent !== ic) ring.firstChild.textContent = ic;
    }
  }
  for (const [id, el] of bubEls) if (!seen.has(id)) { el.remove(); bubEls.delete(id); }
  // tiền trên bàn
  for (const pl of G.cashPiles) {
    if (!pl.el) { pl.el = document.createElement('div'); pl.el.className = 'bb cash'; pl.el.textContent = '💵'; bubbles.appendChild(pl.el); }
    const p = project(pl.mesh, 0.25); if (p) { pl.el.style.left = p.x + 'px'; pl.el.style.top = p.y + 'px'; }
  }
}
function flyText(obj, text) {
  const p = project(obj, 0.4); if (!p) return;
  const el = document.createElement('div'); el.className = 'fly'; el.textContent = text; el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
  bubbles.appendChild(el); setTimeout(() => el.remove(), 1500);
}
function paid() { /* tiền nằm trên bàn, thu khi đi ngang */ }
function autoCollect() {
  const p = player.position;
  for (const pl of G.cashPiles.slice()) {
    if (Math.hypot(pl.mesh.position.x - p.x, pl.mesh.position.z - p.z) < 1.25) {
      flyText(pl.mesh, '+' + fmtMoney(pl.amount) + (pl.tip ? ' (boa ' + fmtMoney(pl.tip) + ')' : ''));
      pl.el && pl.el.remove(); G.collectCash(pl);
    }
  }
}
const stars = (r) => { const f = Math.round(r * 2) / 2; let s = ''; for (let i = 1; i <= 5; i++) s += f >= i ? '★' : f >= i - 0.5 ? '⯪' : '☆'; return s; };
let hudCache = '';
function updateHUD() {
  const h = Math.min(G.time, 24), hh = Math.floor(h), mm = Math.floor((h - hh) * 60 / 5) * 5;
  const tk = G.customers.filter((c) => c.state === 'waitFood').map((c) => {
    const d = MENU[c.order.dish], pc = Math.max(0, c.pat / c.patMax) * 100;
    return `<div class="tk ${c.cooked ? 'ok' : ''}"><b>${d.icon} ${d.name.replace('Hủ tiếu ', '')}</b>${c.order.extraT ? `<span class="x">${c.order.extraT}</span>` : '&nbsp;'}<div class="bar"><i style="width:${pc.toFixed(0)}%;background:${pc > 50 ? '#3ccf7a' : pc > 25 ? '#ffc94d' : '#e2463a'}"></i></div></div>`;
  }).join('');
  const key = [Math.round(S.money), S.rep.toFixed(2), hh, mm, S.night, tk, G.rain > 0.15].join('|');
  if (key === hudCache) return; hudCache = key;
  $('#money b').textContent = fmtMoney(S.money);
  $('#rep').textContent = stars(S.rep) + ' ' + S.rep.toFixed(1);
  $('#clock').textContent = `${G.rain > 0.15 ? '🌧️' : h < 17.4 ? '☀️' : h < 18.4 ? '🌇' : '🌙'} ${String(hh % 24).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  $('#nightN').textContent = 'Ngày ' + S.night;
  $('#tickets').innerHTML = tk;
}
let toastT = 0;
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 1800); }

// ---------------------------------------------------------------- màn hình
$('#chars').addEventListener('click', (e) => {
  const b = e.target.closest('[data-c]'); if (!b) return;
  S.char = b.dataset.c; writeSave(S); makePlayer(); paintChars(); SFX.initAudio(); SFX.click();
});
function paintChars() { document.querySelectorAll('#chars .ch').forEach((b) => b.classList.toggle('on', b.dataset.c === S.char)); $('#bStart').textContent = 'Bắt đầu bán · Ngày ' + S.night; }
paintChars();
$('#bStart').addEventListener('click', () => {
  SFX.initAudio();
  $('#start').hidden = true; $('#hud').hidden = false; mode = 'play'; W.setDiorama(false);
  G.startNight(); attachCarry(); pAnim.set('stand');
  try { if (!localStorage.getItem('hutieugo_how')) { localStorage.setItem('hutieugo_how', '1'); $('#how').hidden = false; mode = 'pause'; } } catch (e) { /* bỏ qua */ }
  setTimeout(() => G.running && !G.customers.length && G.spawn('student'), 1200);
  forecast();
});
$('#bHow').addEventListener('click', () => { $('#how').hidden = false; });
$('#bHow2').addEventListener('click', () => { $('#how').hidden = false; });
$('#bHowOk').addEventListener('click', () => { $('#how').hidden = true; if (mode === 'pause' && $('#pause').hidden) mode = 'play'; });
$('#bReset').addEventListener('click', () => {
  if (!confirm('Xoá tiến độ (tiền, kho, nâng cấp) và chơi lại từ đêm 1?')) return;
  Object.assign(S, defaultSave(), { char: S.char }); writeSave(S); G.applyUpgrades(); paintChars(); toast('Đã chơi lại từ đầu');
});
function openPause() { releaseInput(); mode = 'pause'; $('#pause').hidden = false; paintQ(); }
function resume() { $('#pause').hidden = true; mode = 'play'; }
$('#bPause').addEventListener('click', openPause);
$('#bResume').addEventListener('click', resume);
function paintQ() { document.querySelectorAll('#qSel .opt').forEach((b) => b.classList.toggle('on', b.dataset.q === Q.name)); }
$('#qSel').addEventListener('click', (e) => { const b = e.target.closest('[data-q]'); if (!b || b.dataset.q === Q.name) return; try { localStorage.setItem(QKEY, b.dataset.q); } catch (er) { /* bỏ qua */ } const u = new URL(location.href); u.searchParams.delete('q'); location.href = u.toString(); });
$('#bSound').addEventListener('click', () => { S.sound = !(S.sound !== false); SFX.initAudio(); SFX.setSound(S.sound); $('#bSound').textContent = S.sound ? '🔊' : '🔇'; writeSave(S); });
$('#bSound').textContent = S.sound !== false ? '🔊' : '🔇';
$('#bStock').addEventListener('click', () => {
  $('#stockList').innerHTML = Object.keys(ING).map((k) => `<div class="it"><b>${ING[k].icon} ${ING[k].name}</b><small>Còn ${S.stock[k] || 0} phần</small></div>`).join('');
  $('#stockScr').hidden = false; if (mode === 'play') mode = 'pause';
});
$('#bStockOk').addEventListener('click', () => { $('#stockScr').hidden = true; if (mode === 'pause' && $('#pause').hidden) mode = 'play'; });

let shopTab = 'ing', lastSum = null;
function showSummary(N) {
  releaseInput(); mode = 'sum'; lastSum = N; $('#hud').hidden = true; $('#cook').hidden = true;
  const dr = N.repEnd - N.repStart;
  $('#sumT').textContent = `🌙 Hết ngày ${S.night - 1}!`;
  $('#sumStat').innerHTML = `<span>🍜 Khách đã phục vụ</span><b>${N.served}${N.perfect ? ` (⭐ ${N.perfect} hoàn hảo)` : ''}</b>
    <span>😤 Khách bỏ đi</span><b>${N.angry}</b>
    <span>💵 Doanh thu</span><b>${fmtMoney(N.revenue)}</b>
    <span>🎁 Tiền boa</span><b>${fmtMoney(N.tips)}</b>
    <span>🧾 Nguyên liệu đã dùng</span><b>−${fmtMoney(N.cost)}</b>
    <span>📈 Lãi đêm nay</span><b style="color:${N.profit >= 0 ? '#3ccf7a' : '#e2463a'}">${fmtMoney(N.profit)}</b>
    <span>⭐ Uy tín</span><b>${stars(N.repEnd)} ${N.repEnd.toFixed(1)} (${dr >= 0 ? '+' : ''}${dr.toFixed(2)})</b>
    <span>💰 Tiền hiện có</span><b style="color:#ffc94d">${fmtMoney(S.money)}</b>`;
  renderShop(); $('#sum').hidden = false;
}
function renderShop() {
  document.querySelectorAll('#sum .tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === shopTab));
  if (shopTab === 'ing') {
    $('#shop').innerHTML = Object.keys(ING).map((k) => { const I = ING[k], c = I.cost * I.pack; return `<div class="it"><b>${I.icon} ${I.name}</b><small>Còn ${S.stock[k] || 0} · gói ${I.pack} phần</small><button data-buy="${k}" ${S.money < c ? 'disabled' : ''}>Mua ${fmtMoney(c)}</button></div>`; }).join('');
  } else {
    $('#shop').innerHTML = Object.keys(UPGRADES).map((k) => { const U = UPGRADES[k], own = !!S.up[k], lock = U.need && !S.up[U.need]; return `<div class="it ${own ? 'own' : ''}"><b>${U.icon} ${U.name}</b><small>${U.desc}</small><button data-up="${k}" ${own || lock || S.money < U.price ? 'disabled' : ''}>${own ? '✓ Đã có' : lock ? '🔒 Cần bàn 2' : fmtMoney(U.price)}</button></div>`; }).join('');
  }
  $('#sumStat').lastElementChild.textContent = fmtMoney(S.money);
}
$('#sum').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tab) { shopTab = b.dataset.tab; renderShop(); }
  else if (b.dataset.buy) { if (G.buyIng(b.dataset.buy)) { SFX.coin(); renderShop(); } }
  else if (b.dataset.up) { if (G.buyUp(b.dataset.up)) { SFX.happy(); toast('Đã nâng cấp: ' + UPGRADES[b.dataset.up].name); renderShop(); } }
});
$('#bNext').addEventListener('click', () => {
  $('#sum').hidden = true; $('#hud').hidden = false; mode = 'play';
  G.startNight(); attachCarry(); pAnim.set('stand'); player.position.set(0.3, 0, -1.2);
  toast(`☀️ Ngày ${S.night}: 16:00, đẩy xe ra vỉa hè!`); forecast();
});

// ---------------------------------------------------------------- vòng lặp
function camUpdate(dt) {
  let tx, ty, tz, yaw = cam.yaw, pitch = cam.pitch, dist = cam.dist, fov = innerWidth < innerHeight ? 58 : 45;
  if (mode === 'title') { // góc nhìn mô hình diorama như ảnh mẫu (nhìn chéo từ trái, ống kính dài)
    const t = performance.now() / 1000; yaw = -0.62 + Math.sin(t * 0.25) * 0.06; pitch = 0.5; fov = innerWidth < innerHeight ? 34 : 24;
    dist = innerWidth < innerHeight ? 21 : 17.5;
    const side = innerWidth > 820 ? -1.5 : 0; // dời mô hình sang phải nhường chỗ thẻ tiêu đề
    tx = 0.9 + Math.cos(yaw) * side; ty = innerWidth < innerHeight ? 0.2 : 1.1; tz = -0.6 - Math.sin(yaw) * side;
    if (cam.titleSnap !== false) { cam.tx = tx; cam.ty = ty; cam.tz = tz; cam.cy = yaw; cam.cp = pitch; cam.cd = dist; cam.titleSnap = false; }
  }
  else if (mode === 'cook') { tx = player.position.x; ty = 1.1; tz = player.position.z - 0.4; dist = Math.min(dist, 3.6); pitch = Math.max(pitch, 0.5); }
  else { tx = player.position.x; ty = 1.0; tz = player.position.z; }
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 5 + (mode === 'title' ? 1 : 0)); camera.updateProjectionMatrix(); }
  const k = 1 - Math.exp(-dt * 6);
  cam.tx += (tx - cam.tx) * k; cam.ty += (ty - cam.ty) * k; cam.tz += (tz - cam.tz) * k;
  cam.cy = cam.cy ?? yaw; cam.cp = cam.cp ?? pitch; cam.cd = cam.cd ?? dist;
  cam.cy += (yaw - cam.cy) * k; cam.cp += (pitch - cam.cp) * k; cam.cd += (dist - cam.cd) * k;
  camera.position.set(cam.tx + Math.sin(cam.cy) * Math.cos(cam.cp) * cam.cd, cam.ty + Math.sin(cam.cp) * cam.cd, cam.tz + Math.cos(cam.cy) * Math.cos(cam.cp) * cam.cd);
  if (mode !== 'title') { camera.position.z = Math.max(camera.position.z, -1.85); camera.position.y = Math.max(camera.position.y, 0.4); }
  camera.lookAt(cam.tx, cam.ty, cam.tz);
}
let tAll = 0;
function step(dt) {
  tAll += dt;
  updateWorld(W, dt, tAll);
  W.steam.update(dt, 1);
  const hNow = mode === 'title' ? TITLE_H : G.time, rain = mode === 'title' ? TITLE_RAIN : G.rain;
  setEnv(W, scene, hNow, rain, dt);
  if (updateWeather(W, dt, rain, player.position.x, !!S.up.tarp && rain > 0.05)) SFX.thunder();
  SFX.setRain(mode === 'pause' || mode === 'sum' ? rain * 0.3 : rain);
  if (mode === 'play' || mode === 'cook') {
    G.update(dt);
    let sp = 0;
    if (mode === 'play') {
      sp = movePlayer(dt); autoCollect();
      curAct = findAction();
      if (pAnim.pose === 'cook') pAnim.set(G.carry.length ? 'carry' : 'stand');
      if (knockAnim > 0) { knockAnim -= dt; pAnim.set('wave'); } else if (pAnim.pose === 'wave') pAnim.set(G.carry.length ? 'carry' : 'stand');
      if (!G.carry.length && pAnim.pose === 'carry') pAnim.set('stand');
      if (G.carry.length && pAnim.pose === 'stand') pAnim.set('carry');
    } else cookTick(dt);
    pAnim.update(dt, sp);
    if (mode === 'cook') cookArms(dt);
    if (G.nightOver()) showSummary(G.endNight());
  } else {
    pAnim.update(dt, 0);
    if (mode === 'title') G.customers.forEach((c) => c.anim.update(dt, 0));
  }
}
let last = performance.now(), hudT = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  step(dt);
  camUpdate(dt);
  if (composer) composer.render(); else renderer.render(scene, camera);
  if (mode !== 'title') updateBubbles();
  hudT -= dt;
  if (hudT <= 0 && !$('#hud').hidden) {
    hudT = 0.15; updateHUD();
    const a = curAct;
    actBtn.textContent = a ? a.t : 'TƯƠNG TÁC';
    actBtn.className = !a || a.k === 'none' ? 'off' : a.k === 'cook' ? 'cook' : a.k === 'give' ? 'give' : '';
    $('#hint').textContent = mode === 'cook' ? 'Phím: Space giữ (trụng/chan) hoặc xóc · Enter bước tiếp · Backspace quay lại · Esc đóng' : (a && a.k !== 'none' ? '👉 ' + a.h : (a ? a.h : hintText()));
    const kb = $('#knock'); kb.classList.toggle('boost', G.knockT > 0); kb.firstChild.style.setProperty('--cd', Math.max(0, G.knockCD / 3) * 100 + '%');
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------------------------------------------------------------- tay cầm kiểm thử
window.HTG = {
  G, W, S, Q, scene, camera, cam, keys, joy,
  get mode() { return mode; },
  get player() { return player; },
  get act() { return curAct; },
  tp(x, z) { player.position.set(x, 0, z); collide(player.position); curAct = findAction(); return curAct; },
  doAction, openCook, closeCook, finishCook, perfectSpec, CK, boilDown, boilUp, pourDown, pourUp, shake, goStep, renderCook,
  advance(sec, dtStep = 1 / 30) { for (let t = 0; t < sec; t += dtStep) step(dtStep); camUpdate(0.1); updateHUD(); return G.time; },
  spawn: (t) => G.spawn(t), setTime(h) { G.time = h; }, setRain(v) { G.forceRain = v; G.rain = v ?? 0; },
  start() { $('#bStart').click(); $('#how').hidden = true; mode = 'play'; },
};
