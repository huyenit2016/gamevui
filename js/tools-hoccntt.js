// Học CNTT (riêng tư): chỉ admin thấy. Nội dung nằm trong Firebase (adminfiles/hoccntt), trang bao ở app/hoccntt/.
(function () {
  GV.register({
    id: 'hoccntt', type: 'tool', cat: 'Học tập', name: 'Học CNTT (riêng tư)', icon: '🎓',
    desc: 'Trang học Toán rời rạc và Nhập môn lập trình dành riêng cho quản trị viên. Nội dung được lưu trong Firebase, chỉ tài khoản admin đọc được.',
    mount(el) {
      const url = 'app/hoccntt/';
      el.innerHTML = `<div class="tool" style="text-align:center;padding:40px 16px"><div style="font-size:3rem">🎓</div><p>Đang mở trang học riêng tư…</p><p><a class="btn" href="${url}">Mở ngay</a></p></div>`;
      const t = setTimeout(() => location.replace(url), 60);
      return () => clearTimeout(t);
    }
  });
})();
