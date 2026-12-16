// Remix Lab (app/remixlab): NODE_PATH=$(npm root -g) node tools/tests/remixlab.test.js
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..'), PORT = 8231;
const MT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', MT[path.extname(f)] || 'application/octet-stream'); r.end(d); }); }).listen(PORT);
let ok = 0, bad = 0;
const T = (name, cond, extra) => { if (cond) { ok++; console.log('OK  ', name); } else { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
function wav(sec, hz, sr = 44100) { const n = sec * sr, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(2 * Math.PI * hz * i / sr) * 12000), 44 + i * 2); return b; }
function parseWav(b) { return { riff: b.toString('ascii', 0, 4), wave: b.toString('ascii', 8, 12), ch: b.readUInt16LE(22), sr: b.readUInt32LE(24), bits: b.readUInt16LE(34), data: b.readUInt32LE(40) }; }

(async () => {
  const br = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await br.newPage({ viewport: { width: 1360, height: 900 }, acceptDownloads: true });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(`http://localhost:${PORT}/app/remixlab/`); await p.waitForFunction(() => window.RL);
  T('4 tab mixer, điều khiển được dựng', await p.evaluate(() => document.querySelectorAll('.tab').length === 4 && document.querySelectorAll('#ctrls input[type=range]').length >= 3));
  T('10 preset có sẵn', await p.locator('.preset').count() === 10);

  // --- nhạc demo + BPM
  await p.click('#demo'); await p.waitForFunction(() => RL.state.dur > 15 && RL.state.bpm0 > 0, null, { timeout: 60000 });
  const st = await p.evaluate(() => RL.state);
  T('nạp nhạc demo 16 s', Math.abs(st.dur - 16) < 0.1, st.dur);
  T('dò BPM nhạc demo ≈ 120', Math.abs(st.bpm0 - 120) <= 2, st.bpm0);
  T('hiện tên bài + BPM', (await p.textContent('#trackName')).includes('Demo') && (await p.textContent('#bpm0')).trim() === String(st.bpm0));
  T('AudioWorklet dịch tông đã nạp', st.noWorklet === false);

  // --- phát
  await p.click('#play'); await p.waitForTimeout(1500);
  const p1 = await p.evaluate(() => RL.pos());
  T('phát: vị trí tăng', p1 > 0.5 && (await p.evaluate(() => RL.state.playing)), p1);
  const specLit = await p.evaluate(() => { const c = document.getElementById('spec'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; });
  T('phổ tần số có vẽ', specLit > 500, specLit);
  await p.keyboard.press('Space'); await p.waitForTimeout(200);
  const pa = await p.evaluate(() => RL.pos()); await p.waitForTimeout(500);
  T('Space tạm dừng (vị trí đứng yên)', !(await p.evaluate(() => RL.state.playing)) && Math.abs((await p.evaluate(() => RL.pos())) - pa) < 0.01);

  // --- tempo / pitch / preset
  await p.evaluate(() => RL.setParam('tempo', 125, true));
  T('tempo 125% → rate 1,25, BPM mới = BPM gốc × 1,25', (await p.evaluate(() => RL.state.rate)) === 1.25 && Math.abs(parseFloat(await p.textContent('#bpm1')) - (await p.evaluate(() => RL.state.bpm0)) * 1.25) < 0.1);
  T('giữ tông: tỷ lệ dịch tông = 1/1,25', Math.abs((await p.evaluate(() => RL.pitchRatio(RL.P))) - 0.8) < 1e-6);
  await p.click('.preset[data-preset=nightcore]');
  const nc = await p.evaluate(() => ({ t: RL.P.tempo, k: RL.P.keepKey, key: document.getElementById('key').textContent }));
  T('preset Nightcore: 125%, không giữ tông, +3.9 st', nc.t === 125 && nc.k === false && nc.key.includes('+3.9'), nc);
  await p.click('#tabs .tab[data-tab=fx]');
  T('đổi tab Hiệu ứng hiện reverb', await p.isVisible('#c_reverb'));
  await p.keyboard.press('4');
  T('phím 4 → preset Slowed + Reverb', (await p.evaluate(() => RL.P.tempo)) === 80 && (await p.inputValue('#c_reverb')) === '50');
  await p.click('#bypass');
  T('A/B bản gốc: rate về 1 dù tempo 80%', (await p.evaluate(() => RL.state.rate)) === 1 && (await p.evaluate(() => RL.P.tempo)) === 80);
  await p.click('#bypass');

  // --- đo tần số: đổi tông độc lập với tốc độ
  const freq = await p.evaluate(async () => {
    const sr = 44100, b = new AudioBuffer({ length: sr * 3, numberOfChannels: 1, sampleRate: sr }), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.sin(2 * Math.PI * 440 * i / sr) * 0.5;
    await RL.loadBuffer(b, 'sine');
    const meas = async (p) => { RL.setAll(p); const { buffer } = await RL.renderOffline({}); const x = buffer.getChannelData(0), s = Math.floor(sr * 0.5), e = Math.floor(sr * 1.5); let z = 0; for (let i = s + 1; i < e; i++) if (x[i - 1] < 0 && x[i] >= 0) z++; return { f: z / ((e - s) / sr), len: buffer.duration }; };
    return { up: await meas({ pitch: 12 }), fast: await meas({ tempo: 125 }), core: await meas({ tempo: 125, keepKey: false }), down: await meas({ tempo: 80, pitch: -5 }) };
  });
  T('pitch +12 st, tempo 100% → ~880 Hz', Math.abs(freq.up.f - 880) < 15, freq.up);
  T('tempo 125% giữ tông → ~440 Hz, ngắn còn ~2,4 s', Math.abs(freq.fast.f - 440) < 10 && freq.fast.len < 2.6, freq.fast);
  T('tempo 125% không giữ tông → ~550 Hz', Math.abs(freq.core.f - 550) < 10, freq.core);
  T('tempo 80% + pitch −5 st → ~330 Hz', Math.abs(freq.down.f - 440 * Math.pow(2, -5 / 12)) < 8, freq.down);

  // --- vòng lặp bằng kéo chuột trên sóng nhạc
  await p.click('#demo'); await p.waitForFunction(() => RL.state.dur > 15 && RL.state.bpm0 > 0, null, { timeout: 60000 });
  await p.evaluate(() => RL.setAll({}));
  const box = await p.locator('#waveWrap').boundingBox();
  await p.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2); await p.mouse.down();
  await p.mouse.move(box.x + box.width * 0.4, box.y + box.height / 2, { steps: 6 }); await p.mouse.up();
  const lp = await p.evaluate(() => ({ ...RL.loop }));
  T('kéo trên sóng nhạc → vòng lặp 4→6,4 s', lp.on && Math.abs(lp.a - 4) < 0.3 && Math.abs(lp.b - 6.4) < 0.3, lp);
  await p.click('#play'); await p.waitForTimeout(3500);
  const inLoop = await p.evaluate(() => { const x = RL.pos(); return { x, ok: x >= RL.loop.a - 0.05 && x <= RL.loop.b + 0.05 }; });
  T('phát trong vòng lặp không vượt B', inLoop.ok, inLoop);
  await p.mouse.click(box.x + box.width * 0.75, box.y + box.height / 2);
  // chạm ngoài vùng lặp khi đang lặp → vẫn nhảy về trong vòng (vì vòng đang bật), tắt lặp rồi tua
  await p.click('#loopBtn'); await p.mouse.click(box.x + box.width * 0.75, box.y + box.height / 2); await p.waitForTimeout(150);
  T('tắt lặp + chạm sóng nhạc → tua tới ~12 s', Math.abs((await p.evaluate(() => RL.pos())) - 12) < 0.6, await p.evaluate(() => RL.pos()));
  await p.click('#play');

  // --- xuất WAV
  await p.click('.preset[data-preset=nightcore]');
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click('#export')]);
  const fp = await dl.path(), wb = fs.readFileSync(fp), w = parseWav(wb);
  const wd = w.data / (w.ch * w.bits / 8) / w.sr;
  T('xuất WAV hợp lệ (RIFF/WAVE, 2 kênh, 16-bit, 44,1 kHz)', w.riff === 'RIFF' && w.wave === 'WAVE' && w.ch === 2 && w.bits === 16 && w.sr === 44100, w);
  T('độ dài WAV ≈ 16/1,25 + đuôi reverb', wd > 12.7 && wd < 16, wd);
  T('tên file có -remix-nightcore.wav', /-remix-nightcore\.wav$/.test(dl.suggestedFilename()), dl.suggestedFilename());
  let pk = 0; for (let i = 44; i < wb.length; i += 2) pk = Math.max(pk, Math.abs(wb.readInt16LE(i)));
  T('chuẩn hoá: đỉnh ≈ −1 dB, không câm', pk > 28000 && pk < 30000, pk);
  await p.check('#exLoop', { force: true }); await p.selectOption('#format', '24');
  await p.click('#loopBtn');
  const [dl2] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click('#export')]);
  const w2 = parseWav(fs.readFileSync(await dl2.path())), d2 = w2.data / (w2.ch * 3) / w2.sr;
  T('xuất riêng vùng lặp 24-bit ≈ 2,4/1,25 + đuôi', w2.bits === 24 && d2 > 1.8 && d2 < 5, { bits: w2.bits, d2 });

  // --- preset tự lưu + mã thiết lập
  await p.fill('#pname', 'Của tôi <b>x</b>'); await p.click('#psave');
  T('lưu preset riêng (hiện dạng chữ, không chèn HTML)', (await p.locator('#mine .chip').count()) === 1 && (await p.locator('#mine b').count()) === 0);
  let code = '';
  p.once('dialog', async (d) => { code = d.defaultValue(); await d.dismiss(); });
  await p.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('x')); });
  await p.click('#pcode'); await p.waitForTimeout(200);
  T('mã thiết lập bắt đầu RL1:', code.startsWith('RL1:'), code);
  await p.click('#reset');
  p.once('dialog', (d) => d.accept(code)); await p.click('#pimport'); await p.waitForTimeout(150);
  T('nhập mã → khôi phục Nightcore', (await p.evaluate(() => RL.P.tempo)) === 125 && (await p.evaluate(() => RL.P.keepKey)) === false);
  p.once('dialog', (d) => d.accept('RL1:@@@')); await p.click('#pimport'); await p.waitForTimeout(150);
  T('mã sai → báo lỗi, giữ thiết lập', (await p.textContent('#toast')).includes('không hợp lệ') && (await p.evaluate(() => RL.P.tempo)) === 125);
  await p.reload(); await p.waitForFunction(() => window.RL);
  T('tải lại trang: giữ thiết lập + preset riêng', (await p.evaluate(() => RL.P.tempo)) === 125 && (await p.locator('#mine .chip').count()) === 1);

  // --- tải file người dùng (tên file chứa HTML)
  const tmp = path.join(require('os').tmpdir(), 'rl-<img src=x onerror=alert(1)>.wav'); fs.writeFileSync(tmp, wav(2, 330));
  await p.setInputFiles('#file', tmp); await p.waitForFunction(() => RL.state.dur > 1.9, null, { timeout: 20000 });
  T('tải file WAV của người dùng', (await p.textContent('#trackName')).includes('onerror') && (await p.locator('#trackName img').count()) === 0);
  fs.unlinkSync(tmp);
  T('không có lỗi JS', errs.length === 0, errs);

  // --- điện thoại
  const m = await br.newPage({ ...devices['Pixel 7'] });
  await m.goto(`http://localhost:${PORT}/app/remixlab/`); await m.waitForFunction(() => window.RL);
  const ov = await m.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  T('điện thoại: không tràn ngang', ov <= 0, ov);
  await m.tap('#demo'); await m.waitForFunction(() => RL.state.dur > 15, null, { timeout: 60000 });
  await m.tap('#play'); await m.waitForTimeout(800);
  T('điện thoại: chạm phát được', await m.evaluate(() => RL.state.playing && RL.pos() > 0.2));
  await m.screenshot({ path: path.join(require('os').tmpdir(), 'remixlab-mobile.png'), fullPage: false });

  await br.close(); srv.close();
  console.log(`\n${ok} đạt, ${bad} lỗi`); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
