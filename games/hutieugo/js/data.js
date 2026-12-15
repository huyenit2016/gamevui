// Dữ liệu game: thực đơn, nguyên liệu, giá, nâng cấp, lời thoại khách.
export const MENU = {
  namvang: { name: 'Hủ tiếu Nam Vang', icon: '🍤', noodle: 'hu', items: ['tom', 'thit', 'trung'], price: 45000 },
  bovien: { name: 'Hủ tiếu bò viên', icon: '🥩', noodle: 'hu', items: ['bovien'], price: 40000 },
  xuong: { name: 'Hủ tiếu xương', icon: '🍖', noodle: 'hu', items: ['xuong', 'thit'], price: 40000 },
  hoanhthanh: { name: 'Mì hoành thánh', icon: '🥟', noodle: 'mi', items: ['hoanh', 'thit'], price: 40000 },
};
export const ING = {
  hu: { name: 'Sợi hủ tiếu', icon: '🍜', cost: 3000, pack: 20 },
  mi: { name: 'Sợi mì trứng', icon: '🍝', cost: 3000, pack: 20 },
  nuoc: { name: 'Nước lèo (tô)', icon: '🥣', cost: 6000, pack: 30 },
  tom: { name: 'Tôm', icon: '🍤', cost: 5000, pack: 15 },
  thit: { name: 'Thịt nạc', icon: '🥓', cost: 4000, pack: 20 },
  trung: { name: 'Trứng cút', icon: '🥚', cost: 1500, pack: 20 },
  bovien: { name: 'Bò viên', icon: '🧆', cost: 5000, pack: 15 },
  xuong: { name: 'Xương ống', icon: '🍖', cost: 5000, pack: 15 },
  hoanh: { name: 'Hoành thánh', icon: '🥟', cost: 3500, pack: 15 },
  hanh: { name: 'Hành lá', icon: '🌿', cost: 500, pack: 40 },
  gia: { name: 'Giá', icon: '🌱', cost: 500, pack: 40 },
};
export const TOPPINGS = ['tom', 'thit', 'trung', 'bovien', 'xuong', 'hoanh'];
export const HERBS = ['hanh', 'gia'];

export const UPGRADES = {
  table2: { name: 'Thêm bàn inox thứ 2 (+3 ghế)', icon: '🪑', price: 600000, desc: 'Nhiều chỗ ngồi hơn, phục vụ được nhiều khách cùng lúc.' },
  table3: { name: 'Thêm bàn thứ 3 (+3 ghế)', icon: '🪑', price: 1200000, desc: 'Cần có bàn thứ 2.', need: 'table2' },
  tray: { name: 'Khay bưng 2 tô', icon: '🍱', price: 450000, desc: 'Bưng được 2 tô một lúc.' },
  pot: { name: 'Nồi nước lèo lớn', icon: '🍲', price: 500000, desc: 'Trụng mì nhanh hơn, vùng chín ngon rộng hơn.' },
  lights: { name: 'Dây đèn lồng + biển đèn', icon: '🏮', price: 700000, desc: 'Quán sáng đẹp: khách tới đông hơn, kiên nhẫn hơn.' },
  helper: { name: 'Thuê phụ bếp', icon: '🧑‍🍳', price: 1500000, desc: 'Có nút “Phụ bếp nấu”: nấu đúng đơn ngay lập tức.' },
  tarp: { name: 'Bạt che mưa', icon: '⛱️', price: 400000, desc: 'Giăng bạt khi trời mưa: khách vẫn ngồi lại, còn boa thêm vì thích húp nước lèo nóng.' },
  speaker: { name: 'Mõ gõ to', icon: '🥢', price: 300000, desc: 'Tiếng gõ vang xa, hút khách gấp đôi thời gian.' },
};

export const SAY = {
  arrive: ['Cô ơi, còn hủ tiếu không?', 'Cho con tô hủ tiếu nha!', 'Đói quá trời luôn!', 'Thơm quá đi!', 'Hello! Hủ tiếu, please!', 'Có chỗ ngồi không cô?'],
  order: ['Cho con tô {d}!', 'Một tô {d} nha!', '{d}, {x}!', 'Con lấy {d}, {x} nha cô!'],
  wait: ['Lâu quá vậy cô…', 'Sắp xong chưa cô ơi?', 'Đói run người rồi…'],
  happy: ['Ngon quá trời!', 'Nước lèo ngọt thanh!', 'Đúng vị luôn!', 'Mai con ghé nữa!', 'Delicious!'],
  meh: ['Cũng được…', 'Hơi lạt chút xíu.', 'Sai món rồi cô ơi…'],
  angry: ['Thôi, đi chỗ khác ăn!', 'Chờ hoài không thấy!', 'Hết kiên nhẫn rồi!'],
};
export const EXTRAS = [
  { k: 'none', t: '' },
  { k: 'nohanh', t: 'không hành' },
  { k: 'nogia', t: 'không giá' },
  { k: 'more', t: 'nhiều hành nhiều giá' },
];
export const fmtMoney = (v) => Math.round(v).toLocaleString('vi-VN') + 'đ';
