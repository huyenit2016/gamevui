// Lõi lối chơi: khách hàng (FSM), đơn món, kho nguyên liệu, tiền, uy tín, đêm bán hàng, lưu máy.
import * as THREE from 'three';
import { makeCharacter, makeBowl, setBowlFill, makeChopsticks } from './char.js';
import { MENU, ING, UPGRADES, SAY, EXTRAS } from './data.js';
import * as SFX from './audio.js';

export const SAVE_KEY = 'hutieugo_v1';
export const NIGHT_START = 16, NIGHT_END = 24, NIGHT_SEC = 480; // ca bán 16:00 → 24:00 = 8 phút thật (chiều → hoàng hôn → đêm)
const CUST_TYPES = ['student', 'student', 'office', 'office', 'rider', 'grandma', 'tourist', 'kid'];
const TRAIT = { // kiên nhẫn ×, tiền boa ×, tốc độ đi
  student: [1.0, 0.8, 1.15], office: [0.8, 1.3, 1.25], rider: [0.7, 1.0, 1.35], grandma: [1.5, 0.9, 0.7], tourist: [1.2, 2.0, 1.0], kid: [0.9, 0.5, 1.1],
};
const pick = (a, r = Math.random) => a[Math.floor(r() * a.length) % a.length];

export function defaultSave() {
  return { v: 1, money: 300000, rep: 3, night: 1, stock: { hu: 20, mi: 20, nuoc: 30, tom: 15, thit: 20, trung: 20, bovien: 15, xuong: 15, hoanh: 15, hanh: 40, gia: 40 }, up: {}, char: 'vendorF', best: 0, served: 0, sound: true };
}
export function loadSave() {
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.v === 1) return { ...defaultSave(), ...s, stock: { ...defaultSave().stock, ...s.stock }, up: s.up || {} }; } catch (e) { /* bỏ qua */ }
  return defaultSave();
}
export function writeSave(S) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* bỏ qua */ } }

let UID = 1;
export class Game {
  constructor(scene, W, S, ui) {
    this.scene = scene; this.W = W; this.S = S; this.ui = ui;
    this.customers = []; this.cashPiles = [];
    this.carry = []; // tô đang bưng: {spec, mesh}
    this.running = false; this.time = NIGHT_START; this.spawnT = 3; this.knockT = 0; this.knockCD = 0;
    this.night = this.newNightStats();
    this.rain = 0; this.weather = null; this.forceRain = null;
    this.applyUpgrades();
  }
  newNightStats() { return { served: 0, angry: 0, revenue: 0, tips: 0, cost: 0, repStart: this.S.rep, perfect: 0 }; }
  applyUpgrades() {
    const U = this.S.up;
    this.W.tables.forEach((t) => { t.g.visible = t.id === 'table1' || !!U[t.id]; });
    this.W.lanterns.visible = !!U.lights;
  }
  activeSeats() { return this.W.tables.filter((t) => t.g.visible).flatMap((t) => t.seats); }
  colliders() { return this.W.colliders.concat(this.W.tables.filter((t) => t.g.visible).map((t) => t.col)); }
  carryMax() { return this.S.up.tray ? 2 : 1; }

  startNight() {
    this.time = NIGHT_START; this.spawnT = 2; this.running = true; this.night = this.newNightStats();
    this.weather = planWeather(this.S.night); this.rainAnnounced = false;
    this.customers.forEach((c) => this.scene.remove(c.root)); this.customers = [];
    this.cashPiles.forEach((p) => this.scene.remove(p.mesh)); this.cashPiles = [];
    this.clearCarry();
  }
  clearCarry() { this.carry.forEach((b) => b.mesh.parent && b.mesh.parent.remove(b.mesh)); this.carry = []; }

  knock() { // gõ mõ hút khách
    if (this.knockCD > 0) return false;
    this.knockCD = 3; this.knockT = this.S.up.speaker ? 24 : 12; SFX.knock(this.S.up.speaker ? 3 : 2);
    this.spawnT = Math.min(this.spawnT, 1.2);
    return true;
  }
  spawnInterval() {
    const rep = this.S.rep, h = this.time;
    const rush = h < 17.5 ? 1.35 : h >= 19 && h < 21.5 ? 0.75 : h >= 22.5 ? 1.25 : 1; // chiều vắng, cao điểm 19h–21h30
    let iv = 11 * rush / (0.45 + rep / 4);
    if (this.knockT > 0) iv *= 0.5;
    if (this.S.up.lights && h >= 18) iv /= 1.2;
    iv *= 1 + this.rain * (this.S.up.tarp ? 0.3 : 0.9); // mưa: ít người ra đường
    return iv;
  }

