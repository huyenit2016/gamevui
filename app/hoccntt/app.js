// Trang học riêng tư: nội dung nằm trong Firebase (adminfiles/hoccntt, chỉ admin đọc/ghi), KHÔNG nằm trong mã nguồn công khai.
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s), CH = 700000, MAXB = 12 * 1024 * 1024, PATH = 'adminfiles/hoccntt';
  let db = null, blobUrl = null;
  const status = (m, err) => { const s = $('#status'); if (s) { s.textContent = m; s.className = err ? 'err' : ''; } };
  const prog = (p) => { const w = $('#pw'); if (!w) return; w.hidden = p == null; if (p != null) $('#pb').style.width = Math.round(p * 100) + '%'; };
  const stageMsg = (h, p, extra) => { $('#stage').innerHTML = `<div class="msg"><h2></h2><p id="status"></p><div class="prog" id="pw" hidden><i id="pb"></i></div></div>`; $('#stage h2').textContent = h; $('#status').textContent = p; if (extra) $('#stage .msg').appendChild(extra); };
  function idb() { return new Promise((ok) => { try { const r = indexedDB.open('hoccntt', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch (e) { ok(null); } }); }
  const idbGet = async (k) => { const d = await idb(); if (!d) return null; return new Promise((ok) => { const q = d.transaction('f').objectStore('f').get(k); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); }); };
  const idbPut = async (k, v) => { const d = await idb(); if (!d) return; return new Promise((ok) => { const t = d.transaction('f', 'readwrite'); t.objectStore('f').put(v, k); t.oncomplete = () => ok(); t.onerror = () => ok(); }); };
  const idbDel = async (k) => { const d = await idb(); if (!d) return; return new Promise((ok) => { const t = d.transaction('f', 'readwrite'); t.objectStore('f').delete(k); t.oncomplete = () => ok(); t.onerror = () => ok(); }); };

  async function boot() {
    let f;
    try { f = await GV.fbInfo().fb(); } catch (e) { return stageMsg('Không kết nối được', e.message || String(e)); }
    db = f.db;
    if (!f.user || f.user.isAnonymous) return locked('Bạn chưa đăng nhập.');
    let isAdmin = false;
    try { isAdmin = (await db.ref('admins/' + f.uid).once('value')).exists(); } catch (e) { isAdmin = false; }
    if (!isAdmin) return locked('Tài khoản này không phải quản trị viên.');
    $('#admbtns').hidden = false;
    await show();
  }
  function locked(why) {
    idbDel('blob'); idbDel('at'); // đăng xuất / không phải admin: xoá bản lưu trên máy này
    const a = document.createElement('a'); a.className = 'btn'; a.href = '../../#/cms'; a.textContent = 'Đăng nhập ở trang quản trị'; a.style.display = 'inline-block'; a.style.marginTop = '12px';
    stageMsg('Trang riêng tư', why + ' Chỉ tài khoản admin mới xem được trang này.', a);
  }
  async function show() {
    const meta = (await db.ref(PATH + '/meta').once('value')).val();
    if (!meta || !meta.n) return uploader();
    $('#name').textContent = `${meta.name} · ${(meta.size / 1048576).toFixed(1)} MB`;
    let blob = await idbGet('blob'), cachedAt = await idbGet('at');
    if (!blob || cachedAt !== meta.at) {
      stageMsg('Đang tải trang học…', '0%'); prog(0);
      const parts = [];
      for (let i = 0; i < meta.n; i++) { parts.push((await db.ref(PATH + '/c/' + i).once('value')).val() || ''); status(`Đang tải… ${Math.round(((i + 1) / meta.n) * 100)}%`); prog((i + 1) / meta.n); }
      const text = parts.join('');
      if (text.length !== meta.len) return stageMsg('Dữ liệu chưa đủ', 'File trên máy chủ bị thiếu phần, hãy tải lại file lên.');
      blob = new Blob([text], { type: 'text/html;charset=utf-8' });
      await idbPut('blob', blob); await idbPut('at', meta.at);
    }
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = URL.createObjectURL(blob);
    $('#stage').innerHTML = ''; const fr = document.createElement('iframe'); fr.src = blobUrl; fr.title = 'Trang học'; $('#stage').appendChild(fr);
  }
  function uploader() {
    const b = document.createElement('div'); b.className = 'card';
    b.innerHTML = '<button class="p" id="pick">Chọn file .html để tải lên</button><p style="font-size:13px">File được lưu trong Firebase của bạn (nhánh <code>adminfiles/hoccntt</code>, chỉ admin đọc được), không nằm trong mã nguồn công khai. Tối đa 12 MB.</p>';
    stageMsg('Chưa có trang học', 'Tải file trang học (HTML đơn lẻ) lên để dùng.', b);
    $('#pick').onclick = () => $('#file').click();
  }
  async function upload(file) {
    if (!file) return;
    if (file.size > MAXB) return status('File quá lớn (tối đa 12 MB).', true);
    const text = await file.text();
    if (!/<html[\s>]/i.test(text.slice(0, 2000))) return status('Đây không phải file HTML.', true);
    if (!$('#status')) stageMsg('Đang tải lên…', '');
    const n = Math.ceil(text.length / CH), at = Date.now();
    try {
      await db.ref(PATH).remove();
      for (let i = 0; i < n; i++) { await db.ref(PATH + '/c/' + i).set(text.slice(i * CH, (i + 1) * CH)); status(`Đang tải lên… ${Math.round(((i + 1) / n) * 100)}%`); prog((i + 1) / n); }
      await db.ref(PATH + '/meta').set({ name: file.name.slice(0, 120), size: file.size, len: text.length, n, at });
    } catch (e) { return status('Tải lên lỗi: ' + (GV.fbInfo().explain ? GV.fbInfo().explain(e) : e.message), true); }
    await idbDel('blob'); await show();
  }
  $('#file').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; upload(f); };
  $('#replace').onclick = () => $('#file').click();
  $('#remove').onclick = async () => {
    if (!confirm('Xoá trang học khỏi máy chủ? (Bạn cần giữ file gốc để tải lên lại.)')) return;
    await db.ref(PATH).remove(); await idbDel('blob'); await idbDel('at'); $('#name').textContent = ''; uploader();
  };
  window.HOC = { boot };
  boot();
})();
