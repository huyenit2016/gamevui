// Tạo video từ nhạc MP3 (kiểu TikTok/Reels): trang riêng app/mp3video/, xử lý 100% trên trình duyệt.
(function () {
  GV.register({
    id: 'mp3video', type: 'tool', cat: 'Sáng tạo', name: 'Tạo video từ nhạc', icon: '🎵',
    desc: 'Biến file MP3 thành video có hình động theo nhạc: thanh phổ, phổ tròn quanh ảnh bìa, đường sóng, ảnh nảy theo bass. Chọn 16:9, 9:16 (TikTok/Reels) hoặc 1:1; có lời .lrc/.srt. Xuất MP4 bằng WebCodecs, file không được tải lên máy chủ. Mở ở trang riêng.',
    mount(el) {
      const url = 'app/mp3video/';
      el.innerHTML = `<div class="tool" style="text-align:center;padding:40px 16px"><div style="font-size:3rem">🎵</div><p>Đang mở Tạo video từ nhạc ở trang riêng…</p><p><a class="btn" href="${url}">Mở ngay</a></p></div>`;
      const t = setTimeout(() => location.replace(url), 60);
      return () => clearTimeout(t);
    }
  });
})();