  /** Tạo một khách tới quán (nếu còn ghế trống). */
  spawn(type) {
    const free = this.activeSeats().filter((s) => !s.busy);
    if (!free.length) return null;
    const seat = pick(free);
    type = type || pick(CUST_TYPES);
    const c = makeCharacter(type);
    const tr = TRAIT[type] || [1, 1, 1];
    const side = Math.random() < 0.5 ? -1 : 1;
    c.root.position.set(side * 13, 0, 1.75);
    this.scene.add(c.root);
    const dishes = Object.keys(MENU);
    const dish = pick(dishes), extra = Math.random() < 0.55 ? EXTRAS[0] : pick(EXTRAS.slice(1));
    const cu = {
      id: UID++, type, ...c, seat, state: 'walk', path: [new THREE.Vector3(seat.pos.x, 0, 1.75), seat.pos.clone()],
      speed: 1.25 * tr[2], patMul: tr[0] * (this.S.up.lights ? 1.2 : 1), tip: tr[1], pat: 1, patMax: 1, t: 0,
      order: { dish, extra: extra.k, extraT: extra.t }, cooked: false, bowl: null, sayT: 0, say: '', exitX: -side * 14,
    };
    seat.busy = cu.id;
    cu.anim.set('stand');
    this.customers.push(cu);
    this.say(cu, pick(SAY.arrive), 2.5);
    return cu;
  }
  say(c, text, sec = 2.5) { c.say = text; c.sayT = sec; }
  orderText(c) { const d = MENU[c.order.dish]; return d.name + (c.order.extraT ? ', ' + c.order.extraT : ''); }

  // ------------------------------------------------ hành động của người chơi
  takeOrder(c) {
    if (c.state !== 'waitOrder') return false;
    c.state = 'waitFood'; c.pat = c.patMax = 70 * c.patMul; c.anim.set('sit');
    const line = pick(SAY.order).replace('{d}', MENU[c.order.dish].name.replace('Hủ tiếu ', '')).replace(', {x}', c.order.extraT ? ', ' + c.order.extraT : '').replace('{x}', c.order.extraT || 'nhiều nước nha');
    this.say(c, line, 3.2); SFX.order(); c.anim.setMood('smile');
    return true;
  }
  /** spec: {noodle, items[], herbs[], q (0..1 trụng)}; trả về tô đã nấu (vào tay người chơi). */
  cook(spec, forId) {
    if (this.carry.length >= this.carryMax()) return null;
    const st = this.S.stock;
    const need = [spec.noodle, 'nuoc', ...spec.items, ...spec.herbs];
    for (const k of need) if (!(st[k] > 0)) return { error: 'Hết ' + ING[k].name.toLowerCase() + '! Mua thêm ở chợ cuối đêm.' };
    let cost = 0; need.forEach((k) => { st[k]--; cost += ING[k].cost; });
    this.night.cost += cost;
    const mesh = makeBowl({ noodle: spec.noodle, broth: 1, items: spec.items, herbs: spec.herbs });
    const b = { spec, mesh, forId };
    this.carry.push(b);
    if (forId) { const c = this.customers.find((x) => x.id === forId); if (c) c.cooked = true; }
    SFX.pour();
    return b;
  }
  /** Chấm điểm tô so với đơn của khách: 0..1 */
  score(spec, order) {
    const d = MENU[order.dish];
    let s = 1;
    if (spec.noodle !== d.noodle) s -= 0.3;
    const want = new Set(d.items), got = new Set(spec.items);
    want.forEach((k) => { if (!got.has(k)) s -= 0.22; });
    got.forEach((k) => { if (!want.has(k)) s -= 0.08; });
    const wantH = order.extra === 'nohanh' ? ['gia'] : order.extra === 'nogia' ? ['hanh'] : ['hanh', 'gia'];
    ['hanh', 'gia'].forEach((h) => { if (wantH.includes(h) !== spec.herbs.includes(h)) s -= 0.12; });
    s -= (1 - (spec.q ?? 1)) * 0.3;          // độ chín sợi
    s -= (1 - (spec.bq ?? 1)) * 0.25;        // lượng nước lèo
    if (spec.drain === false) s -= 0.08;      // không xóc ráo → nước lạt
    return Math.max(0, Math.min(1, s));
  }
  deliver(c) {
    if (c.state !== 'waitFood' || !this.carry.length) return null;
    // ưu tiên tô nấu cho đúng khách này
    let i = this.carry.findIndex((b) => b.forId === c.id); if (i < 0) i = 0;
    const b = this.carry.splice(i, 1)[0];
    const sc = this.score(b.spec, c.order);
    c.bowl = b.mesh; b.mesh.position.copy(c.seat.bowlPos); b.mesh.rotation.set(0, 0, 0); this.scene.add(b.mesh);
    const ch = makeChopsticks(); ch.name = 'chop'; c.rig.holdR.add(ch);
    c.quality = sc; c.waitRatio = c.pat / c.patMax;
    c.state = 'eat'; c.t = 7 + Math.random() * 3; c.anim.set('eat'); c.anim.setMood('eat');
    this.say(c, sc >= 0.75 ? pick(SAY.happy) : pick(SAY.meh), 2.6);
    return sc;
  }
  collectCash(p) {
    const i = this.cashPiles.indexOf(p); if (i < 0) return 0;
    this.cashPiles.splice(i, 1); this.scene.remove(p.mesh);
    this.S.money += p.amount; this.night.revenue += p.amount - p.tip; this.night.tips += p.tip;
    SFX.coin();
    return p.amount;
  }

