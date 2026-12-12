// Tách video online: trang riêng app/videosplit/, xử lý 100% trên trình duyệt.
(function () {
  GV.register({
    id: 'videosplit', type: 'tool', cat: 'Sáng tạo', name: 'Tách video', icon: '✂️',
    cover: 'img/cover-videosplit.webp', coverS: 'img/cover-videosplit-s.webp',
    desc: 'Tách video thành nhiều đoạn và điền số giây cho từng đoạn (hoặc chia mỗi N giây, chia K phần đều nhau). Chế độ Nhanh không mã hoá lại nên giữ nguyên chất lượng và xong trong vài giây; có chế độ Mã hoá lại để tương thích tối đa. Tải từng đoạn hoặc cả ZIP. Chạy ngay trên trình duyệt, file không tải lên đâu. Mở ở trang riêng.',
    mount(el) {
      const url = 'app/videosplit/';
      el.innerHTML = `<div class="tool" style="text-align:center;padding:40px 16px"><div style="font-size:3rem">✂️</div><p>Đang mở Tách video ở trang riêng…</p><p><a class="btn" href="${url}">Mở ngay</a></p></div>`;
      const t = setTimeout(() => location.replace(url), 60);
      return () => clearTimeout(t);
    }
  });
})();
