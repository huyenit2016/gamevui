// Cầu Lông 3D: đấu 1–1 online hoặc với máy, trang riêng games/caulong3d/ (model + ảnh giao diện dựng bằng Blender, tools/caulong3d).
(function () {
  GV.register({
    id: 'caulong3d', type: 'game', cat: 'Hành động', name: 'Cầu Lông 3D – Đấu 1–1', icon: '🏸', cover: 'img/cover-caulong3d.webp', coverS: 'img/cover-caulong3d-s.webp',
    desc: 'Cầu lông 3D đấu 1–1 online với bạn bè (mã sân, ghép nhanh) hoặc đấu máy 3 mức: phông cầu, đập cầu, bỏ nhỏ, chạm 11 hoặc 21 điểm. Chơi được trên điện thoại. Mở ở trang riêng.',
    mount(el) {
      const room = (location.hash.match(/caulong3d\/(\d{4})/) || [])[1], url = 'games/caulong3d/index.html' + (room ? '#' + room : '');
      el.innerHTML = `<div style="padding:40px 16px;text-align:center"><div style="font-size:3rem">🏸</div><p>Đang mở Cầu Lông 3D ở trang riêng…</p><p><a class="btn" href="${url}">Mở ngay</a></p></div>`;
      const t = setTimeout(() => location.replace(url), 60);
      return () => clearTimeout(t);
    }
  });
})();