  // ------------------------------------------------ cập nhật mỗi khung hình
  update(dt) {
    if (this.knockCD > 0) this.knockCD -= dt;
    if (this.knockT > 0) this.knockT -= dt;
    if (this.running) {
      this.time += dt * (NIGHT_END - NIGHT_START) / NIGHT_SEC;
      this.rain = this.forceRain != null ? this.forceRain : rainAt(this.weather, this.time);
      if (this.rain > 0.15 && !this.rainAnnounced) { this.rainAnnounced = true; this.ui && this.ui.toast(this.S.up.tarp ? '🌧️ Trời đổ mưa! Bạt đã giăng – khách thích húp hủ tiếu nóng.' : '🌧️ Trời đổ mưa! Khách ngồi ngoài sẽ mau mất kiên nhẫn – mua bạt che ở chợ.'); }
      if (this.time < NIGHT_END - 0.4) {
        this.spawnT -= dt;
        if (this.spawnT <= 0) { this.spawn(); this.spawnT = this.spawnInterval() * (0.7 + Math.random() * 0.6); }
      }
    }
    for (const c of this.customers.slice()) this.updateCustomer(c, dt);
    for (const p of this.cashPiles) { p.mesh.rotation.y += dt * 2; p.mesh.position.y = p.y + Math.sin(performance.now() / 300) * 0.02; }
  }
  umbrella(c, on) {
    if (!!c.umb === on) return;
    if (on) { c.umb = makeUmbrella(c.rig.look.h, c.id); c.root.add(c.umb); }
    else { c.root.remove(c.umb); c.umb = null; }
  }
  walk(c, dt) {
    this.umbrella(c, this.rain > 0.2 && c.path.length > 0);
    const tgt = c.path[0]; if (!tgt) return true;
    const p = c.root.position, dx = tgt.x - p.x, dz = tgt.z - p.z, d = Math.hypot(dx, dz);
    const step = c.speed * dt;
    if (d <= step) { p.x = tgt.x; p.z = tgt.z; c.path.shift(); }
    else { p.x += dx / d * step; p.z += dz / d * step; const yaw = Math.atan2(dx, dz); c.root.rotation.y = lerpAng(c.root.rotation.y, yaw, Math.min(1, dt * 10)); }
    c.anim.update(dt, c.path.length ? c.speed : 0);
    return !c.path.length;
  }
  sitDown(c) {
    this.umbrella(c, false);
    const s = c.rig.look.h;
    c.root.position.set(c.seat.pos.x, 0.48 - s * (c.rig.hipY - 0.39), c.seat.pos.z);
    c.root.rotation.y = c.seat.face;
  }
  standUp(c) { c.root.position.y = 0; }
  updateCustomer(c, dt) {
    if (c.sayT > 0) c.sayT -= dt;
    switch (c.state) {
      case 'walk':
        if (this.walk(c, dt)) { c.state = 'waitOrder'; c.pat = c.patMax = 38 * c.patMul; this.sitDown(c); c.anim.set('call'); c.anim.setMood('call'); }
        return;
      case 'waitOrder':
      case 'waitFood': {
        c.pat -= dt * (1 + (this.S.up.tarp ? 0 : this.rain * 0.8));
        c.anim.update(dt, 0);
        if (c.state === 'waitOrder' && c.pat < c.patMax - 3 && c.anim.pose === 'call') { c.anim.set('sit'); c.anim.setMood('smile'); }
        if (c.pat < c.patMax * 0.35 && c.anim.mood !== 'sad') { c.anim.setMood('sad'); this.say(c, pick(SAY.wait), 2.4); }
        if (c.pat <= 0) this.leaveAngry(c);
        return;
      }
      case 'eat':
        c.t -= dt; c.anim.update(dt, 0);
        if (c.bowl && c.t < 2) c.bowl.getObjectByName('fill') && (c.bowl.getObjectByName('fill').visible = false);
        if (c.t <= 0) this.pay(c);
        return;
      case 'happy':
        c.t -= dt; c.anim.update(dt, 0);
        if (c.t <= 0) { c.state = 'leave'; c.anim.set('stand'); c.path = [new THREE.Vector3(c.seat.pos.x, 0, 1.75), new THREE.Vector3(c.exitX, 0, 1.75)]; }
        return;
      case 'angryLeave':
        c.t -= dt; c.anim.update(dt, 0);
        if (c.t <= 0) { c.state = 'leave'; c.anim.set('stand'); c.path = [new THREE.Vector3(c.root.position.x, 0, 1.75), new THREE.Vector3(c.exitX, 0, 1.75)]; }
        return;
      case 'leave':
        if (this.walk(c, dt)) this.remove(c);
    }
  }
  freeSeat(c) { if (c.seat && c.seat.busy === c.id) c.seat.busy = null; }
  remove(c) {
    this.scene.remove(c.root); this.freeSeat(c);
    if (c.bowl) this.scene.remove(c.bowl);
    this.customers.splice(this.customers.indexOf(c), 1);
  }
  leaveAngry(c) {
    this.freeSeat(c); this.standUp(c);
    c.state = 'angryLeave'; c.t = 1.6; c.anim.set('angry'); c.anim.setMood('angry');
    this.say(c, pick(SAY.angry), 2.4); SFX.angry();
    this.night.angry++; this.S.rep = clamp(this.S.rep - 0.2, 0, 5);
    // bỏ tô đã nấu cho khách này (nếu đang bưng) → vẫn giữ để giao người khác
    this.carry.forEach((b) => { if (b.forId === c.id) b.forId = null; });
    this.ui && this.ui.toast('😤 Khách bỏ đi vì chờ lâu! Uy tín −0,2');
  }
  pay(c) {
    const price = MENU[c.order.dish].price;
    const q = c.quality, w = c.waitRatio;
    const tip = Math.round((q >= 0.95 ? 5000 + w * 10000 : q >= 0.75 ? w * 6000 : 0) * c.tip * (1 + (this.S.up.tarp ? this.rain * 0.3 : 0)) / 1000) * 1000;
    const amount = q < 0.4 ? Math.round(price * 0.6 / 1000) * 1000 : price + tip;
    const dRep = q >= 0.95 ? 0.08 + w * 0.06 : q >= 0.75 ? 0.04 : q >= 0.4 ? -0.03 : -0.12;
    this.S.rep = clamp(this.S.rep + dRep, 0, 5);
    this.night.served++; this.S.served = (this.S.served || 0) + 1; if (q >= 0.95) this.night.perfect++;
    // tiền để lại trên bàn
    const mesh = cashMesh(); const y = 0.78; mesh.position.set(c.seat.bowlPos.x, y, c.seat.bowlPos.z); this.scene.add(mesh);
    this.cashPiles.push({ mesh, amount, tip: amount > price ? amount - price : 0, y, from: c.id });
    if (c.bowl) { c.bowl.getObjectByName('fill') && (c.bowl.getObjectByName('fill').visible = false); }
    const ch = c.rig.holdR.getObjectByName('chop'); ch && c.rig.holdR.remove(ch);
    this.freeSeat(c); this.standUp(c);
    c.state = 'happy'; c.t = 1.4; c.anim.set(q >= 0.75 ? 'happy' : 'stand'); c.anim.setMood(q >= 0.75 ? 'happy' : q >= 0.4 ? 'smile' : 'sad');
    if (q >= 0.75) SFX.happy();
    this.say(c, q >= 0.95 ? 'Tuyệt vời! Gửi cô tiền boa nè!' : q >= 0.75 ? 'Cảm ơn cô, ngon lắm!' : q >= 0.4 ? 'Cảm ơn…' : 'Sai món, trả một nửa thôi!', 2);
    // tô bẩn biến mất sau khi khách đi
    const bowl = c.bowl; c.bowl = null; setTimeout(() => this.scene.remove(bowl), 2500);
    this.ui && this.ui.paid && this.ui.paid(c, amount, dRep, q);
  }
  nightOver() { return this.running && this.time >= NIGHT_END && this.customers.every((c) => c.state === 'leave' || c.state === 'angryLeave' || c.state === 'happy'); }
  endNight() {
    this.running = false;
    // tiền còn trên bàn tự thu
    this.cashPiles.slice().forEach((p) => this.collectCash(p));
    const N = this.night; N.repEnd = this.S.rep; N.profit = N.revenue + N.tips - N.cost;
    this.S.best = Math.max(this.S.best || 0, N.revenue + N.tips);
    this.S.night++;
    writeSave(this.S);
    return N;
  }
  buyIng(k, packs = 1) { const c = ING[k].cost * ING[k].pack * packs; if (this.S.money < c) return false; this.S.money -= c; this.S.stock[k] = (this.S.stock[k] || 0) + ING[k].pack * packs; writeSave(this.S); return true; }
  buyUp(k) { const u = UPGRADES[k]; if (!u || this.S.up[k] || this.S.money < u.price || (u.need && !this.S.up[u.need])) return false; this.S.money -= u.price; this.S.up[k] = 1; this.applyUpgrades(); writeSave(this.S); return true; }
}

