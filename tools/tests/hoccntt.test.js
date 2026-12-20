// Học CNTT (riêng tư) – app/hoccntt: chỉ admin xem được, nội dung nằm trong Firebase giả (adminfiles/hoccntt).
// Chạy: NODE_PATH=$(npm root -g) node tools/tests/hoccntt.test.js
const ROOT = require('path').resolve(__dirname, '..', '..');
const { chromium, devices } = require('playwright'); const { makeHub } = require('./hub');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
let pass = 0, fail = 0; const ok = (n, c, x) => { c ? pass++ : fail++; console.log((c ? 'OK   ' : 'FAIL ') + n + (c ? '' : ' -> ' + JSON.stringify(x))); };
(async () => {
  const mt = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2' };
  const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', mt[path.extname(f)] || 'application/octet-stream'); r.end(d); }); }).listen(8251);
  const URL = 'http://localhost:8251/app/hoccntt/'; const b = await chromium.launch(), hub = makeHub(), errs = [];
  const ctx = await b.newContext({ viewport: { width: 1300, height: 900 } }); const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/ERR_|Failed to load|404/.test(m.text()) && errs.push(m.text()));
  await hub.attach(p, 'anon-a'); await p.addInitScript({ path: path.join(__dirname, 'mock_shared.js') });
  const secret = 'BÍ-MẬT-' + Date.now(), body = Array.from({ length: 30000 }, (_, i) => `<p>Dòng ${i} Toán rời rạc – mệnh đề, tập hợp</p>`).join('\n');
  const html = `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>Trang thử</title></head><body><h1 id="h">${secret}</h1><script>document.title='đã chạy script';try{localStorage.setItem('hoc_test','1')}catch(e){}</script>${body}</body></html>`;
  const f1 = path.join(os.tmpdir(), 'hoc-test.html'); fs.writeFileSync(f1, html);

  await p.goto(URL); await p.waitForSelector('.msg h2'); await p.waitForTimeout(500);
  ok('khách: trang bị khoá', /riêng tư/i.test(await p.locator('.msg h2').innerText()) && await p.locator('iframe').count() === 0 && await p.locator('#pick').count() === 0, await p.locator('.msg').innerText());
  ok('khách: không có nút Thay/Xoá', await p.isHidden('#admbtns'));
  ok('khách: chưa có gì trong adminfiles', hub.tree.adminfiles === undefined);

  // tài khoản thường (chưa là admin)
  const uStu = await p.evaluate(async () => (await firebase.auth().createUserWithEmailAndPassword('stu@x.com', 'pw123456')).user.uid);
  await p.reload(); await p.waitForSelector('.msg h2'); await p.waitForTimeout(500);
  ok('tài khoản thường: vẫn bị khoá', /không phải quản trị/.test(await p.locator('.msg').innerText()) && await p.locator('#pick').count() === 0, await p.locator('.msg').innerText());

  // đăng nhập admin
  await p.evaluate(async () => { await firebase.auth().signOut(); });
  const uAdm = await p.evaluate(async () => (await firebase.auth().createUserWithEmailAndPassword('adm@x.com', 'pw123456')).user.uid);
  hub.tree.admins = { [uAdm]: { k: 's' } };
  await p.reload(); await p.waitForSelector('#pick'); await p.waitForTimeout(300);
  ok('admin: thấy khung tải file lên', await p.isVisible('#pick') && await p.isVisible('#admbtns'));
  await p.setInputFiles('#file', f1);
  await p.waitForSelector('iframe', { timeout: 30000 }); await p.waitForTimeout(600);
  const fr = p.frameLocator('iframe');
  ok('admin: tải lên xong, trang học hiện trong iframe', (await fr.locator('#h').innerText()) === secret);
  ok('script trong trang học chạy được', await p.evaluate(() => document.querySelector('iframe').contentDocument.title) === 'đã chạy script');
  const meta = hub.tree.adminfiles.hoccntt.meta, chunks = hub.tree.adminfiles.hoccntt.c;
  ok('lưu thành nhiều đoạn + meta khớp', meta.n === Object.keys(chunks).length && meta.n >= 3 && meta.len === html.length && meta.name === 'hoc-test.html', { n: meta.n, len: meta.len, html: html.length });
  ok('ghép lại đúng từng ký tự', Array.from({ length: meta.n }, (_, i) => chunks[i]).join('') === html);
  ok('tên file hiện trên thanh trên', /hoc-test\.html/.test(await p.locator('#name').innerText()));

  // mở lại: dùng bản lưu trong máy (IndexedDB), không tải lại các đoạn
  const saved = chunks[0]; hub.tree.adminfiles.hoccntt.c[0] = 'HỎNG';
  await p.reload(); await p.waitForSelector('iframe'); await p.waitForTimeout(500);
  ok('mở lại: dùng bản đã lưu trên máy (nhanh, không tải lại)', (await p.frameLocator('iframe').locator('#h').innerText()) === secret);
  hub.tree.adminfiles.hoccntt.c[0] = saved;

  // file không phải HTML bị từ chối, dữ liệu cũ còn nguyên
  const f2 = path.join(os.tmpdir(), 'hoc-bad.html'); fs.writeFileSync(f2, 'đây chỉ là văn bản thường');
  await p.setInputFiles('#file', f2); await p.waitForTimeout(500);
  ok('file không phải HTML bị từ chối, dữ liệu cũ giữ nguyên', hub.tree.adminfiles.hoccntt.meta.name === 'hoc-test.html' && await p.locator('iframe').count() === 1);

  // thay file mới
  const f3 = path.join(os.tmpdir(), 'hoc-new.html'); fs.writeFileSync(f3, '<!doctype html><html><body><h1 id="h">bản mới</h1></body></html>');
  await p.setInputFiles('#file', f3); await p.waitForTimeout(1500);
  ok('thay file: hiện bản mới, các đoạn cũ bị xoá', (await p.frameLocator('iframe').locator('#h').innerText()) === 'bản mới' && hub.tree.adminfiles.hoccntt.meta.n === 1 && Object.keys(hub.tree.adminfiles.hoccntt.c).length === 1);

  // xoá khỏi máy chủ
  p.once('dialog', (d) => d.accept()); await p.click('#remove'); await p.waitForSelector('#pick');
  ok('xoá khỏi máy chủ: adminfiles trống, quay lại khung tải lên', hub.tree.adminfiles === undefined || hub.tree.adminfiles.hoccntt === undefined);

  // đăng xuất → khoá lại, kể cả khi máy đã từng lưu bản sao
  await p.setInputFiles('#file', f1); await p.waitForSelector('iframe', { timeout: 30000 });
  await p.evaluate(async () => { await firebase.auth().signOut(); }); await p.reload(); await p.waitForSelector('.msg h2'); await p.waitForTimeout(400);
  ok('đăng xuất → khoá lại, không hiện iframe', await p.locator('iframe').count() === 0 && /riêng tư/i.test(await p.locator('.msg h2').innerText()));
  ok('đăng xuất → xoá luôn bản lưu trên máy', await p.evaluate(() => new Promise((ok) => { const r = indexedDB.open('hoccntt', 1); r.onsuccess = () => { const q = r.result.transaction('f').objectStore('f').get('blob'); q.onsuccess = () => ok(q.result === undefined); }; r.onerror = () => ok(true); })));

  // trang chủ: mục menu + thẻ chỉ hiện với admin
  const q = await ctx.newPage(); await hub.attach(q, 'anon-b'); await q.addInitScript({ path: path.join(__dirname, 'mock_shared.js') });
  q.on('pageerror', (e) => errs.push('home: ' + e.message));
  await q.goto('http://localhost:8251/index.html'); await q.waitForFunction(() => window.GV && GV.account); await q.waitForTimeout(1200);
  ok('trang chủ (khách): mục menu ẩn và không có thẻ', await q.evaluate(() => document.getElementById('navhoc').hidden === true && ![...document.querySelectorAll('.card')].some((c) => /hoccntt|Học CNTT/.test(c.innerHTML))));
  await q.evaluate(() => { GV.account.isAdmin = true; GV.account._cbs.forEach((f) => f()); });
  await q.waitForTimeout(300);
  ok('trang chủ (admin): mục menu “Học CNTT/Private Study” hiện', await q.evaluate(() => { const n = document.getElementById('navhoc'); return !n.hidden && /Private Study|Học CNTT/.test(n.textContent) && n.getAttribute('href') === '#/tool/hoccntt'; }));
  ok('không có lỗi JS', errs.length === 0, errs);

  const m = await b.newPage({ ...devices['Pixel 7'] }); await hub.attach(m, 'anon-c'); await m.addInitScript({ path: path.join(__dirname, 'mock_shared.js') }); await m.goto(URL); await m.waitForSelector('.msg h2');
  ok('điện thoại: không tràn ngang', await m.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0);
  await b.close(); srv.close(); console.log(`\n${pass} đạt, ${fail} lỗi`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
