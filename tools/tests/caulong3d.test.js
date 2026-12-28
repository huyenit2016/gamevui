// Cầu Lông 3D: luật/vật lý, đấu máy, online 1–1 (Firebase giả), điện thoại. Vẽ bằng CPU, thời gian trong game chạy bằng CL.advance. (~1 phút)
const ROOT = require('path').resolve(__dirname, '..', '..'), { chromium } = require('playwright'), { makeHub } = require('./hub'), http = require('http'), fs = require('fs'), path = require('path');
let pass = 0, fail = 0; const ok = (n, c, x) => { c ? pass++ : fail++; console.log((c ? 'OK   ' : 'FAIL ') + n + (c ? '' : ' -> ' + JSON.stringify(x))); }, SHOT = process.env.SHOT, wait = ms => new Promise(r => setTimeout(r, ms));
let dbg = () => null;
(async () => {
  const R = await import('data:text/javascript,' + encodeURIComponent(fs.readFileSync(ROOT + '/games/caulong3d/js/rules.js', 'utf8')));
  let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const bad = []; for (const [type, y, z] of [['clear', 2.4, 4], ['smash', 2.6, 3], ['drop', 2.4, 4.5], ['drive', 1.6, 3], ['net', 1, 1], ['lift', .6, 1.5]]) for (const side of [0, 1]) { let inn = 0; for (let i = 0; i < 20; i++) { const p = R.strike(type, side, rnd() * 3 - 1.5, y, z * (side ? -1 : 1), rnd() * 2 - 1, rnd() * .6 - .3, 1, rnd); inn += R.judge(R.fly(p), side, false).in; } if (inn < 18) bad.push([type, side, inn]); }
  ok('đánh đúng nhịp: cầu rơi trong sân đối phương (cả 2 bên, 6 cú)', !bad.length, bad);
  let sv = 0; for (const long of [false, true]) for (const sc of [0, 1]) for (const who of [0, 1]) for (let i = 0; i < 6; i++) { const q = R.serveSpot(who, sc, false); sv += R.judge(R.fly(R.serve(long, who, sc, q.x, q.z, rnd)), who, true, sc).in; }
  ok('giao cầu ngắn/dài vào đúng ô chéo', sv === 48, sv);
  ok('luật điểm: 11, cách 2, trần 20', R.winnerOf([11, 9], 11) === 0 && R.winnerOf([11, 10], 11) === null && R.winnerOf([10, 12], 11) === 1 && R.winnerOf([20, 19], 11) === 0);
  ok('cầu yếu mắc lưới bị tính lỗi', (() => { const f = R.fly({ x: 0, y: 1.2, z: 1.5, vx: 0, vy: .5, vz: -8 }); return f.net && R.judge(f, 0, false).winner === 1; })());

  const mt = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary' };
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', mt[path.extname(f)] || 'application/octet-stream'); r.end(d); }); }).listen(8281);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), hub = makeHub(), errs = [], URL = 'http://localhost:8281/games/caulong3d/index.html';
  dbg = () => [hub.tree.mprooms, errs];
  const mk = async (id, o) => { const x = await b.newContext(Object.assign({ viewport: { width: 640, height: 400 } }, o)), p = await x.newPage(); p.setDefaultTimeout(20000); const wf = p.waitForFunction.bind(p); p.waitForFunction = (f, a, o) => wf(f, a, Object.assign({ polling: 80 }, o)); /* rAF bị tắt trong test */ p.on('pageerror', e => errs.push(id + ': ' + e.message)); p.on('console', m => m.type() === 'error' && !/GPU stall|favicon/.test(m.text()) && errs.push(id + ': ' + m.text())); await hub.attach(p, 'u-' + id); await p.addInitScript({ path: path.join(__dirname, 'mock_shared.js') }); await p.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await p.goto(URL + '?q=low'); await p.waitForFunction(() => window.CL && CL.V && !document.querySelector('#loading'), null, { timeout: 40000 }); return p; };
  const [H, G] = await Promise.all([mk('chu', { viewport: { width: 1100, height: 660 } }), mk('khach', { viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true })]);
  ok('tải đủ model Blender và ảnh giao diện', await H.evaluate(async () => (await Promise.all(['p0.glb', 'p1.glb', 'p2.glb', 'p3.glb', 'racket.glb', 'arena.glb', 'fan.glb', 'shuttle.glb', 'floor.webp', 'hero.webp', 'look0.webp', 'look3.webp', 'full0.webp', 'full1.webp', 'full2.webp', 'full3.webp', 'shuttle.webp', 'cup.webp'].map(f => fetch('assets/' + f).then(r => r.ok)))).every(Boolean)) && await H.locator('#looks img').count() === 4);
  if (SHOT) await H.screenshot({ path: SHOT + '/cl_menu.png' });

  await H.locator('#looks button').nth(2).click(); const lk = await H.evaluate(async () => { const im = document.querySelector('#heroImg'); await im.decode(); return { src: im.getAttribute('src'), w: im.naturalWidth, ghost: document.querySelector('#ghost').textContent, on: document.querySelectorAll('#looks .on').length }; });
  ok('chọn vận động viên: ảnh toàn thân đổi theo', lk.src === 'assets/full2.webp' && lk.w > 100 && lk.ghost === 'Linh' && lk.on === 1, lk);
  for (const [w, h] of [[1366, 625], [1024, 768], [844, 390], [667, 375], [390, 844], [320, 568]]) { await H.setViewportSize({ width: w, height: h }); const bad = await H.evaluate(() => { const m = document.querySelector('#menu'), W = innerWidth, o = []; if (m.scrollWidth > W + 1) o.push('tràn ngang'); for (const q of ['#online', '#playAI', '#name', '#levels', '#tos', '#looks', '#full']) { const r = document.querySelector(q).getBoundingClientRect(); if (r.left < -4 || r.right > W + 4 || r.top < 0 || r.bottom > Math.max(innerHeight, m.scrollHeight) + 1 || r.height < 24) o.push(q + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round)); } return o; }); ok(`màn chính ${w}×${h}: không nút nào bị cắt`, !bad.length, bad); }
  await H.setViewportSize({ width: 1100, height: 660 });

  // ---- đấu máy ----
  await H.fill('#name', 'Huyền'); await H.click('#playAI'); ok('màn giới thiệu VS hiện đúng hai người', await H.evaluate(() => document.querySelector('#vs').className === 'on' && /full2/.test(document.querySelector('#vs .l img').src) && /full3/.test(document.querySelector('#vs .r img').src)));
  ok('nhân vật đúng người đã chọn, vợt gắn vào tay, chân chạm đất', ...await H.evaluate(() => { CL.advance(.3); CL.M.p[0].wrap.updateMatrixWorld(true); const p = CL.M.p[0], w = n => p.g.getObjectByName(n).getWorldPosition(p.wrap.position.clone()), d = w('grip').distanceTo(w('handR')), f = Math.min(w('footL').y, w('footR').y); return [CL.M.p.map(x => x.look).join() === '2,3' && !!p.g.getObjectByName('grip').children.length && d < .12 && f > .04 && f < .16, { d, f }]; }));
  const st = () => H.evaluate(() => ({ state: CL.M.state, score: CL.M.score, server: CL.M.server, hits: CL.M.hits }));
  ok('vào trận: người chơi giao cầu trước', (await st()).state === 'serve' && /giao cầu/.test(await H.locator('#hint').innerText()));
  const bone = await H.evaluate(() => { const p = CL.M.p[0]; CL.advance(.1); const a = p.g.getObjectByName('handR').getWorldPosition(p.wrap.position.clone()), h = p.g.getObjectByName('head').getWorldPosition(p.wrap.position.clone()); return { hand: a.y, head: h.y }; });
  ok('xương hoạt động: tay cầm vợt ngang ngực, đầu ở trên', bone.hand > .7 && bone.hand < 1.5 && bone.head > 1.3 && bone.head < 1.75, bone);
  await H.keyboard.press('KeyJ'); ok('phím J giao cầu', (await st()).state === 'rally');
  const x0 = await H.evaluate(() => { const x = CL.M.p[0].x; CL.cfg.assist = false; CL.keys.KeyD = true; CL.advance(.4); CL.keys.KeyD = false; return [x, CL.M.p[0].x]; });
  ok('phím D chạy sang phải', x0[1] > x0[0] + 1, x0);
  const bot = () => { const M = CL.M; if (M.state === 'serve' && M.server === M.me) CL.press('clear'); if (M.state === 'rally' && M.shot.by !== M.me) { const q = CL.shuttle(), p = M.p[M.me], s = M.me ? -1 : 1; if (q.z * s > 0 && q.y < 2.3 && q.y > .3 && Math.hypot(q.x - p.x, q.z - p.z) < 1.35) CL.press(q.y > 2 ? 'smash' : 'clear'); } };
  await H.addScriptTag({ content: 'window.bot=' + bot.toString() }); await G.addScriptTag({ content: 'window.bot=' + bot.toString() });
  const ai = await H.evaluate(() => { CL.cfg.assist = true; CL.cfg.level = 0; CL.seed(12); CL.startAI(); let max = 0; for (let i = 0; i < 9000 && CL.M.state !== 'over'; i++) { bot(); CL.advance(1 / 30, 1 / 60); max = Math.max(max, CL.M.longest); } return { state: CL.M.state, score: CL.M.score, max }; });
  ok('đấu máy chơi hết trận, có pha cầu qua lại', ai.state === 'over' && Math.max(...ai.score) >= 11 && ai.max >= 6, ai);
  await H.waitForSelector('#end.on'); ok('màn kết thúc: thống kê trận', /^\d+ chạm$/.test(await H.locator('#st0').innerText()) && /km\/h|–/.test(await H.locator('#st1').innerText())); ok('màn kết thúc có tỉ số + đấu lại', /–/.test(await H.locator('#endS').innerText()) && await H.locator('#again').isVisible()); await H.click('#again'); ok('đấu lại', (await st()).score.join() === '0,0'); await H.click('#menuBtn'); await H.click('#leave'); ok('rời sân về sảnh', await H.locator('#menu.on').count() === 1);

  // ---- online ----
  await H.click('#online'); await H.click('#create'); await H.waitForSelector('#wait.on'); const code = (await H.locator('#code').innerText()).trim();
  ok('tạo sân mã 4 số, vào danh sách chờ', /^\d{4}$/.test(code) && hub.tree.mplobby[code].game === 'caulong' && hub.tree.mplobby[code].count === 1, code);
  await G.tap('#online'); ok('chưa có tên thì không vào được', (await G.tap('#quick'), await G.locator('#lobby.on').count()) === 1); await G.tap('#lobbyBack'); await G.fill('#name', '<b>Khách</b>'); await G.tap('#online'); await G.waitForSelector('.room');
  ok('khách thấy sân đang chờ (tên hiện dạng chữ, không chạy HTML)', (await G.locator('.room b').innerText()) === 'Huyền' && (await G.locator('.room i').innerText()) === '#' + code);
  await G.tap('#quick'); await H.waitForFunction(() => CL.M && CL.M.mode === 'net'); await G.waitForFunction(() => CL.M && CL.M.mode === 'net');
  ok('ghép trận nhanh: cả hai vào trận, tên đúng bên', (await H.locator('#n1').innerText()) === '<b>Khách</b>' && (await G.locator('#n1').innerText()) === 'Huyền' && await G.evaluate(() => CL.M.me === 1 && !document.querySelector('#n1 b')));
  const step = async (n, f) => { for (let i = 0; i < n; i++) { await Promise.all([H, G].map(p => p.evaluate(play => { for (let k = 0; k < 4; k++) { if (play) bot(); CL.advance(1 / 60); } }, f !== false))); await wait(4); } };
  await G.evaluate(() => CL.advance(.2)); await H.evaluate(() => CL.press('clear')); await G.waitForFunction(() => CL.M.state === 'rally');
  const sync = await Promise.all([H, G].map(p => p.evaluate(() => ({ by: CL.M.shot.by, x: +CL.M.shot.x.toFixed(2), z: +CL.M.shot.z.toFixed(2) })))); ok('giao cầu đồng bộ: hai máy cùng đường bay', JSON.stringify(sync[0]) === JSON.stringify(sync[1]) && sync[0].by === 0, sync);
  let maxHits = 0; for (let i = 0; i < 40 && maxHits < 4; i++) { await step(5); maxHits = Math.max(maxHits, await H.evaluate(() => CL.M.longest)); }
  ok('đánh qua lại online', maxHits >= 4, maxHits); if (SHOT) { await H.evaluate(() => CL.frame()); await H.screenshot({ path: SHOT + '/cl_host.png' }); await G.evaluate(() => CL.frame()); await G.screenshot({ path: SHOT + '/cl_mobile.png' }); }
  for (let i = 0; i < 120; i++) { await step(4, false); if (await H.evaluate(() => CL.M.score[0] + CL.M.score[1] >= 1)) break; } await step(10, false);
  const sc = await Promise.all([H, G].map(p => p.evaluate(() => CL.M.score.join()))); ok('ghi điểm đồng bộ hai máy', sc[0] === sc[1] && sc[0] !== '0,0', sc);
  for (let i = 0; i < 40; i++) { if (await H.evaluate(() => CL.M.state === 'serve')) break; await step(4, false); }
  await H.evaluate(() => { CL.M.score = [10, 3]; CL.M.server = 0; }); await G.evaluate(() => { CL.M.score = [10, 3]; CL.M.server = 0; });
  await H.evaluate(() => CL.press('clear')); await G.waitForFunction(() => CL.M.state === 'rally'); for (let i = 0; i < 150; i++) { await step(4, false); if (await G.evaluate(() => CL.M.state !== 'rally')) break; } await step(5, false);
  const end = await Promise.all([H, G].map(p => p.evaluate(() => [CL.M.state, CL.M.winner, CL.M.score.join()]))); ok('hết trận online: hai máy cùng kết quả', end[0].join() === end[1].join() && end[0][0] === 'over' && end[0][1] === 0, end);
  await H.waitForSelector('#end.on'); await G.waitForSelector('#end.on'); ok('bên thắng/thua hiện đúng', /THẮNG/.test(await H.locator('#endT').innerText()) && /THUA/.test(await G.locator('#endT').innerText()));
  await G.tap('#again'); await wait(200); await H.click('#again'); await G.waitForFunction(() => CL.M.state === 'serve' && CL.M.score.join() === '0,0'); ok('đấu lại khi cả hai đồng ý', (await H.evaluate(() => CL.M.score.join())) === '0,0');
  const t = await G.evaluate(() => ({ joy: getComputedStyle(document.querySelector('#joy')).display, keys: getComputedStyle(document.querySelector('#keys')).display, w: document.documentElement.scrollWidth, btn: [...document.querySelectorAll('#acts button')].every(b => { const r = b.getBoundingClientRect(); return r.right <= innerWidth && r.bottom <= innerHeight && r.width >= 60; }) }));
  ok('điện thoại: cần điều khiển + 3 nút trong màn hình', t.joy === 'block' && t.keys === 'none' && t.w <= 390 && t.btn, t);
  const j = await G.locator('#joy').boundingBox(); await G.evaluate(([x, y]) => { const e = document.querySelector('#joy'); e.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 9, clientX: x, clientY: y, bubbles: true })); }, [j.x + j.width, j.y + j.height / 2]); ok('cần điều khiển đẩy phải', await G.evaluate(() => CL.joy.x > .9)); await G.evaluate(() => document.querySelector('#joy').dispatchEvent(new PointerEvent('pointerup', { pointerId: 9, bubbles: true }))); ok('nhả cần', await G.evaluate(() => CL.joy.x === 0));
  await G.tap('#menuBtn'); await G.tap('#leave'); await H.waitForSelector('#end.on'); ok('đối thủ rời sân: báo cho người còn lại', /rời sân/.test(await H.locator('#endI').innerText()) && await H.locator('#again').isHidden());
  await H.click('#toMenu'); await wait(300); ok('chủ sân rời: phòng bị xoá sạch', !(hub.tree.mprooms || {})[code] && !(hub.tree.mplobby || {})[code]);
  ok('không lỗi JS', !errs.length, errs.slice(0, 4)); console.log(`\n${pass} đạt, ${fail} lỗi`); await b.close(); srv.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('LỖI', e.stack.slice(0, 700), String(JSON.stringify(dbg()[1])).slice(0, 500)); process.exit(1); });
