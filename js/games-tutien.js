// Vân Ẩn Tu Tiên 3D: nhập vai đệ tử tu tiên, trang riêng games/tutien/ (ES module, Three.js cục bộ).
(function () {
  GV.register({
    id: 'tutien', type: 'game', cat: 'Nhập vai', name: 'Vân Ẩn Tu Tiên 3D', icon: '🗡️',
    cover: 'img/cover-tutien.webp', coverS: 'img/cover-tutien-s.webp',
    desc: 'Từ phàm nhân tu tới Hóa Thần: ngự kiếm trên biển mây, hái linh dược, luyện đan, rèn pháp bảo, vẽ linh phù, trừ yêu thú ở Vạn Yêu Lâm, vào bí cảnh và vượt thiên kiếp. Chơi trên máy tính và điện thoại. Mở ở trang riêng.',
    mount(el) {
      const url = 'games/tutien/index.html';
      el.innerHTML = `<div style="padding:40px 16px;text-align:center"><div style="font-size:3rem">🗡️</div><p>Đang mở Vân Ẩn Tu Tiên 3D ở trang riêng…</p><p><a class="btn" href="${url}">Mở ngay</a></p></div>`;
      const t = setTimeout(() => location.replace(url), 60);
      return () => clearTimeout(t);
    }
  });
})();
