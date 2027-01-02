// Lễ hội và mùa theo ngày thật (thuần, không đụng tới hình). Âm lịch: thuật toán Hồ Ngọc Đức, cùng mã với js/games-tichduc.js.
const INT = Math.floor;
const jdn = (dd, mm, yy) => { const a = INT((14 - mm) / 12), y = yy + 4800 - a, m = mm + 12 * a - 3; return dd + INT((153 * m + 2) / 5) + 365 * y + INT(y / 4) - INT(y / 100) + INT(y / 400) - 32045; };
function newMoon(k) {
  const T = k / 1236.85, T2 = T * T, T3 = T2 * T, dr = Math.PI / 180; let J = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3; J += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3, P = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3, F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3, S = x => Math.sin(x * dr);
  const C = (0.1734 - 0.000393 * T) * S(M) + 0.0021 * S(2 * M) - 0.4068 * S(P) + 0.0161 * S(2 * P) - 0.0004 * S(3 * P) + 0.0104 * S(2 * F) - 0.0051 * S(M + P) - 0.0074 * S(M - P) + 0.0004 * S(2 * F + M) - 0.0004 * S(2 * F - M) - 0.0006 * S(2 * F + P) + 0.001 * S(2 * F - P) + 0.0005 * S(2 * P + M);
  const d = T < -11 ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3 : -0.000278 + 0.000265 * T + 0.000262 * T2; return J + C - d;
}
function sunLong(j) { const T = (j - 2451545) / 36525, T2 = T * T, dr = Math.PI / 180, M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2, L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2; let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M); DL += (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M); let L = (L0 + DL) * dr; L -= Math.PI * 2 * INT(L / (Math.PI * 2)); return L; }
const sl = d => INT(sunLong(d - 0.5 - 7 / 24) / Math.PI * 6), nm = k => INT(newMoon(k) + 0.5 + 7 / 24);
function m11(yy) { const k = INT((jdn(31, 12, yy) - 2415021) / 29.530588853); let n = nm(k); if (sl(n) >= 9) n = nm(k - 1); return n; }
function leapOff(a11) { const k = INT((a11 - 2415021.076998695) / 29.530588853 + 0.5); let last, i = 1, arc = sl(nm(k + i)); do { last = arc; i++; arc = sl(nm(k + i)); } while (arc !== last && i < 14); return i - 1; }
export function lunar(dd, mm, yy) {
  const dn = jdn(dd, mm, yy), k = INT((dn - 2415021.076998695) / 29.530588853); let ms = nm(k + 1); if (ms > dn) ms = nm(k);
  let a = m11(yy), b = a, ly; if (a >= ms) { ly = yy; a = m11(yy - 1); } else { ly = yy + 1; b = m11(yy + 1); }
  const diff = INT((ms - a) / 29); let lm = diff + 11, lp = 0; if (b - a > 365) { const lo = leapOff(a); if (diff >= lo) { lm = diff + 10; if (diff === lo) lp = 1; } }
  if (lm > 12) lm -= 12; if (lm >= 11 && diff < 4) ly--; return { d: dn - ms + 1, m: lm, y: ly, leap: lp, jd: dn };
}
const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'], CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tị', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];
// ngày Hoàng đạo theo tháng âm (cặp tháng n, n+6)
/* id dùng trong decor.js. tip: hệ số tiền boa; hi: lời chào; say: lời khách nói khi 5 sao */
export const FEST = {
  tet: { n: 'Tết Nguyên Đán', tip: 1.5, hi: 'Chúc mừng năm mới! Khách hay lì xì thêm đó', say: ['Chúc mừng năm mới, lì xì bạn nè!', 'Năm mới phát tài phát lộc nha!'], banner: 'CHÚC MỪNG NĂM MỚI', bc: ['#b3161b', '#ffdf6b'] },
  noel: { n: 'Giáng sinh', tip: 1.3, hi: 'Giáng sinh an lành! Phố đã lên đèn', say: ['Giáng sinh vui vẻ nha!', 'Merry Christmas, gửi bạn chút quà!'], banner: 'MỪNG GIÁNG SINH', bc: ['#0e5a38', '#ffffff'] },
  newyear: { n: 'Tết Dương lịch', tip: 1.3, hi: 'Chúc mừng năm mới! Tối nay có pháo hoa', say: ['Năm mới vui vẻ nha!', 'Happy New Year bạn ơi!'], banner: 'CHÀO NĂM MỚI', bc: ['#1b2f78', '#ffe07a'] },
  trungthu: { n: 'Trung thu', tip: 1.2, hi: 'Trung thu rồi, phố đầy lồng đèn', say: ['Trung thu vui vẻ, tặng bạn miếng bánh nè!', 'Chạy lẹ về rước đèn với con nha!'], banner: 'VUI HỘI TRĂNG RẰM', bc: ['#c2410c', '#fff1b8'] },
  cohon: { n: 'Tháng cô hồn', tip: .9, hi: 'Tháng cô hồn, tối chạy cẩn thận nghen', say: ['Tháng này chạy kỹ nha bạn!', 'May quá, tối vậy mà cũng có xe!'] },
  quockhanh: { n: 'Mừng ngày lễ lớn', tip: 1.2, hi: 'Ngày lễ lớn, phố rợp cờ đỏ sao vàng', say: ['Nghỉ lễ vui vẻ nha bạn!'], banner: 'CHÀO MỪNG NGÀY LỄ LỚN', bc: ['#c1121f', '#ffdd33'] },
  phatdan: { n: 'Phật đản', tip: 1.1, hi: 'Mùa Phật đản, phố treo đèn hoa sen', say: ['Chúc bạn nhiều bình an.'], banner: 'KÍNH MỪNG PHẬT ĐẢN', bc: ['#b0457f', '#fff3d0'] },
  halloween: { n: 'Halloween', tip: 1.1, hi: 'Halloween tới rồi, coi chừng ma bí ngô', say: ['Cho kẹo hay bị ghẹo nè!'], banner: 'HALLOWEEN', bc: ['#2a1538', '#ff8a1f'] },
  hoa: { n: 'Ngày tặng hoa', tip: 1.2, hi: 'Hôm nay phố bán đầy hoa, nhiều đơn tặng quà', say: ['Người yêu mình thích lắm, cảm ơn nha!', 'Hoa còn tươi nguyên, giỏi quá!'], banner: 'GỬI NGÀN YÊU THƯƠNG', bc: ['#d6336c', '#ffffff'] },
};
export const SEASON = { xuan: 'Mùa xuân', ha: 'Mùa hạ', thu: 'Mùa thu', dong: 'Mùa đông' };
export const seasonOf = d => ['xuan', 'ha', 'thu', 'dong'][INT(((d.getMonth() + 11) % 12) / 3)]; // tháng 2-4 xuân, 5-7 hạ, 8-10 thu, 11-1 đông
export function festOf(d) {
  const m = d.getMonth() + 1, n = d.getDate(), k = m * 100 + n, l = lunar(n, m, d.getFullYear()), a = l.leap ? 0 : l.m * 100 + l.d, in_ = (x, p, q) => x >= p && x <= q;
  if (in_(a, 1216, 1230) || in_(a, 101, 110)) return 'tet';
  if (in_(k, 427, 430) || in_(k, 501, 502) || in_(k, 830, 831) || in_(k, 901, 903)) return 'quockhanh';
  if (in_(k, 1208, 1226)) return 'noel'; if (k >= 1227 || k <= 104) return 'newyear';
  if (in_(k, 212, 214) || in_(k, 306, 308) || in_(k, 1018, 1020)) return 'hoa'; if (in_(k, 1025, 1031)) return 'halloween';
  if (in_(a, 408, 415)) return 'phatdan'; if (in_(a, 801, 816)) return 'trungthu'; if (l.m === 7) return 'cohon'; return '';
}
