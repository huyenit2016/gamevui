// Luật "cuộc sống" (thuần, không đụng tới DOM): nhân vật, hãng xe hư cấu, cuốc xe, chi phí, nhiệm vụ ngày. Tiền tính theo nghìn đồng.
export const WHO = [
  { n: 'Hùng', age: 34, story: 'Bố hai con nhỏ, nghỉ xưởng gỗ rồi ra chạy xe.', perk: 'Dẻo dai: đỡ mệt hơn 25%', goal: 'Sửa mái nhà dột', need: 3200, live: [['Tiền trọ và điện nước', 65], ['Sữa và tiền học của con', 45]], cash: 220, tired: .75, msg: ['Vợ: Con bé được phiếu bé ngoan nè anh!', 'Vợ: Trời sắp tối, anh chạy chậm thôi nghen.', 'Con: Ba ơi mua cho con hộp bút màu nha!'] },
  { n: 'Minh', age: 21, story: 'Sinh viên năm ba, chạy buổi chiều kiếm học phí.', perk: 'Rành máy móc: tốn ít xăng hơn 30%', goal: 'Đóng học phí học kỳ', need: 2600, live: [['Tiền trọ ở ghép', 50], ['Ăn uống, đi lại', 35]], cash: 160, fuel: .7, msg: ['Mẹ: Ăn uống đàng hoàng nghe con.', 'Bạn cùng phòng: Mai nộp bài nhóm đó ông!', 'Mẹ: Má gửi ký khô cá lên, nhớ ra bến xe lấy.'] },
  { n: 'Linh', age: 25, story: 'Ban ngày phụ tiệm bánh, tối chạy xe góp vốn.', perk: 'Dễ mến: tiền boa thêm 35%', goal: 'Mở xe bánh mì của mình', need: 3000, live: [['Tiền trọ', 60], ['Góp vốn mua lò nướng', 35]], cash: 200, tip: 1.35, msg: ['Chị chủ tiệm: Mai có mẻ bánh mới, qua phụ chị nha.', 'Ba: Bữa nào rảnh về nhà ăn cơm nghe con gái.', 'Bạn thân: Xe bánh mì cũ người ta để lại rẻ lắm nè!'] },
  { n: 'Thảo', age: 28, story: 'Ở quê lên thành phố, tháng nào cũng gửi tiền về.', perk: 'Chạy êm: xe hư chậm hơn 35%', goal: 'Mua xe máy cho ba', need: 2900, live: [['Tiền trọ', 55], ['Gửi về quê', 45]], cash: 180, wear: .65, msg: ['Ba: Lúa năm nay trúng, con đừng lo.', 'Em trai: Chị Hai ơi em đậu đại học rồi!', 'Ba: Đi đường nhớ đội nón bảo hiểm cẩn thận.'] },
];
// Tên hãng do chủ dự án chọn (chỉ chữ + màu, không dùng logo). Giữ nguyên thứ tự vì bản lưu ghi theo số
export const BRAND = [
  { id: 'laxanh', n: 'GreenSM', c: '#0aa5a0', ink: '#fff', d: 'Xe điện chở khách', cut: .27, mix: { ride: .8, parcel: .2 }, ev: true, fare: 1.05, wait: 5, note: 'Sạc rẻ hơn đổ xăng một nửa. Chiết khấu 27%.' },
  { id: 'veo', n: 'Grap', c: '#0a8f45', ink: '#fff', d: 'Khách, đồ ăn, giao hàng đủ cả', cut: .25, mix: { ride: .4, food: .4, parcel: .2 }, fare: 1, wait: 3, note: 'Nổ cuốc liên tục. Chiết khấu 25%.' },
  { id: 'nang', n: 'Be', c: '#f2bd18', ink: '#231a02', d: 'Chở khách và giao hàng', cut: .18, mix: { ride: .65, parcel: .35 }, fare: 1, wait: 7, note: 'Chiết khấu thấp nhất, 18%. Cuốc thưa hơn.' },
  { id: 'comcam', n: 'Shoppe food', c: '#ec5a24', ink: '#fff', d: 'Chuyên giao đồ ăn', cut: .23, mix: { food: 1 }, fare: .95, wait: 4, tip: 1.4, note: 'Khách hay boa, nhưng phải chờ quán. Chiết khấu 23%.' },
];
export const UP = [
  { id: 'box', n: 'Thùng giữ nhiệt', p: 180, d: 'Đồ ăn nóng lâu, boa thêm 30%' }, { id: 'seat', n: 'Yên êm', p: 160, d: 'Khách ngồi thoải mái, dễ được 5 sao' },
  { id: 'coat', n: 'Áo mưa bộ', p: 90, d: 'Trời mưa không mau mệt' }, { id: 'tyre', n: 'Vỏ xe mới', p: 220, d: 'Thắng ăn hơn, đỡ hư khi va quẹt' }, { id: 'holder', n: 'Kẹp điện thoại', p: 70, d: 'Có thêm thời gian xem cuốc' },
];
export const TYPE = { ride: 'Chở khách', food: 'Giao đồ ăn', parcel: 'Giao hàng' };
const FOOD = [['Bánh mì Cô Tư', 'Bánh mì thịt nguội và cà phê sữa'], ['Quán phở Hương Xưa', 'Hai tô phở tái nạm'], ['Cơm tấm Sườn Nướng', 'Ba phần sườn bì chả'], ['Trà sữa Mây Hồng', 'Năm ly trân châu, ít đá'], ['Hủ tiếu Nam Vang', 'Hủ tiếu khô và giò heo'], ['Bánh xèo Bà Sáu', 'Bánh xèo tôm thịt'], ['Chè Khúc Bạch', 'Bốn ly chè khúc bạch']];
const PAR = [['Tiệm Quần áo Mai Lan', 'Túi quần áo'], ['Văn phòng phẩm 88', 'Hồ sơ gấp'], ['Nhà thuốc An Bình', 'Thuốc cảm'], ['Vựa trái cây Miền Tây', 'Thùng xoài'], ['Sạp hoa Dì Năm', 'Bó hoa sen']];
const TO = ['Chung cư Bình Minh', 'Trường Tiểu học Hoa Sen', 'Bệnh viện Quận', 'Văn phòng Tòa nhà Sao Mai', 'Chợ Chiều', 'Bến xe buýt', 'Quán karaoke Đêm Vui', 'Ký túc xá sinh viên', 'Rạp hát Ánh Trăng', 'Công viên Bờ Kè'];
const SAY = { ride: ['Chạy từ từ thôi nha, tui hơi sợ.', 'Tui trễ họp rồi, nhanh giúp nha!', 'Đi học thêm, nhớ dừng đúng cổng nghen.', 'Mới tan ca, mệt quá trời.', 'Lên bệnh viện thăm mẹ.'], food: ['Để ở bảo vệ giúp em.', 'Đừng để đổ nước nha.', 'Nhà có em bé, đừng bấm chuông.', 'Đói quá rồi, cảm ơn nhiều!'], parcel: ['Hàng dễ vỡ, nhẹ tay giúp.', 'Tới nơi gọi giúp mình.', 'Quà sinh nhật đó, giữ kỹ nha.'] };
const pick = (a, r) => a[r() * a.length | 0];
export const fresh = (who, brand) => ({ v: 1, who, brand, day: 1, cash: WHO[who].cash, rate: 5, trips: 0, fuel: 60, en: 100, bike: 90, up: {}, won: false, debt: 0, total: 0, m: null });
export function validSave(s) { return s && s.v === 1 && WHO[s.who] && BRAND[s.brand] && ['day', 'cash', 'rate', 'trips', 'fuel', 'en', 'bike', 'total'].every(k => Number.isFinite(s[k])) && s.up && typeof s.up === 'object' ? s : null; }
// Trời mưa: khoảng 1/3 số ngày, ngày 1 luôn tạnh; mưa từ giờ a tới giờ b
export function weather(day) { const h = (day * 2654435761 >>> 0) / 4294967296; if (day < 2 || h > .38) return null; const a = 16.3 + h * 6; return [a, a + 1.6]; }
export const living = s => WHO[s.who].live.reduce((a, b) => a + b[1], 0);
// Chỗ giao trong hẻm (main.js ghép thêm số hẻm)
const IN = ['Nhà trọ Cô Lài', 'Nhà Bác Tám', 'Phòng trọ sinh viên', 'Tiệm may Út Hiền', 'Nhà chị Ngọc', 'Nhà ông Bảy hớt tóc'];
export const fareOf = (s, t, d2, surge = 1) => Math.round((17 + d2 / 14) * BRAND[s.brand].fare * (t === 'food' ? 1.05 : t === 'parcel' ? .95 : 1) * surge);
export function makeOffer(s, r, near, surge = 1) { const B = BRAND[s.brand]; let u = r(), t = 'ride'; for (const k in B.mix) { t = k; if ((u -= B.mix[k]) <= 0) break; } const d1 = near ?? 90 + r() * 120, d2 = 200 + r() * 290, gross = fareOf(s, t, d2, surge), src = t === 'food' ? pick(FOOD, r) : t === 'parcel' ? pick(PAR, r) : [pick(TO, r), 'Một khách']; const al = r() < .34; let to = pick(al ? IN : TO, r); if (to === src[0]) to = 'Chung cư Hòa Bình';
  const adv = t === 'food' && r() < .5 ? 35 + (r() * 9 | 0) * 5 : 0, bom = s.trips > 0 && r() < (t === 'ride' ? .07 : .15); // adv: tiền ứng trước cho quán; bom: khách không nhận / huỷ cuốc
  return { al, adv: s.cash >= adv ? adv : 0, bom, t, from: src[0], what: src[1], to, d1, d2, gross, net: Math.round(gross * (1 - B.cut)), say: pick(SAY[t], r), i: r() * 4 | 0, surge }; }
