// Lofi Studio – tính năng bản 2: hiệu ứng sao/sương, tiếng đĩa than/quán cà phê/gõ phím, Pomodoro + chuông, zoom chậm,
// mẫu của tôi, lưu/mở dự án.  Chạy: NODE_PATH=$(npm root -g) node tools/tests/lofistudio2.test.js
const { chromium, devices } = require('playwright');
const fs = require('fs'), http = require('http'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..', '..'), PORT = 8198;
const mt = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', mt[path.extname(f)] || 'application/octet-stream'); r.end(d); }); }).listen(PORT);
let pass = 0, fail = 0;
const ok = (c, m, x) => { console.log((c ? 'OK   ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); c ? pass++ : fail++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 1500, height: 950 }, acceptDownloads: true });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(`http://localhost:${PORT}/app/lofistudio/`); await p.waitForFunction(() => window.LOFI); await p.waitForTimeout(600);

  // --- hiệu ứng mới có trong danh sách + vẽ ra hình
  await p.click('.tabs [data-tab=fx]');
  const labels = await p.evaluate(() => [...document.querySelectorAll('#tab-fx .head b')].map((e) => e.textContent));
  ok(labels.includes('Sao lấp lánh') && labels.includes('Sương mù trôi'), 'tab Hiệu ứng có Sao lấp lánh + Sương mù', labels);
  const px = await p.evaluate(async () => {
    const fx = await import('./js/fx.js'), out = {};
    for (const k of ['stars', 'fog']) { const c = document.createElement('canvas'); c.width = 640; c.height = 360; const g = c.getContext('2d'); fx.drawEffect(g, k, 1.3, 640, 360, 0.8, 5); const d = g.getImageData(0, 0, 640, 360).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 30) n++; out[k] = n;
      // tuần hoàn: t và t+4 phải cho cùng một hình
      const c2 = document.createElement('canvas'); c2.width = 640; c2.height = 360; const g2 = c2.getContext('2d'); fx.drawEffect(g2, k, 5.3, 640, 360, 0.8, 5);
      const a = g.getImageData(0, 0, 640, 360).data, e = g2.getImageData(0, 0, 640, 360).data; let df = 0; for (let i = 0; i < a.length; i += 61) df += Math.abs(a[i] - e[i]); out[k + 'Loop'] = df; }
    return out;
  });
  ok(px.stars > 150, 'sao vẽ ra điểm sáng', px.stars); ok(px.fog > 3000, 'sương mù vẽ ra vùng sáng mờ', px.fog);
  ok(px.starsLoop < 40 && px.fogLoop < 40, 'hai hiệu ứng lặp liền mạch mỗi 4 giây', px);

  // --- tiếng môi trường mới có thanh chỉnh và thật sự có âm
  await p.click('.tabs [data-tab=audio]');
  const al = await p.evaluate(() => [...document.querySelectorAll('#tab-audio .rng label')].map((e) => e.textContent));
  ok(['Đĩa than lách tách', 'Quán cà phê', 'Gõ bàn phím'].every((x) => al.includes(x)), 'tab Âm thanh có 3 tiếng môi trường mới', al);
  const rms = await p.evaluate(async () => {
    const A = await import('./js/audio.js'), res = {};
    const base = () => { const s = JSON.parse(JSON.stringify(LOFI.st)); s.audio.normalize = false; s.audio.comp = false; s.audio.reverb = 0; s.audio.fadeIn = 0; s.audio.fadeOut = 0; s.audio.thunder = 0; s.audio.music.on = false; for (const k of Object.keys(s.audio.amb)) s.audio.amb[k] = 0; s.lights.forEach((l) => (l.on = false)); s.countdown.on = false; return s; };
    for (const k of ['vinyl', 'cafe', 'keyboard']) { const s = base(); s.audio.amb[k] = 0.8; const buf = await A.buildMix(s, null, 12); const d = buf.getChannelData(0); let e = 0, pk = 0; for (let i = 0; i < d.length; i++) { e += d[i] * d[i]; pk = Math.max(pk, Math.abs(d[i])); } res[k] = { rms: Math.sqrt(e / d.length), pk }; }
    // chuông Pomodoro: 30 s tập trung + 30 s nghỉ, chuông ở giây 30
    const s = base(); s.countdown.on = true; s.countdown.mode = 'pomodoro'; s.countdown.work = 0.5; s.countdown.brk = 0.5; s.countdown.bell = true;
    const buf = await A.buildMix(s, null, 40), d = buf.getChannelData(0), sr = buf.sampleRate, seg = (a, z) => { let e = 0; for (let i = Math.floor(a * sr); i < Math.floor(z * sr); i++) e += d[i] * d[i]; return Math.sqrt(e / ((z - a) * sr)); };
    res.bell = { before: seg(5, 29), at: seg(30.2, 33) };
    s.countdown.bell = false; const b2 = await A.buildMix(s, null, 40), d2 = b2.getChannelData(0); let e2 = 0; for (let i = 0; i < d2.length; i++) e2 += d2[i] * d2[i]; res.nobell = Math.sqrt(e2 / d2.length);
    return res;
  });
  ok(rms.vinyl.rms > 0.002 && rms.vinyl.pk < 1.2, 'đĩa than có tiếng, không vỡ', rms.vinyl);
  ok(rms.cafe.rms > 0.01 && rms.cafe.pk < 1.2, 'quán cà phê có tiếng, không vỡ', rms.cafe);
  ok(rms.keyboard.rms > 0.002 && rms.keyboard.pk < 1.2, 'gõ phím có tiếng, không vỡ', rms.keyboard);
  ok(rms.bell.at > 0.01 && rms.bell.before < 1e-6, 'chuông Pomodoro vang đúng lúc đổi giai đoạn (giây 30)', rms.bell);
  ok(rms.nobell === 0, 'tắt chuông thì im lặng hoàn toàn', rms.nobell);

  // --- Pomodoro: phép tính và hình
  const ph = await p.evaluate(async () => { const f = await import('./js/fx.js'); return { a: f.pomoPhase(0, 240, 60), b: f.pomoPhase(241, 240, 60), c: f.pomoPhase(301, 240, 60), bounds: f.pomoBounds(600, 240, 60) }; });
  ok(ph.a.kind === 'focus' && ph.a.rem === 240 && ph.a.n === 1, 'giây 0: tập trung còn 240 s, vòng 1', ph.a);
  ok(ph.b.kind === 'break' && ph.b.rem === 59, 'giây 241: nghỉ còn 59 s', ph.b);
  ok(ph.c.kind === 'focus' && ph.c.n === 2 && ph.c.rem === 239, 'giây 301: vòng 2', ph.c);
  ok(JSON.stringify(ph.bounds) === '[240,300,540]', 'mốc đổi giai đoạn trong 10 phút', ph.bounds);
  await p.click('.tabs [data-tab=text]');
  ok(await p.locator('#tab-text [data-b="countdown.work"]').count() === 0, 'chế độ thường: chưa hiện ô Tập trung/Nghỉ');
  await p.selectOption('#tab-text select[data-b="countdown.mode"]', 'pomodoro');
  ok(await p.locator('#tab-text [data-b="countdown.work"]').count() === 1 && await p.locator('#tab-text [data-b="countdown.brk"]').count() === 1, 'chọn Pomodoro → hiện ô Tập trung + Nghỉ');
  await p.evaluate(() => { LOFI.st.countdown.work = 1; LOFI.st.countdown.brk = 1; LOFI.st.countdown.pos = 'center'; LOFI.st.countdown.size = 0.12; LOFI.st.countdown.on = true; LOFI.setDur(120); });
  const green = () => p.evaluate(() => { const c = document.querySelector('#pv'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 170 && d[i + 1] > d[i] + 50 && d[i + 1] > d[i + 2] - 25) n++; return n; });
  await p.evaluate(() => { LOFI.playhead = 20; }); await p.waitForTimeout(250); const g1 = await green();
  await p.evaluate(() => { LOFI.playhead = 80; }); await p.waitForTimeout(250); const g2 = await green();
  ok(g2 > g1 + 200, 'giai đoạn nghỉ hiện chữ xanh ngọc (giây 80) còn giờ tập trung thì không (giây 20)', { g1, g2 });
  await p.screenshot({ path: path.join(os.tmpdir(), 'lofi2-pomo-break.png') });

  // --- zoom chậm
  await p.evaluate(() => { LOFI.st.countdown.on = false; LOFI.st.scene.motion = 'zoom'; LOFI.setDur(30); LOFI.rebuild(); LOFI.playhead = 0; });
  await p.waitForTimeout(250);
  const snap = () => p.evaluate(() => { const c = document.querySelector('#pv'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return Array.from({ length: 4000 }, (_, i) => d[(i * 211) % d.length]); });
  const z0 = await snap(); await p.evaluate(() => { LOFI.playhead = 29.5; }); await p.waitForTimeout(250); const z1 = await snap();
  let dz = 0; for (let i = 0; i < z0.length; i++) dz += Math.abs(z0[i] - z1[i]);
  ok(dz > 8000, 'zoom chậm: khung cuối khác khung đầu', dz);
  await p.evaluate(() => { LOFI.st.scene.motion = 'none'; LOFI.rebuild(); });

  // --- mẫu có sẵn mới
  await p.click('[data-tpl="Quán cà phê"]');
  ok(await p.evaluate(() => LOFI.st.audio.amb.cafe > 0 && LOFI.st.effects.find((e) => e.kind === 'steam').on), 'mẫu Quán cà phê: tiếng cà phê + hơi nước');
  await p.click('[data-tpl="Pomodoro 4+1"]');
  ok(await p.evaluate(() => LOFI.st.countdown.mode === 'pomodoro' && LOFI.st.countdown.work === 4 && LOFI.st.out.duration === 600), 'mẫu Pomodoro 4+1: chế độ + 10 phút');
  ok(await p.evaluate(() => document.querySelector('#tab-text select[data-b="countdown.mode"]').value === 'pomodoro' && document.querySelector('#durs .on').dataset.dur === '600'), 'mẫu cập nhật luôn ô chọn Chế độ và nút thời lượng 10 phút');

  // --- mẫu của tôi
  await p.evaluate(() => { LOFI.st.audio.amb.keyboard = 0.77; });
  p.once('dialog', (d) => d.accept('Mẫu <b>thử</b>')); await p.click('#tplsave'); await p.waitForTimeout(200);
  ok(await p.locator('#mytpls [data-mt]').count() === 1 && await p.locator('#mytpls b').count() === 0, 'lưu mẫu riêng, tên hiện dạng chữ (không chèn HTML)');
  await p.click('[data-tpl="Đêm sao"]');
  ok(await p.evaluate(() => LOFI.st.audio.amb.keyboard === 0), 'đổi sang mẫu khác thì khác');
  await p.click('#mytpls [data-mt="0"]'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => LOFI.st.audio.amb.keyboard === 0.77 && LOFI.st.countdown.mode === 'pomodoro'), 'áp dụng mẫu riêng khôi phục thiết lập');
  await p.reload(); await p.waitForFunction(() => window.LOFI); await p.waitForTimeout(500);
  ok(await p.locator('#mytpls [data-mt]').count() === 1, 'mẫu riêng còn sau khi tải lại trang');
  await p.click('#mytpls [data-mtdel="0"]');
  ok(await p.locator('#mytpls [data-mt]').count() === 0, 'xoá mẫu riêng');

  // --- lưu / mở dự án
  await p.evaluate(() => { LOFI.st.title.text = 'Dự án thử'; LOFI.st.audio.amb.vinyl = 0.42; LOFI.st.countdown.work = 7; });
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#prjsave')]);
  const file = path.join(os.tmpdir(), 'lofi2-project.json'); await dl.saveAs(file);
  const prj = JSON.parse(fs.readFileSync(file, 'utf8'));
  ok(prj.app === 'lofistudio' && prj.st.title.text === 'Dự án thử' && prj.st.audio.amb.vinyl === 0.42, 'file dự án .json chứa thiết lập', { app: prj.app });
  await p.evaluate(() => { LOFI.st.title.text = 'khác'; LOFI.st.audio.amb.vinyl = 0; LOFI.st.countdown.work = 25; });
  await p.setInputFiles('#fprj', file); await p.waitForTimeout(500);
  ok(await p.evaluate(() => LOFI.st.title.text === 'Dự án thử' && LOFI.st.audio.amb.vinyl === 0.42 && LOFI.st.countdown.work === 7), 'mở dự án khôi phục thiết lập');
  // file xấu: sai định dạng, và kiểu dữ liệu sai bị bỏ qua
  fs.writeFileSync(file, '{"x":1}'); await p.setInputFiles('#fprj', file); await p.waitForTimeout(300);
  ok((await p.textContent('#toast')).includes('không hợp lệ') && await p.evaluate(() => LOFI.st.title.text === 'Dự án thử'), 'file lạ: báo lỗi, giữ nguyên thiết lập');
  fs.writeFileSync(file, JSON.stringify({ app: 'lofistudio', v: 2, st: { audio: { amb: { rain: 'abc', cafe: 9 } }, title: { text: { a: 1 }, size: '9' }, out: { duration: 99999, format: 'zzz' }, scene: { src: 'upload', sample: 'khong-co' } } }));
  await p.setInputFiles('#fprj', file); await p.waitForTimeout(600);
  const bad = await p.evaluate(() => ({ rain: LOFI.st.audio.amb.rain, text: LOFI.st.title.text, size: LOFI.st.title.size, dur: LOFI.st.out.duration, fmt: LOFI.st.out.format, src: LOFI.st.scene.src, smp: LOFI.st.scene.sample }));
  ok(typeof bad.rain === 'number' && typeof bad.text === 'string' && typeof bad.size === 'number', 'giá trị sai kiểu trong file bị bỏ qua', bad);
  ok(bad.dur <= 600 && bad.fmt === '1080p', 'thời lượng bị kẹp ≤ 10 phút, định dạng lạ → 1080p', bad);
  ok(bad.src === 'sample' && ['rainy_night_developer', 'a-night-desk', 'b-rain-balcony', 'c-cat-cafe-night', 'winter_bedroom', 'ocean_view_room'].includes(bad.smp), 'dự án dùng ảnh riêng nhưng thiếu ảnh → rơi về ảnh mẫu', bad);
  ok(errs.length === 0, 'không có lỗi JS', errs);

  // --- điện thoại
  const m = await b.newPage({ ...devices['Pixel 7'] }); await m.goto(`http://localhost:${PORT}/app/lofistudio/`); await m.waitForFunction(() => window.LOFI); await m.waitForTimeout(500);
  ok(await m.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'điện thoại: không tràn ngang');
  await b.close(); srv.close();
  console.log(`\n${pass} đạt, ${fail} lỗi`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
