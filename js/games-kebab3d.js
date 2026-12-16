// Kebab Corner 3D: game 3D mô phỏng quầy Doner Kebab, trang riêng games/kebab3d/ (một file HTML, Three.js cục bộ).
(function () {
  GV.register({
    id: 'kebab3d', type: 'game', cat: 'Mô phỏng', name: 'Kebab Corner 3D', icon: '🥙',
    cover: 'img/cover-kebab3d.webp', coverS: 'img/cover-kebab3d-s.webp',
    desc: 'Mô phỏng quầy bánh mì Doner Kebab 3D: nướng cây thịt xoay, canh độ chín rồi lạng từng lát, làm bánh mì / cuốn / hộp đúng đơn, nướng giòn bằng máy ép, chan sốt, giao cho khách, nhập hàng và nâng cấp quầy. Chơi trên máy tính và điện thoại. Mở ở trang riêng.',
    mount(el) {
      const url = 'games/kebab3d/index.html';
      el.innerHTML = `<div style="padding:40px 16px;text-align:center"><div style="font-size:3rem">🥙</div><p>Đang mở Kebab Corner 3D ở trang riêng…</p><p><a class="btn" href="${url}">Mở ngay</a></p></div>`;
      const t = setTimeout(() => location.replace(url), 60);
      return () => clearTimeout(t);
    }
  });
})();
