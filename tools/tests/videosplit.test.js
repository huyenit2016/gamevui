// Kiểm thử Tách video (app/videosplit): chia theo số giây, sửa giây từng đoạn, chế độ Nhanh + Mã hoá lại, ZIP, bố cục điện thoại.
// Cần ffmpeg/ffprobe (tạo video thử có số giây in trên hình, khung chính mỗi 5 s) và python3 (kiểm tra ZIP).
// Chạy: NODE_PATH=$(npm root -g) node tools/tests/videosplit.test.js
const { chromium } = require('playwright');
const fs = require('fs'), http = require('http'), path = require('path'), os = require('os'), cp = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'vsplit-'));
const mt = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png' };
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', mt[path.extname(f)] || 'application/octet-stream'); r.end(d); }); }).listen(8201);
let pass = 0, fail = 0;
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); c ? pass++ : fail++; };
const sh = (c) => cp.execSync(c, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const probeDur = (f, t) => parseFloat(sh(`ffprobe -v error -select_streams ${t} -show_entries stream=duration -of csv=p=0 "${f}"`).trim().split('\n')[0]);

(async () => {
  const SRC = path.join(TMP, 'src.mp4');
  sh(`ffmpeg -v error -y -f lavfi -i "testsrc2=s=640x360:r=30:d=30" -f lavfi -i "sine=f=440:d=30" -vf "drawtext=text='%{eif\\:t\\:d\\:2}':fontsize=120:fontcolor=white:x=20:y=20:box=1:boxcolor=black@0.6" -c:v libx264 -preset veryfast -g 150 -keyint_min 150 -sc_threshold 0 -pix_fmt yuv420p -c:a aac -shortest "${SRC}"`);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1300, height: 900 }, acceptDownloads: true });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto('http://localhost:8201/app/videosplit/');
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  ok(await p.locator('#go').isDisabled(), 'chưa có video thì nút Tách bị khoá');

  await p.setInputFiles('#file', SRC);
  await p.waitForFunction(() => window.VS && VS.dur > 0, null, { timeout: 15000 });
  ok(Math.abs(await p.evaluate(() => VS.dur) - 30) < 0.1, 'đọc đúng độ dài 30 giây');
  ok((await p.locator('#list .seg').count()) === 3, 'video ngắn: mặc định chia 3 đoạn');

  // chia mỗi 7 giây → 5 đoạn, đoạn cuối 2 giây
  await p.fill('#qEach', '7'); await p.click('#bEach');
  const secs = () => p.evaluate(() => VS.layout().map((l) => [l.start, l.end, l.sec]));
  let L = await secs();
  ok(L.length === 5 && Math.abs(L[4][2] - 2) < 0.01 && Math.abs(L[4][1] - 30) < 0.01, 'chia mỗi 7 giây: 5 đoạn, đoạn cuối 2 giây');

  // điền số giây riêng cho từng đoạn: 4.5 / 10 / 3 / 6
  await p.evaluate(() => { VS.st.rows.length = 0; });
  await p.click('#bAdd');
  for (const [i, v] of [[0, '4.5']]) { await p.locator('#list [data-sec]').nth(i).fill(v); }
  for (const v of ['10', '3', '6']) { await p.click('#bAdd'); await p.locator('#list [data-sec]').last().fill(v); }
  L = await secs();
  ok(L.length === 4 && [4.5, 10, 3, 6].every((v, i) => Math.abs(L[i][2] - v) < 1e-6), 'điền số giây riêng từng đoạn: 4.5 / 10 / 3 / 6');
  ok(Math.abs(L[1][0] - 4.5) < 1e-6 && Math.abs(L[3][1] - 23.5) < 1e-6, 'điểm bắt đầu/kết thúc cộng dồn đúng (0 → 4.5 → 14.5 → 17.5 → 23.5)');
  ok(/còn dư/.test(await p.textContent('#sum')), 'báo phần còn dư chưa chia (6,5 giây)');
  await p.fill('#qStart', '1');
  L = await secs();
  ok(Math.abs(L[0][0] - 1) < 1e-6 && Math.abs(L[3][1] - 24.5) < 1e-6, 'đặt “bắt đầu từ giây 1” dịch toàn bộ các đoạn');
  await p.fill('#qStart', '0');

  // bỏ qua đoạn 3 (vẫn tính thời gian)
  await p.locator('#list [data-on]').nth(2).uncheck();
  // vượt quá video
  await p.locator('#list [data-sec]').nth(3).fill('50');
  ok(/vượt video/.test(await p.textContent('#sum')), 'cảnh báo khi tổng vượt độ dài video');
  await p.locator('#list [data-sec]').nth(3).fill('6');

  const checkOut = (name, exp, tol, label) => {
    const f = path.join(TMP, 'dl', name);
    const dv = probeDur(f, 'v:0'), da = probeDur(f, 'a:0');
    ok(Math.abs(dv - exp) <= tol && Math.abs(da - exp) <= tol, `${label}: dài ${dv.toFixed(2)}s hình / ${da.toFixed(2)}s tiếng (mong ${exp}s)`);
    sh(`ffmpeg -v error -i "${f}" -f null -`); // giải mã hết không lỗi (ném nếu có lỗi nặng)
  };
  fs.mkdirSync(path.join(TMP, 'dl'));
  const psnrAt = (f, refSec) => { // PSNR giữa khung đầu của đoạn và khung của file gốc tại refSec
    sh(`ffmpeg -v error -y -ss ${refSec} -i "${SRC}" -frames:v 1 "${TMP}/ref.png" && ffmpeg -v error -y -i "${f}" -frames:v 1 "${TMP}/got.png"`);
    const out = cp.spawnSync('ffmpeg', ['-i', `${TMP}/got.png`, '-i', `${TMP}/ref.png`, '-lavfi', 'psnr', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
    const m = /average:([\d.]+|inf)/.exec(out); return m ? (m[1] === 'inf' ? 99 : parseFloat(m[1])) : 0;
  };
  // khung đầu đúng giây bắt đầu = giống khung gốc tại startSec hơn hẳn khung ở ±1 giây (chịu được mất chất lượng do mã hoá lại)
  const frameOk = (f, startSec) => {
    const at = psnrAt(f, startSec), others = [startSec + 1, startSec - 1].filter((t) => t >= 0).map((t) => psnrAt(f, t));
    return { at, ok: at > Math.max(...others) + 1.5 };
  };

  for (const mode of ['fast', 'exact']) {
    await p.check(`input[name=mode][value=${mode}]`);
    const t0 = Date.now();
    await p.click('#go');
    await p.waitForFunction((n) => VS.results.length >= n && !document.querySelector('#go').disabled, 3, { timeout: 240000 });
    const sec = ((Date.now() - t0) / 1000).toFixed(1);
    const R = await p.evaluate(() => VS.results.map((r) => ({ name: r.name, err: r.err, size: r.size })));
    ok(R.length === 3 && R.every((r) => !r.err), `[${mode}] tách 3 đoạn (đã bỏ qua đoạn 3) trong ${sec}s: ${R.map((r) => r.name).join(', ')}`);
    ok(R[0].name.endsWith('_01.mp4') && R[1].name.endsWith('_02.mp4') && R[2].name.endsWith('_04.mp4'), `[${mode}] tên file giữ đúng số thứ tự đoạn (01, 02, 04)`);
    const links = await p.locator('#rlist a').all();
    ok(links.length === 3, `[${mode}] có nút tải cho từng đoạn`);
    for (let i = 0; i < 3; i++) {
      const [dl] = await Promise.all([p.waitForEvent('download'), links[i].click()]);
      await dl.saveAs(path.join(TMP, 'dl', R[i].name));
    }
    const exp = [4.5, 10, 6];
    const starts = [0, 4.5, 17.5];
    R.forEach((r, i) => checkOut(r.name, exp[i], mode === 'fast' ? 0.2 : 0.1, `[${mode}] đoạn ${i + 1}`));
    const fr = R.map((r, i) => frameOk(path.join(TMP, 'dl', r.name), starts[i]));
    ok(fr.every((v) => v.ok), `[${mode}] khung đầu mỗi đoạn đúng giây bắt đầu 0 / 4,5 / 17,5 (PSNR ${fr.map((v) => v.at.toFixed(0)).join('/')} dB)`);
    if (mode === 'fast') {
      ok(parseFloat(sec) < 15, `[fast] nhanh (${sec}s)`);
      // ZIP
      const [zd] = await Promise.all([p.waitForEvent('download'), p.click('#zip')]);
      const zp = path.join(TMP, 'out.zip'); await zd.saveAs(zp);
      const zr = cp.spawnSync('python3', ['-c', `import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);print(z.testzip(), len(z.namelist()))`, zp], { encoding: 'utf8' }).stdout.trim();
      ok(zr === 'None 3', 'ZIP hợp lệ, 3 file (' + zr + ')');
    }
  }

  // đoạn cuối lấy phần còn lại
  await p.evaluate(() => { VS.st.rows.splice(0); VS.st.rows.push({ sec: 5, on: true }, { sec: 5, on: true }, { sec: 1, on: true }); });
  await p.click('#bAdd'); await p.locator('#list .seg').last().locator('[data-del]').click(); // dựng lại danh sách
  await p.check('#cRest');
  L = await secs();
  ok(Math.abs(L[L.length - 1][1] - 30) < 0.01 && L[L.length - 1][2] > 19, 'tick “đoạn cuối lấy phần còn lại” → đoạn cuối = 20 giây');
  ok(await p.locator('#list [data-sec]').last().isDisabled(), 'ô giây của đoạn cuối bị khoá khi lấy phần còn lại');

  // chia thành K phần bằng nhau
  await p.fill('#qParts', '4'); await p.click('#bParts');
  L = await secs();
  ok(L.length === 4 && L.every((l) => Math.abs(l[2] - 7.5) < 0.01), 'chia 4 phần bằng nhau: mỗi đoạn 7,5 giây');

  // file không phải video
  fs.writeFileSync(path.join(TMP, 'x.mp4'), 'khong phai video');
  await p.setInputFiles('#file', path.join(TMP, 'x.mp4'));
  await p.waitForTimeout(800);
  ok(/Không đọc được/.test(await p.textContent('#toast')) && (await p.textContent('#dname')) === 'src.mp4', 'file hỏng: báo lỗi dễ hiểu, giữ nguyên video đang mở');

  // điện thoại
  const m = await b.newPage({ viewport: { width: 390, height: 844 } });
  await m.goto('http://localhost:8201/app/videosplit/');
  await m.setInputFiles('#file', SRC); await m.waitForFunction(() => window.VS && VS.dur > 0);
  ok(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'điện thoại không tràn ngang');
  await m.screenshot({ path: path.join(TMP, 'mobile.png') });
  await p.screenshot({ path: path.join(TMP, 'desktop.png') });
  ok(errs.length === 0, 'không lỗi JS ' + errs.slice(0, 3).join(' | '));
  await b.close(); srv.close();
  console.log(`${pass} đạt, ${fail} lỗi. Ảnh chụp: ${TMP}`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); srv.close(); process.exit(1); });
