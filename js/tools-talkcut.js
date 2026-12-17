// Cắt lặng Studio: trang riêng app/talkcut/, xử lý 100% trên trình duyệt.
(function () {
  GV.register({
    id: 'talkcut', type: 'tool', cat: 'Sáng tạo', name: 'Cắt lặng Studio', icon: '✂️',
    cover: 'img/cover-talkcut.webp', coverS: 'img/cover-talkcut-s.webp',
    desc: 'Tự cắt khoảng lặng cho video talking head, thêm phụ đề từ file .srt/.vtt (nhấn từ bằng *dấu sao*), text hook, đổi khung 9:16 hoặc 16:9 với nền mờ, chỉnh vùng cắt bằng chuột trên đường thời gian rồi xuất hàng loạt hoặc ghép nhiều clip thành một. Chạy ngay trên trình duyệt, video không rời khỏi máy bạn. Mở ở trang riêng.',
    mount(el) {
      const url = 'app/talkcut/';
      el.innerHTML = `<div class="tool" style="text-align:center;padding:40px 16px"><div style="font-size:3rem">✂️</div><p>Đang mở Cắt lặng Studio ở trang riêng…</p><p><a class="btn" href="${url}">Mở ngay</a></p></div>`;
      const t = setTimeout(() => location.replace(url), 60);
      return () => clearTimeout(t);
    }
  });
})();
