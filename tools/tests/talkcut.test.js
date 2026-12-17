// Cắt lặng Studio (app/talkcut). Cần ffmpeg + ffprobe.  Chạy: NODE_PATH=$(npm root -g) node tools/tests/talkcut.test.js
const { chromium, devices } = require('playwright');
const fs = require('fs'), http = require('http'), path = require('path'), os = require('os'), cp = require('child_process');
const ROOT = process.env.TC_ROOT || path.join(__dirname, '..', '..'), PORT = 8241, TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'talkcut-'));
const mt = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', mt[path.extname(f)] || 'application/octet-stream'); r.end(d); }); }).listen(PORT);
let pass = 0, fail = 0;
const ok = (c, m, x) => { console.log((c ? 'OK   ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); c ? pass++ : fail++; };
const sh = (c) => cp.execSync(c, { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
// video thử: tiếng 300 Hz lúc 0–3, 5–8, 8,2–12, 15–20 (im lặng 3–5, 12–15; khoảng 8–8,2 quá ngắn để cắt)
const AF = "volume='if(between(t,0,3)+between(t,5,8)+between(t,8.2,12)+between(t,15,20),1,0)':eval=frame";
sh(`ffmpeg -loglevel error -y -f lavfi -i "testsrc2=s=360x640:r=30:d=20" -f lavfi -i "sine=f=300:r=48000:d=20" -af "${AF}" -c:v libx264 -pix_fmt yuv420p -c:a aac -shortest ${TMP}/doc.mp4`);
sh(`ffmpeg -loglevel error -y -f lavfi -i "testsrc2=s=640x360:r=30:d=20" -f lavfi -i "sine=f=300:r=48000:d=20" -af "${AF}" -c:v libvpx-vp9 -b:v 500k -c:a libopus -shortest ${TMP}/ngang.webm`);
fs.writeFileSync(TMP + '/doc.srt', '1\n00:00:01,000 --> 00:00:02,500\nxin chào *các bạn*\n\n2\n00:00:06,000 --> 00:00:07,000\nphụ đề hai\n');
const probe = (f) => JSON.parse(sh(`ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,duration -show_entries format=duration -of json ${f}`));
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 1500, height: 950 }, acceptDownloads: true });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(`http://localhost:${PORT}/app/talkcut/`); await p.waitForFunction(() => window.TC); await p.waitForTimeout(400);
  ok(await p.locator('#settings .row').count() > 15, 'bảng cài đặt được dựng');
  ok(await p.isDisabled('#export') && await p.isDisabled('#edit'), 'chưa có video: nút xuất và chỉnh sửa bị khoá');

  // --- thêm video + phụ đề cùng tên
  await p.setInputFiles('#fin', [TMP + '/doc.mp4', TMP + '/doc.srt', TMP + '/ngang.webm']);
  await p.waitForFunction(() => TC.items.length === 2 && TC.items.every((i) => i.status === 'ready'), null, { timeout: 60000 });
  const info = await p.evaluate(() => TC.items.map((i) => ({ n: i.name, dur: i.dur, w: i.w, h: i.h, caps: i.captions.length, cuts: i.cuts.map((c) => [+c.s.toFixed(2), +c.e.toFixed(2)]), out: +i.outDur.toFixed(2) })));
  const d = info[0];
  ok(Math.abs(d.dur - 20) < 0.1 && d.w === 360 && d.h === 640, 'đọc đúng thời lượng và kích thước', d);
  ok(d.caps === 2 && info[1].caps === 0, 'phụ đề .srt tự ghép đúng video cùng tên', info.map((x) => x.caps));
  ok(d.cuts.length === 2 && Math.abs(d.cuts[0][0] - 3.15) < 0.12 && Math.abs(d.cuts[0][1] - 4.92) < 0.12 && Math.abs(d.cuts[1][0] - 12.15) < 0.12 && Math.abs(d.cuts[1][1] - 14.92) < 0.12, 'cắt đúng 2 khoảng lặng (khoảng 0,2 s thì giữ)', d.cuts);
  ok(Math.abs(d.out - 15.46) < 0.25, 'thời lượng sau cắt ≈ 15,5 s', d.out);
  ok((await p.textContent('#list')).includes('cắt 2 chỗ'), 'danh sách hiện số chỗ cắt');

  // --- đổi cài đặt → cắt lại
  await p.fill('#s_minSil', '3'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => TC.items[0].cuts.length === 0), 'tăng “im lặng từ” lên 3 s thì không còn chỗ nào bị cắt');
  await p.fill('#s_minSil', '0.4'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => TC.items[0].cuts.length === 2), 'đặt lại 0,4 s thì cắt lại như cũ');
  await p.uncheck('#s_cutOn'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => TC.items[0].cuts.length === 0) && await p.locator('.row[data-k=padB].dis').count() === 1, 'tắt “Cắt chỗ im lặng”: không cắt, các ô liên quan mờ đi');
  await p.check('#s_cutOn'); await p.waitForTimeout(150);
  await p.uncheck('#s_auto'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => TC.S.auto === false) && await p.locator('.row[data-k=thr].dis').count() === 0, 'tắt tự chọn ngưỡng: ô ngưỡng thủ công sáng lên');
  await p.fill('#s_thr', '-35'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => TC.items[0].cuts.length === 2), 'ngưỡng thủ công −35 dB vẫn cắt đúng 2 chỗ');
  await p.check('#s_auto'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => TC.items[0].cuts.length === 2), 'bật lại tự chọn ngưỡng');

  // --- xem trước có hình + phụ đề (từ nhấn màu vàng)
  await p.evaluate(() => TC.P1.seek(1.6)); await p.waitForTimeout(500);
  const px = await p.evaluate(() => { const c = document.querySelector('#pv'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0, y = 0, nonBlack = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] + d[i + 1] + d[i + 2] > 60) nonBlack++; if (d[i] > 230 && d[i + 1] > 190 && d[i + 2] < 120) y++; } return { w: c.width, h: c.height, nonBlack, y }; });
  ok(Math.abs(px.w / px.h - 0.5625) < 0.01, 'khung xem trước đúng tỉ lệ 9:16', px);
  ok(px.nonBlack > px.w * px.h * 0.4, 'xem trước có hình video', px);
  ok(px.y > 80, 'phụ đề hiện, từ *nhấn* màu vàng', px);
  await p.evaluate(() => TC.P1.seek(6.9)); await p.evaluate(() => TC.P1.draw());
  ok(await p.evaluate(() => TC.P1.item.captions.filter((c) => TC.P1.t >= c.s && TC.P1.t < c.e).length === 1), 'đúng phụ đề theo thời gian');

  // --- phát: tự nhảy qua đoạn cắt
  await p.evaluate(() => { TC.P1.seek(2.5); TC.P1.play(); });
  await p.waitForTimeout(1600);
  const pos = await p.evaluate(() => { const t = TC.P1.t; TC.P1.pause(); return t; });
  ok(pos > 5.0 && !(pos > 3.2 && pos < 4.9), 'khi phát, trình phát bỏ qua khoảng lặng 3,15–4,92 s', pos);
  await p.evaluate(() => TC.P1.pause());

  // --- trình chỉnh sửa
  await p.click('.it[data-id="1"] [data-edit]'); await p.waitForTimeout(400);
  ok(await p.isVisible('#editor') && await p.locator('#caps .cr').count() === 2, 'mở chỉnh sửa: hiện 2 dòng phụ đề');
  const box = await p.locator('#tl').boundingBox();
  const X = (t) => box.x + (t / 20) * box.width;
  await p.mouse.move(X(16), box.y + 60); await p.mouse.down(); await p.mouse.move(X(17), box.y + 60, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(200);
  ok(await p.evaluate(() => TC.items[0].cuts.length === 3 && Math.abs(TC.items[0].adds[0].s - 16) < 0.2), 'kéo trên đường thời gian cắt thêm 1 giây', await p.evaluate(() => TC.items[0].cuts.length));
  await p.mouse.click(X(4), box.y + 60); await p.waitForTimeout(200);
  ok(await p.evaluate(() => TC.items[0].keeps.length === 1 && TC.items[0].cuts.length === 2), 'bấm vào vùng đỏ để giữ lại đoạn đó');
  await p.mouse.click(X(4), box.y + 60); await p.waitForTimeout(200);
  ok(await p.evaluate(() => TC.items[0].keeps.length === 0 && TC.items[0].cuts.length === 3), 'bấm lần nữa để cắt lại');
  await p.mouse.click(X(16.5), box.y + 60); await p.waitForTimeout(200); // vùng cắt thủ công → giữ lại
  ok(await p.evaluate(() => TC.items[0].cuts.length === 2), 'giữ lại đoạn vừa cắt thủ công');
  await p.click('#hookadd'); await p.fill('#hooks textarea', 'Hook\nthử'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => TC.items[0].texts.length === 1 && TC.items[0].texts[0].text === 'Hook\nthử'), 'thêm text hook');
  await p.fill('#caps .cr:first-child input[type=text]', 'sửa lại <b>x</b>'); 
  ok(await p.evaluate(() => TC.items[0].captions[0].text === 'sửa lại <b>x</b>') && await p.locator('#caps b').count() === 0, 'sửa phụ đề, hiện dạng chữ');
  await p.fill('#caps .cr:first-child input[type=text]', 'xin chào *các bạn*');
  await p.screenshot({ path: path.join(TMP, 'editor.png') });
  await p.click('#eclose');
  ok(await p.isHidden('#editor'), 'đóng chỉnh sửa');

  // --- xuất 1 video (video đứng), kiểm bằng ffprobe
  await p.evaluate(() => { TC.items[1].sel = false; }); await p.click('#selall'); await p.click('#selall');
  await p.evaluate(() => { TC.items[1].sel = false; document.querySelector('.it[data-id="2"] [data-sel]').click(); });
  ok(await p.evaluate(() => TC.items.filter((i) => i.sel).length) === 1, 'chọn đúng 1 video để xuất');
  ok((await p.textContent('#export')).trim() === 'Xuất 1 video', 'nút ghi “Xuất 1 video”');
  await p.click('#export');
  await p.waitForFunction(() => TC.items[0].status === 'done' || TC.items[0].status === 'err', null, { timeout: 180000 });
  const st1 = await p.evaluate(() => ({ s: TC.items[0].status, e: TC.items[0].err, out: TC.items[0].out && TC.items[0].out.name }));
  ok(st1.s === 'done', 'xuất xong', st1);
  const b64 = await p.evaluate(async () => { const o = TC.items[0].out; const buf = new Uint8Array(await o.blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode.apply(null, buf.subarray(i, i + 32768)); return btoa(s); });
  const f1 = TMP + '/out1' + (st1.out.endsWith('mp4') ? '.mp4' : '.webm'); fs.writeFileSync(f1, Buffer.from(b64, 'base64'));
  const pr = probe(f1), vs = pr.streams.find((s) => s.codec_type === 'video'), as = pr.streams.find((s) => s.codec_type === 'audio');
  const exp1 = await p.evaluate(() => TC.items[0].outDur);
  ok(vs && vs.width === 720 && vs.height === 1280, 'video xuất 720×1280 (9:16)', vs);
  ok(as, 'có track âm thanh', pr.streams.map((s) => s.codec_type));
  ok(Math.abs(+pr.format.duration - exp1) < 0.25, `độ dài xuất ≈ dự kiến (${(+pr.format.duration).toFixed(2)} vs ${exp1.toFixed(2)})`, [pr.format.duration, exp1]);
  const sd = sh(`ffmpeg -hide_banner -i ${f1} -af silencedetect=n=-45dB:d=0.35 -f null - 2>&1 | grep -c silence_start || true`).trim();
  ok(+sd === 0, 'video xuất không còn khoảng lặng ≥ 0,35 s', sd);
  sh(`ffmpeg -loglevel error -y -ss 1.5 -i ${f1} -frames:v 1 ${TMP}/f15.png`);
  ok(fs.statSync(TMP + '/f15.png').size > 5000, 'trích được khung hình từ video xuất');

  // --- ghép 2 video thành 1 (ngang + dọc → khung 16:9, nền mờ)
  await p.evaluate(() => { TC.items.forEach((i) => { i.sel = true; i.out = null; i.status = 'ready'; }); });
  await p.evaluate(() => { const s = document.querySelector('#s_aspect'); s.value = '16:9'; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.check('#s_merge'); await p.waitForTimeout(150);
  ok((await p.textContent('#export')).trim() === 'Xuất 1 video', 'bật ghép: 2 video chỉ còn 1 lần xuất');
  await p.evaluate(() => { document.querySelectorAll('.it [data-sel]').forEach((c) => { if (!c.checked) c.click(); }); });
  await p.click('#export');
  await p.waitForFunction(() => TC.items.every((i) => i.status === 'done' || i.status === 'err'), null, { timeout: 240000 });
  const st2 = await p.evaluate(() => ({ s: TC.items.map((i) => i.status), n: TC.results.length, name: TC.results[0] && TC.results[0].name, exp: TC.items.reduce((a, i) => a + i.outDur, 0) }));
  ok(st2.n === 1 && st2.s.every((x) => x === 'done'), 'ghép thành 1 file duy nhất', st2);
  const b64b = await p.evaluate(async () => { const buf = new Uint8Array(await TC.results[0].blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode.apply(null, buf.subarray(i, i + 32768)); return btoa(s); });
  const f2 = TMP + '/out2' + (st2.name.endsWith('mp4') ? '.mp4' : '.webm'); fs.writeFileSync(f2, Buffer.from(b64b, 'base64'));
  const pr2 = probe(f2), vs2 = pr2.streams.find((s) => s.codec_type === 'video');
  ok(vs2 && vs2.width === 1280 && vs2.height === 720, 'khung 16:9 1280×720', vs2);
  ok(Math.abs(+pr2.format.duration - st2.exp) < 0.4, `độ dài ghép ≈ tổng các clip (${(+pr2.format.duration).toFixed(2)} vs ${st2.exp.toFixed(2)})`, [pr2.format.duration, st2.exp]);
  sh(`ffmpeg -loglevel error -y -ss 20 -i ${f2} -frames:v 1 ${TMP}/blur.png`);
  ok(fs.statSync(TMP + '/blur.png').size > 5000, 'khung của clip dọc trong video 16:9 có nền mờ');
  ok(errs.length === 0, 'không có lỗi JS', errs);

  // --- điện thoại
  const m = await b.newPage({ ...devices['Pixel 7'] }); await m.goto(`http://localhost:${PORT}/app/talkcut/`); await m.waitForFunction(() => window.TC); await m.waitForTimeout(400);
  ok(await m.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'điện thoại: không tràn ngang');
  await b.close(); srv.close();
  console.log(`\n${pass} đạt, ${fail} lỗi   (file thử: ${TMP})`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
