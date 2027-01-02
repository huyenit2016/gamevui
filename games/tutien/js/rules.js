// Luật tu luyện (thuần, không đụng tới DOM): cảnh giới, linh dược, đan dược, nhiệm vụ tông môn, khảo hạch, lưu.
// Nhân vật, tông môn và cốt truyện đều tự sáng tác.
export const HERB = {
  thanh: { n: 'Thanh Linh Thảo', c: '#8fdc8a', d: 'Mọc quanh tông môn' },
  van: { n: 'Vân Chi', c: '#f0cf8e', d: 'Mọc ở Tùng Nhai' },
  tuyet: { n: 'Tuyết Liên', c: '#bfe6ff', d: 'Mọc ở Hàn Phong' },
  xich: { n: 'Xích Diễm Hoa', c: '#ff8a5c', d: 'Mọc ở Hỏa Nham' },
};
export const PILL = {
  tukhi: { n: 'Tụ Khí Đan', need: { thanh: 2, van: 1 }, lv: 1, d: 'Tăng tu vi', eff: [30, 48, 72], price: 14 },
  hoithan: { n: 'Hồi Thần Đan', need: { thanh: 1, tuyet: 1 }, lv: 2, d: 'Hồi thần thức', eff: [30, 45, 65], price: 12 },
  hotam: { n: 'Hộ Tâm Đan', need: { tuyet: 1, xich: 1, van: 1 }, lv: 3, d: 'Đỡ vỡ kinh mạch khi xung quan, độ kiếp', eff: [1, 2, 3], price: 22 },
  trucco: { n: 'Trúc Cơ Đan', need: { thanh: 2, van: 2, tuyet: 2, xich: 2 }, lv: 9, d: 'Dẫn thiên kiếp Trúc Cơ', eff: [1, 2, 3], price: 90 },
};
Object.assign(PILL, {
  hoinguyen: { n: 'Hồi Nguyên Đan', need: { thanh: 2, xich: 1 }, lv: 2, d: 'Hồi sinh lực và linh lực khi giao chiến', eff: [40, 60, 85], price: 12 },
  ketdan: { n: 'Kết Kim Đan', need: { van: 3, tuyet: 3, core: 4 }, lv: 1, rk: 1, d: 'Dẫn thiên kiếp Kết Đan', eff: [1, 2, 3], price: 260 },
  ngunganh: { n: 'Ngưng Anh Đan', need: { tuyet: 4, xich: 4, core: 9 }, lv: 1, rk: 2, d: 'Dẫn thiên kiếp Nguyên Anh', eff: [1, 2, 3], price: 700 },
  hoathan: { n: 'Hóa Thần Đan', need: { thanh: 5, van: 5, tuyet: 5, xich: 5, core: 16 }, lv: 1, rk: 3, d: 'Dẫn thiên kiếp Hóa Thần', eff: [1, 2, 3], price: 1800 },
});
export const MAT = { core: { n: 'Yêu đan', c: '#c98bff' }, ore: { n: 'Huyền thiết', c: '#8fa3b8' }, silk: { n: 'Linh ti', c: '#f2e6c0' } };
export const RANK = ['Luyện Khí', 'Trúc Cơ', 'Kết Đan', 'Nguyên Anh', 'Hóa Thần'], BREAK = ['trucco', 'ketdan', 'ngunganh', 'hoathan'];
export const GEAR = { // pháp bảo rèn được, mỗi món 4 bậc
  sword: { n: ['Kiếm sắt', 'Thanh Phong Kiếm', 'Huyền Quang Kiếm', 'Xích Tiêu Phi Kiếm', 'Vân Ẩn Tiên Kiếm'], d: 'Mỗi bậc thêm 30% sát thương', c: '#9fe0ff' },
  armor: { n: ['Áo vải', 'Hộ Tâm Kính', 'Huyền Giáp', 'Kim Lân Giáp', 'Thái Hư Pháp Y'], d: 'Mỗi bậc thêm 20% sinh lực', c: '#eac16a' },
  bell: { n: ['Chưa có chuông', 'Thanh Tâm Linh', 'Trấn Hồn Chung', 'Nguyệt Hoa Chung', 'Cửu Thiên Chung'], d: 'Mỗi bậc thêm 20% linh lực, hồi nhanh hơn', c: '#c98bff' },
};
export const gearCost = (k, t) => ({ ore: 3 + t * 3 + (k === 'sword' ? 1 : 0), silk: (k === 'sword' ? 1 : 2) + t * 2, core: t, stone: 20 + t * 45 });
export const canForge = (s, k) => s.gear[k] < 4 && Object.entries(gearCost(k, s.gear[k])).every(([m, n]) => (m === 'stone' ? s.stone : s.mat[m]) >= n);
export function forge(s, k) { if (!canForge(s, k)) return false; for (const [m, n] of Object.entries(gearCost(k, s.gear[k]))) if (m === 'stone') s.stone -= n; else s.mat[m] -= n; s.gear[k]++; return true; }
export function drawTali(s) { if (s.mat.silk < 1 || s.stone < 4) return false; s.mat.silk--; s.stone -= 4; s.tali += 3; return true; }
const T5 = (a, s) => a[s.rank] * (1 + .07 * (s.lv - 1) * (s.rank ? 1.6 : 1));
export const maxHp = s => Math.round(T5([100, 210, 400, 720, 1250], s) * (1 + .2 * s.gear.armor)), maxMp = s => Math.round(T5([80, 120, 170, 240, 330], s) * (1 + .2 * s.gear.bell)), atk = s => T5([9, 24, 50, 96, 175], s) * (1 + .3 * s.gear.sword);
export const FOE = { // yêu thú và tà tu, mạnh dần theo cảnh giới người chơi
  hon: { n: 'U hồn', hp: .9, dm: .7, v: 3.4, far: 0 }, ho: { n: 'Hồ yêu hóa hình', hp: 1.4, dm: .85, v: 3.1, far: 11 }, ta: { n: 'Tà tu đội nón', hp: 2.1, dm: 1.15, v: 2.7, far: 0 }, moc: { n: 'Mộc yêu lão quái', hp: 3.2, dm: 1.4, v: 2, far: 0 }, ma: { n: 'Huyết Ma Chân Nhân', hp: 15, dm: 1.7, v: 2.9, far: 13, boss: true },
};
export const foeStat = (k, rank) => ({ hp: Math.round([30, 92, 215, 440, 820][rank] * FOE[k].hp), dm: Math.round([8, 16, 30, 54, 92][rank] * FOE[k].dm) });
export function loot(s, k, r) { const b = FOE[k].boss, o = { stone: Math.round((b ? 30 : 3 + r() * 4) * (1 + s.rank)), core: b ? 3 + s.rank : r() < .5 ? 1 : 0, ore: b ? 4 : r() < .45 ? 1 : 0, silk: b ? 4 : r() < .4 ? 1 : 0, xp: Math.round((b ? 40 : 5) * (1 + s.rank)) }; s.stone += o.stone; for (const m in MAT) s.mat[m] += o[m]; for (const m of s.m) if (m.t === 'hunt' && !m.ok) m.p = Math.min(m.n, (m.p || 0) + 1); o.up = gain(s, o.xp); return o; }
export const GRADE = ['Hạ phẩm', 'Trung phẩm', 'Thượng phẩm'];
export const SHOP = [
  { id: 'mat', n: 'Bồ đoàn ngọc', p: 45, d: 'Mỗi lần tu luyện được thêm 25% tu vi' },
  { id: 'fan', n: 'Quạt lông hạc', p: 55, d: 'Lửa lò êm hơn, vùng lửa đẹp rộng thêm' },
  { id: 'soil', n: 'Linh thổ', p: 50, d: 'Mỗi luống thu thêm một cây' },
  { id: 'robe', n: 'Pháp y hộ thân', p: 80, d: 'Chịu sét tốt hơn khi độ kiếp' },
];
export const MAXLV = 9, GATES = [3, 6], LAMP = 3, TEST = 5;
export const maxLv = s => s.rank ? 3 : MAXLV, need = s => s.rank ? s.rank * (110 + s.lv * 50) : 40 + s.lv * 15;
export const realm = s => s.rank ? `${RANK[s.rank]} ${['sơ kỳ', 'trung kỳ', 'hậu kỳ'][s.lv - 1]}` : `Luyện Khí tầng ${s.lv}`;
export const fresh = (name = 'Đinh Tịch') => ({ v: 1, name, day: 1, h: 6, lv: 1, xp: 0, sp: 100, tox: 0, stone: 20, merit: 0, warn: 0, lamp: 1, herb: { thanh: 2, van: 0, tuyet: 0, xich: 0 }, pill: {}, up: {}, bed: [null, null, null, null, null, null], got: {}, m: [], story: {}, rank: 0, mat: { core: 0, ore: 0, silk: 0 }, gear: { sword: 0, armor: 0, bell: 0 }, tali: 3, won: false, over: false });
const num = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;
export function validSave(s) {
  if (!s || s.v !== 1 || typeof s.name !== 'string' || s.name.length > 24) return null;
  if (s.rank === undefined) { s.rank = s.won ? 1 : 0; if (s.won) { s.lv = 1; s.xp = 0; } s.mat = { core: 0, ore: 0, silk: 0 }; s.gear = { sword: 0, armor: 0, bell: 0 }; s.tali = 3; } // bản lưu cũ
  if (![0, 1, 2, 3, 4].includes(s.rank) || !num(s.tali, 0, 1e5) || !s.mat || !Object.keys(MAT).every(k => num(s.mat[k], 0, 1e6)) || !s.gear || !Object.keys(GEAR).every(k => [0, 1, 2, 3, 4].includes(s.gear[k])) || !num(s.lv, 1, maxLv(s))) return null; s.won = s.rank > 0;
  if (!num(s.day, 1, 1e5) || !num(s.h, 0, 24) || !num(s.lv, 1, MAXLV) || !num(s.xp, 0, 1e4) || !num(s.sp, 0, 100) || !num(s.tox, 0, 1e3) || !num(s.stone, 0, 1e7) || !num(s.merit, 0, 1e6) || !num(s.warn, 0, 9) || !num(s.lamp, 0, LAMP)) return null;
  if (!s.herb || !Object.keys(HERB).every(k => num(s.herb[k], 0, 1e5))) return null;
  if (!s.pill || !Object.entries(s.pill).every(([k, a]) => PILL[k] && Array.isArray(a) && a.length === 3 && a.every(n => num(n, 0, 1e5)))) return null;
  if (!Array.isArray(s.bed) || s.bed.length !== 6 || !s.bed.every(b => !b || (HERB[b.k] && num(b.d, 0, 1e5)))) return null;
  if (!Array.isArray(s.m) || !s.m.every(m => (m.t === 'herb' ? HERB[m.k] : m.t === 'pill' ? PILL[m.k] : ['rings', 'hunt'].includes(m.t)) && num(m.p || 0, 0, 99) && num(m.n, 1, 99) && num(m.merit, 0, 999) && num(m.stone, 0, 999))) return null;
  for (const k of ['up', 'got', 'story']) if (!s[k] || typeof s[k] !== 'object') return null;
  return s;
}
// Chờ xung quan: đầy tu vi ở tầng 3, 6 (bình cảnh) hoặc tầng 9 (chờ thiên kiếp)
const wall = s => s.lv === maxLv(s) || (!s.rank && GATES.includes(s.lv));
export const stuck = s => s.xp >= need(s) && wall(s);
export const atGate = s => stuck(s) && s.lv < maxLv(s);
export function gain(s, x) {
  const up0 = s.lv; s.xp += Math.round(x);
  while (s.xp >= need(s)) { if (wall(s)) { s.xp = need(s); break; } s.xp -= need(s); s.lv++; }
  return s.lv - up0;
}
// Tu luyện: q = 0..1 độ khớp hơi thở. Đan độc làm chậm tu luyện.
export const meditateGain = (s, q) => Math.round((18 + 26 * q) * (1 + s.rank * .9) * (s.up.mat ? 1.25 : 1) * (1 - Math.min(.6, s.tox * .12)));
export const gateOk = (s, q) => q >= .62 - .07 * bestPill(s, 'hotam'); // xung quan
export function gate(s, q) { const g = bestPill(s, 'hotam'), ok = gateOk(s, q); if (g) takePill(s, 'hotam'); if (ok) { s.xp = 0; s.lv++; } else s.xp = Math.round(s.xp * .7); return ok; }
export const stock = (s, k) => s.herb[k] ?? s.mat[k] ?? 0, item = k => HERB[k] || MAT[k];
export const canBrew = (s, k) => s.rank >= (PILL[k].rk || 0) && (s.rank || s.lv >= PILL[k].lv) && Object.entries(PILL[k].need).every(([h, n]) => stock(s, h) >= n);
export function spend(s, k) { for (const h in PILL[k].need) (HERB[h] ? s.herb : s.mat)[h] -= PILL[k].need[h]; }
// Chấm lò đan: q = phần thời gian lửa nằm trong vùng đẹp; trả về phẩm (-1 là hỏng)
export const brewGrade = q => q < .32 ? -1 : q < .58 ? 0 : q < .8 ? 1 : 2;
export function addPill(s, k, g) { (s.pill[k] ||= [0, 0, 0])[g]++; }
export const pills = (s, k) => (s.pill[k] || [0, 0, 0]).reduce((a, b) => a + b, 0);
export const bestPill = (s, k) => { const a = s.pill[k] || []; return a[2] ? 3 : a[1] ? 2 : a[0] ? 1 : 0; };
export function takePill(s, k, g = bestPill(s, k) - 1) { if (g < 0 || !s.pill[k]?.[g]) return false; s.pill[k][g]--; return true; }
export function eat(s, k, g) { // trả về câu báo, hoặc null nếu không uống được
  if (!['tukhi', 'hoithan'].includes(k) || (k === 'tukhi' && stuck(s)) || !takePill(s, k, g)) return null; const e = PILL[k].eff[g];
  if (k === 'hoithan') { s.sp = Math.min(100, s.sp + e); return `Thần thức hồi ${e}`; }
  const x = Math.round(e * (1 + s.rank * .6) * (1 - Math.min(.6, s.tox * .12))), up = gain(s, x); s.tox += 1; return `Tu vi tăng ${x}${up ? `, lên ${realm(s)}` : ''}`;
}
export function sell(s, k, g) { if (!takePill(s, k, g)) return 0; const p = Math.round(PILL[k].price * [1, 1.6, 2.5][g]); s.stone += p; return p; }
export const quota = day => 25 + Math.floor((day - 1) / TEST) * 10; // cống hiến phải nộp mỗi kỳ 5 ngày
export const daysLeft = s => (TEST - s.day % TEST) % TEST;
export function missions(s, r) {
  const hs = s.lv < 3 ? ['thanh', 'van'] : Object.keys(HERB), a = [], h = hs[r() * hs.length | 0], n = 2 + (r() * 2 | 0);
  a.push({ t: 'herb', k: h, n: h === 'thanh' ? n + 1 : n, merit: 7 + n, stone: 6 });
  const ps = Object.keys(PILL).filter(k => !BREAK.includes(k) && (s.rank || PILL[k].lv <= s.lv)), p = ps[r() * ps.length | 0]; a.push({ t: 'pill', k: p, n: 1, merit: 13 + PILL[p].lv * 2, stone: 12 });
  a.push({ t: 'rings', n: 8, merit: 10, stone: 10 }); if (s.rank || s.lv >= 2) a.push({ t: 'hunt', n: 4, p: 0, merit: 16, stone: 16 * (1 + s.rank) }); return a;
}
export const has = (s, m) => m.t === 'herb' ? s.herb[m.k] >= m.n : m.t === 'pill' ? pills(s, m.k) >= m.n : m.t === 'hunt' ? m.p >= m.n : false;
export function deliver(s, i, force) {
  const m = s.m[i]; if (!m || m.ok || !(force || has(s, m))) return null;
  if (m.t === 'herb') s.herb[m.k] -= m.n; if (m.t === 'pill') for (let j = 0; j < m.n; j++) takePill(s, m.k, (s.pill[m.k] || []).findIndex(x => x > 0));
  m.ok = true; s.merit += m.merit; s.stone += m.stone; return m;
}
export function buy(s, id) { const o = SHOP.find(x => x.id === id); if (!o || s.up[id] || s.stone < o.p) return false; s.stone -= o.p; s.up[id] = 1; return true; }
export const ripe = (s, i) => !!s.bed[i] && s.day - s.bed[i].d >= 2;
export function plant(s, i, k) { if (s.bed[i] || !HERB[k] || s.herb[k] < 1) return false; s.herb[k]--; s.bed[i] = { k, d: s.day }; return true; }
export function reap(s, i) { if (!ripe(s, i)) return 0; const b = s.bed[i], n = 3 + (s.up.soil ? 1 : 0); s.herb[b.k] += n; s.bed[i] = null; return n; }
// Ngủ qua ngày. Trả về sổ: kỳ khảo hạch nếu đến hạn
export function sleep(s, r) {
  const out = { day: s.day, test: null }; if (s.day % TEST === 0 && !s.won) { const q = quota(s.day), ok = s.merit >= q; out.test = { q, had: s.merit, ok }; if (ok) s.merit -= q; else { s.merit = 0; if (++s.warn >= 2) s.over = true; } }
  s.day++; s.h = 6; s.sp = 100; s.tox = Math.max(0, s.tox - 2); s.lamp = Math.min(LAMP, s.lamp + 1); s.got = {}; s.m = missions(s, r); return out;
}
export const canTrib = s => s.rank < 4 && s.lv === maxLv(s) && stuck(s) && pills(s, BREAK[s.rank]) > 0;
export function tribWin(s) { s.won = true; s.rank++; s.lv = 1; s.xp = 0; s.warn = 0; }
export function tribFail(s) { s.xp = Math.round(need(s) * .6); s.sp = 20; }
