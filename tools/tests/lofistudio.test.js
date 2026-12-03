// Kiểm thử Lofi Studio (app/lofistudio): tải ảnh nền, vẽ vùng cửa sổ, nhạc demo, xem trước, tia chớp, xuất MP4.
// Chạy: NODE_PATH=$(npm root -g) node tools/tests/lofistudio.test.js [thư-mục-ra] [giây] [1080p|720p|vertical|square]
const { chromium } = require('playwright');
const fs = require('fs'), http = require('http'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..', '..');
const OUT = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'lofi-')), DUR = process.argv[3] || '10', FMT = process.argv[4] || '720p';
const IMG = path.join(ROOT, 'app/lofistudio/img/c-cat-cafe-night.webp');
const mt = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png' };
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', mt[path.extname(f)] || 'application/octet-stream'); r.end(d); }); }).listen(8197);
let pass = 0, fail = 0;
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); c ? pass++ : fail++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1500, height: 950 }, acceptDownloads: true });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto('http://localhost:8197/app/lofistudio/');
  await p.waitForFunction(() => window.LOFI);
  await p.waitForTimeout(800);
  const sum = () => p.evaluate(() => { const c = document.querySelector('#pv'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i += 997) s += d[i] + d[i + 1] + d[i + 2]; return s; });
  ok(await sum() > 450000, "xem trước vẽ ảnh mẫu (" + await sum() + ")");
  // tải ảnh nền của người dùng
  await p.setInputFiles('#fimg', IMG);
  await p.waitForTimeout(800);
  ok(await p.evaluate(() => LOFI.st.scene.src === 'upload' && LOFI.st.scene.window === null), 'tải ảnh nền lên, chờ vẽ vùng cửa sổ');
  await p.screenshot({ path: OUT + '/1-upload.png' });
  // vẽ vùng cửa sổ bằng chuột
  await p.click('#drawwin');
  const box = await p.locator('#pv').boundingBox();
  await p.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.04);
  await p.mouse.down();
  await p.mouse.move(box.x + box.width * 0.97, box.y + box.height * 0.6, { steps: 8 });
  await p.mouse.up();
  await p.waitForTimeout(300);
  const win = await p.evaluate(() => LOFI.st.scene.window);
  ok(win && win[0] > 0.55 && win[2] > 0.3, 'vẽ vùng cửa sổ: ' + JSON.stringify(win));
  // nhạc demo + mẫu mưa to
  await p.click('.tabs [data-tab=audio]');
  await p.click('[data-synth=chill]');
  await p.waitForFunction(() => document.querySelector('#upmus b').textContent.includes('Demo'), null, { timeout: 20000 });
  ok(true, 'tạo nhạc demo');
  await p.click('[data-tpl="Mưa to + sấm"]');
  // xem trước chuyển động
  await p.click('#play');
  await p.waitForFunction(() => LOFI.playhead > 0.3, null, { timeout: 15000 }).catch(() => {});
  const a = await sum(); await p.waitForTimeout(400); const c2 = await sum();
  ok(a !== c2, 'xem trước chuyển động khi phát');
  ok(await p.evaluate(() => LOFI.playhead > 0.5), 'đồng hồ phát chạy theo âm thanh');
  await p.click('#play');
  // chớp ở giây ~3: so độ sáng vùng cửa sổ trước/sau
  const winBright = (t) => p.evaluate((t) => { LOFI.playhead = t; const c = document.querySelector('#pv'); const r = LOFI.st.scene.window; const d = c.getContext('2d').getImageData(Math.round(c.width * 0.8), Math.round(c.height * 0.1), 60, 60).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / (d.length / 4); }, t);
  await p.waitForTimeout(100);
  const before = await winBright(2.5), flash = await winBright(3.03);
  ok(flash > before * 1.3, `tia chớp làm sáng cửa sổ (${before.toFixed(0)} → ${flash.toFixed(0)})`);
  await p.screenshot({ path: OUT + '/2-studio.png' });
  // xuất
  await p.click(`[data-fmt="${FMT || "1080p"}"]`);
  await p.evaluate((d) => LOFI.setDur(d), +DUR);
  await p.waitForTimeout(200);
  const t0 = Date.now();
  await p.click('#export');
  await p.waitForSelector('#result:not([hidden])', { timeout: 30 * 60 * 1000 });
  const secs = (Date.now() - t0) / 1000;
  const info = await p.textContent('#rinfo');
  ok(true, `xuất ${DUR}s ${FMT} xong trong ${secs.toFixed(1)}s — ${info}`);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#rdl')]);
  await dl.saveAs(OUT + '/out.mp4');
  ok(fs.statSync(OUT + '/out.mp4').size > 100000, 'tải file về được');
  await p.screenshot({ path: OUT + '/3-done.png' });
  // điện thoại
  const m = await b.newPage({ viewport: { width: 390, height: 844 } });
  await m.goto('http://localhost:8197/app/lofistudio/'); await m.waitForTimeout(800);
  ok(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'điện thoại không tràn ngang');
  await m.screenshot({ path: OUT + '/4-mobile.png', fullPage: false });
  ok(errs.length === 0, 'không lỗi JS ' + errs.slice(0, 3).join(' | '));
  await b.close();
  srv.close();
  console.log(`${pass} đạt, ${fail} lỗi`);
  process.exit(fail ? 1 : 0);
})();
