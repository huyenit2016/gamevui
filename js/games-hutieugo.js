// Hủ Tiếu Gõ 3D – Đêm Sài Gòn (Vietnam Street Food Simulator 3D): game 3D mô phỏng bán hủ tiếu gõ, trang riêng games/hutieugo/ (ES module, Three.js cục bộ).
(function () {
  GV.register({
    id: 'hutieugo', type: 'game', cat: 'Mô phỏng', name: 'Hủ Tiếu Gõ 3D – Đêm Sài Gòn', icon: '🍜',
    cover: 'img/cover-hutieugo.webp', coverS: 'img/cover-hutieugo-s.webp',
    desc: 'Vietnam Street Food Simulator 3D: bán hủ tiếu gõ trên vỉa hè Sài Gòn ban đêm. Gõ mõ gọi khách, nhận đơn, trụng mì, chan nước lèo, bưng tô ra bàn, thu tiền, giữ uy tín và nâng cấp quán. Mở ở trang riêng.',
    mount(el) {
      const url = 'games/hutieugo/index.html';
      el.innerHTML = `<div style="padding:40px 16px;text-align:center"><div style="font-size:3rem">🍜</div><p>Đang mở Hủ Tiếu Gõ 3D ở trang riêng…</p><p><a class="btn" href="${url}">Mở ngay</a></p></div>`;
      const t = setTimeout(() => location.replace(url), 60);
      return () => clearTimeout(t);
    }
  });
})();
