// Xe Ôm Sài Gòn 3D: game nhập vai tài xế xe ôm công nghệ, trang riêng games/xeomsaigon/ (ES module, Three.js cục bộ).
(function () {
  GV.register({
    id: 'xeomsaigon', type: 'game', cat: 'Nhập vai', name: 'Xe Ôm Sài Gòn 3D', icon: '🛵',
    cover: 'img/cover-xeomsaigon.webp', coverS: 'img/cover-xeomsaigon-s.webp',
    desc: 'Nhập vai tài xế xe ôm công nghệ ở Sài Gòn: chọn 1 trong 4 nhân vật và 4 hãng, nhận cuốc chở khách, giao đồ ăn, dừng đèn đỏ, đổ xăng, ăn cơm, sửa xe, trả tiền trọ và để dành cho ước mơ. Chơi trên máy tính và điện thoại. Mở ở trang riêng.',
    mount(el) {
      const url = 'games/xeomsaigon/index.html';
      el.innerHTML = `<div style="padding:40px 16px;text-align:center"><div style="font-size:3rem">🛵</div><p>Đang mở Xe Ôm Sài Gòn 3D ở trang riêng…</p><p><a class="btn" href="${url}">Mở ngay</a></p></div>`;
      const t = setTimeout(() => location.replace(url), 60);
      return () => clearTimeout(t);
    }
  });
})();