// Chấm sao một cuốc: trễ giờ, va chạm, vượt đèn, (khách) thắng gấp / chạy nhanh
export function stars(o, s) { let v = 5; const late = o.time / o.limit; if (late > 1) v -= Math.min(2, (late - 1) * 3); v -= o.hits * 1.1 + o.reds * (o.t === 'ride' ? .8 : .2); if (o.t === 'ride') v -= Math.max(0, o.rough - (s.up.seat ? 3 : 1)) * .35; return Math.max(1, Math.round(v)); }
export function tipOf(o, st, s, r) { if (st < 5 || o.time > o.limit) return 0; const w = WHO[s.who].tip || 1, b = BRAND[s.brand].tip || 1; return r() < .62 ? Math.round((4 + r() * 10) * w * b * (o.t === 'food' && s.up.box ? 1.3 : 1)) : 0; }
// Khách bom hàng: việc tài xế có thể làm. Trả về {end, ok, cash, en, rate, m}
export function bomActs(o) { return [['call', o.calls ? `Gọi lại (còn ${3 - o.calls} lần)` : 'Gọi cho khách', o.calls >= 3], ['app', o.adv ? 'Báo app, xin hoàn tiền ứng' : 'Báo app, trả hàng về', !o.calls], ...(o.t === 'food' ? [['eat', 'Ăn luôn cho khỏi phí', !o.calls], ['give', 'Tặng cô bán vé số', !o.calls]] : [])]; }
export function bom(o, act, r) {
  if (act === 'call') { o.calls = (o.calls || 0) + 1; return r() < .33 ? { end: true, ok: true, m: 'Khách nghe máy rồi: “Xin lỗi, tui ngủ quên!”' } : { m: o.calls >= 3 ? 'Thuê bao quý khách vừa gọi… thôi, bom thật rồi.' : pick(['Chuông đổ hoài không ai nghe.', 'Khách tắt máy ngang.', 'Có người nghe rồi cúp luôn.'], r) }; }
  if (act === 'app') { const h = Math.round(o.net * .3); return { end: true, cash: o.adv + h, m: `App ${o.adv ? 'hoàn tiền ứng và ' : ''}hỗ trợ ${h}.000đ tiền xăng` }; }
  if (act === 'eat') return { end: true, en: 40, m: o.adv ? 'Bụng no mà ví xẹp. Coi như tự đãi mình' : 'Ăn tạm cho lại sức, chạy tiếp' };
  return { end: true, en: 12, rate: .06, m: 'Cô bán vé số cười hiền: “Cảm ơn con nghen!”' };
}
export function missions(s, r) { const B = BRAND[s.brand], lv = Math.min(3, s.day / 4 | 0), all = [{ k: 'trips', n: 4 + lv, w: 35, d: `Hoàn thành ${4 + lv} cuốc` }, { k: 'earn', n: 130 + lv * 30, w: 35, d: `Kiếm ${130 + lv * 30}.000đ tiền cuốc` }, { k: 'reds', n: 0, max: 1, w: 25, d: 'Không vượt đèn đỏ lần nào' }, { k: 'hits', n: 0, max: 1, w: 25, d: 'Không va quẹt' }, { k: 'five', n: 3, w: 30, d: 'Được 3 lần 5 sao' }, { k: 'ate', n: 1, w: 15, d: 'Ăn một bữa đàng hoàng' }, { k: 'stops', n: 2, w: 20, d: 'Dừng đèn đỏ đúng luật 2 lần' }, { k: 'alley', n: 1, w: 25, d: 'Giao 1 cuốc trong hẻm' }]; if (B.mix.ride) all.push({ k: 'ride', n: 2, w: 30, d: 'Chở 2 lượt khách' }); if (B.mix.food) all.push({ k: 'food', n: 2, w: 30, d: 'Giao 2 đơn đồ ăn' }); const out = []; while (out.length < 3) out.push(all.splice(r() * all.length | 0, 1)[0]); return out; }
export const missionOk = (m, d) => m.max ? (d[m.k] || 0) <= m.n && d.trips > 0 : (d[m.k] || 0) >= m.n;
// Chốt ngày: cộng thưởng nhiệm vụ, trừ chi phí sống; trả về các dòng sổ
export function closeDay(s, d) { const bonus = (s.m || []).filter(m => missionOk(m, d)).reduce((a, m) => a + m.w, 0), live = living(s); s.cash += bonus - live; const net = d.earn + d.tip + bonus - live - d.fuelCost - d.foodCost - d.fine - d.fix; s.total += Math.max(0, net); return { bonus, live, net }; }
export function newDay(s, r) { s.day++; s.en = Math.min(100, s.en + 75); s.m = missions(s, r); }
export const fuelPrice = s => BRAND[s.brand].ev ? .32 : .62; // nghìn đồng cho mỗi 1% bình
