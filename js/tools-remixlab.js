// Remix Lab: remix nhạc trên trình duyệt (trang riêng app/remixlab/), file không tải lên đâu.
(function () {
  GV.register({
    id: 'remixlab', type: 'tool', cat: 'Sáng tạo', name: 'Remix Lab', icon: '🎛️',
    cover: 'img/cover-remixlab.webp', coverS: 'img/cover-remixlab-s.webp',
    desc: 'Studio remix nhạc ngay trên trình duyệt: đổi tốc độ và tông độc lập, EQ 3 dải, bộ lọc DJ, saturation, echo theo nhịp, reverb, âm thanh 8D, tiếng đĩa than, mở rộng stereo; 10 preset (Nightcore, Slowed + Reverb, Lo-fi, Vaporwave, 8D…) và preset tự lưu; vòng lặp A–B, phổ tần số, tự dò BPM; xuất WAV nhanh hơn thời gian thực. File không rời khỏi máy bạn. Mở ở trang riêng.',
    mount(el) {
      const url = 'app/remixlab/';
      el.innerHTML = `<div class="tool" style="text-align:center;padding:40px 16px"><div style="font-size:3rem">🎛️</div><p>Đang mở Remix Lab ở trang riêng…</p><p><a class="btn" href="${url}">Mở ngay</a></p></div>`;
      const t = setTimeout(() => location.replace(url), 60);
      return () => clearTimeout(t);
    }
  });
})();