/** Lịch mưa của một ca: ~50% ca có một cơn mưa (giờ bắt đầu, độ dài, cường độ) – tái lập theo số ngày. */
export function planWeather(n) {
  let x = (n * 7919 + 13) % 2147483647; const r = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  r(); r();
  if (n <= 1 || r() > 0.5) return null; // ngày đầu luôn quang cho người mới
  const start = 16.6 + r() * 5.2, dur = 0.8 + r() * 1.8, peak = 0.45 + r() * 0.55;
  return { start, end: start + dur, peak };
}
export function rainAt(w, h) {
  if (!w || h < w.start || h > w.end) return 0;
  const ramp = 0.3, a = Math.min(1, (h - w.start) / ramp, (w.end - h) / ramp);
  return w.peak * a * a * (3 - 2 * a);
}
const UMB_COL = ['#2e6fb3', '#c0392b', '#f1c40f', '#8e44ad', '#16a085', '#e67e22', '#2c3e50'];
function makeUmbrella(h, id) {
  const g = new THREE.Group(); const top = 1.95 * h + 0.15;
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.26, 10, 1, true), new THREE.MeshStandardMaterial({ color: UMB_COL[id % UMB_COL.length], roughness: 0.5, side: THREE.DoubleSide }));
  canopy.position.y = top; canopy.castShadow = true; g.add(canopy);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.85, 6), new THREE.MeshStandardMaterial({ color: '#333' }));
  pole.position.y = top - 0.4; g.add(pole);
  g.position.set(0.16, 0, 0.12); g.rotation.z = -0.12;
  return g;
}

function cashMesh() {
  const g = new THREE.Group();
  const cols = ['#4aa3df', '#2bb673', '#d65a8f'];
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.006, 0.075), new THREE.MeshStandardMaterial({ color: cols[i], emissive: cols[i], emissiveIntensity: 0.35 })); m.position.y = i * 0.008; m.rotation.y = i * 0.4; g.add(m); }
  return g;
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function lerpAng(a, b, k) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * k; }
export { lerpAng, clamp, setBowlFill };
