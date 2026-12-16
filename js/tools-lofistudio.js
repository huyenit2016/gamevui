// Lofi Studio: tạo video lofi (ảnh nền của bạn + mưa/chớp/đồng hồ/nhạc) ngay trên trình duyệt, trang riêng app/lofistudio/.
(function () {
  GV.register({
    id: 'lofistudio', type: 'tool', cat: 'Sáng tạo', name: 'Lofi Studio', icon: '🌧️',
    cover: 'img/cover-lofistudio.webp', coverS: 'img/cover-lofistudio-s.webp',
    desc: 'Tạo video lofi / study / sleep từ ảnh nền của bạn: mưa động chỉ rơi trong khung cửa sổ, giọt nước trên kính, tia chớp kèm tiếng sấm, đồng hồ đếm ngược, logo neon, nhạc lặp liền mạch + tiếng mưa/gió/sóng. Xuất MP4 tới 10 phút ngay trên trình duyệt, miễn phí, file không tải lên đâu. Mở ở trang riêng. Mới: sao lấp lánh, sương mù, tiếng quán cà phê/đĩa than/gõ phím, đồng hồ Pomodoro (tập trung/nghỉ, có chuông), zoom chậm, mẫu của riêng bạn và lưu/mở dự án.',
    mount(el) {
      const url = 'app/lofistudio/';
      el.innerHTML = `<div class="tool" style="text-align:center;padding:40px 16px"><div style="font-size:3rem">🌧️</div><p>Đang mở Lofi Studio ở trang riêng…</p><p><a class="btn" href="${url}">Mở ngay</a></p></div>`;
      const t = setTimeout(() => location.replace(url), 60);
      return () => clearTimeout(t);
    }
  });
})();
