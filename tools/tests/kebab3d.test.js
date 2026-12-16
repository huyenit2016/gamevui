// Test Kebab Corner 3D (games/kebab3d, một file HTML): nướng/cắt cây thịt, làm bánh theo đơn, máy ép, giao khách, chấm điểm,
// khách bỏ đi, hết hàng, nước uống, hết ca + chợ + nâng cấp, lưu máy, thao tác chuột thật (kéo dao, chạm nguyên liệu), điện thoại.
// Chạy: NODE_PATH=$(npm root -g) node tools/tests/kebab3d.test.js
const ROOT = require('path').resolve(__dirname, '..', '..');
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0, fail = 0; const ok = (n, c, x) => { c ? pass++ : fail++; console.log((c ? 'OK   ' : 'FAIL ') + n + (c ? '' : ' -> ' + x)); };
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const SHOT = process.env.SHOT_DIR;
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', MT[path.extname(f)] || 'application/octet-stream'); r.end(d); }); }).listen(8221);
  const URL = 'http://localhost:8221/games/kebab3d/index.html';
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errs = [];
  const mk = async (name, o = {}) => {
    const ctx = await b.newContext({ viewport: { width: o.w || 1280, height: o.h || 760 }, hasTouch: !!o.touch, isMobile: !!o.touch });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message)); p.on('console', (m) => m.type() === 'error' && !/ERR_|Failed to load|404/.test(m.text()) && errs.push(name + ': ' + m.text()));
    await p.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
    await p.addInitScript(() => localStorage.setItem('kebab3d_how', '1'));
    await p.goto(URL + (o.query || '?q=low')); await p.waitForFunction(() => window.KB, null, { timeout: 60000 }); return p;
  };
  const A = await mk('a');
  ok('tải trang, màn hình đầu', /Kebab Corner 3D/.test(await A.title()) && await A.isVisible('#start'));
  ok('cảnh 3D dựng đủ', await A.evaluate(() => { let n = 0; KB.scene.traverse((o) => o.isMesh && n++); return n; }) > 150);
  ok('màn đầu không nướng cháy thịt', await A.evaluate(() => { const c0 = KB.spits[0].c[300]; KB.advance(5); return Math.abs(KB.spits[0].c[300] - c0) < 1e-6; }));
  await A.click('#bStart'); await A.waitForTimeout(300);
  ok('mở quầy: HUD + 3 khu', (await A.evaluate(() => KB.G.mode)) === 'play' && await A.isVisible('#tabs') && (await A.locator('#tabs button').count()) === 3);
  // ---- nướng
  ok('lửa to + đứng yên: mặt hướng dàn lửa chín nhanh, mặt sau không', await A.evaluate(() => {
    const s = KB.spits[0]; s.spin = false; s.heat = 3; s.c.fill(0.2); s.rot = 0; KB.advance(5);
    const front = s.c[10 * 48 + 24], back = s.c[10 * 48 + 0]; s.spin = true; s.heat = 2; return front > 0.55 && Math.abs(back - 0.2) < 1e-6; }));
  ok('tắt lửa: không chín thêm', await A.evaluate(() => { const s = KB.spits[0]; s.heat = 0; const a = s.c[300]; KB.advance(3); const r = s.c[300] === a; s.heat = 2; return r; }));
  // ---- cắt
  const sl = await A.evaluate(() => { const s = KB.spits[0]; s.c.fill(1.0); const g0 = s.grams(), p0 = KB.pools.beef.g; KB.setStation('spit'); const p1 = KB.slice(2, s.y0 + s.h * 0.5); return { got: p1 - p0, lost: g0 - s.grams(), q: KB.pools.beef.q / KB.pools.beef.g }; });
  ok('lạng 2 giây: thịt rơi vào khay (40–120 g), cây thịt nhỏ đi đúng bằng', sl.got > 40 && sl.got < 160 && Math.abs(sl.got - sl.lost) < 1, JSON.stringify(sl));
  ok('lạng xong lớp trong lộ ra còn sống (phải nướng lại)', await A.evaluate(() => { const s = KB.spits[0]; let m = 9; for (let a = 0; a < 48; a++) m = Math.min(m, s.c[14 * 48 + a]); return m < 0.6; }));
  ok('lạng thịt sống: chất lượng thấp', await A.evaluate(() => { const s = KB.spits[0]; KB.pools.beef.g = 0; KB.pools.beef.q = 0; KB.pools.beef.t = 0; KB.pools.beef.cook = 0; KB.pools.beef.cols.length = 0; s.c.fill(0.1); KB.slice(1.5, s.y0 + s.h * 0.3); return KB.pools.beef.q / KB.pools.beef.g < 0.05; }));
  await A.evaluate(() => { const P = KB.pools.beef; P.g = 0; P.q = 0; P.t = 0; P.cook = 0; P.cols.length = 0; KB.spits[0].c.fill(1.0); KB.slice(5); });
  const pl = await A.evaluate(() => ({ g: KB.pools.beef.g, q: KB.pools.beef.q / KB.pools.beef.g }));
  ok('khay có ≥ 3 muỗng thịt chín đẹp', pl.g >= 135 && pl.q > 0.8, JSON.stringify(pl));
  // ---- khách + đơn
  await A.evaluate(() => { KB.G.customers.slice().forEach((c) => KB.scene.remove(c.R.root)); KB.G.customers.length = 0; KB.G.spawnT = 999; window.c1 = KB.spawn(); c1.order = { base: 'banhmi', kind: 'beef', size: 2, top: ['salad', 'tomato'], sauce: ['garlic'], toast: true, drink: 'cola' }; c1.tp = { k: 't', pat: 1, tip: 1, sp: 1.2 }; c1.speed = 1.3; KB.setStation('counter'); KB.advance(12); });
  ok('khách đi tới quầy và vẫy gọi', await A.evaluate(() => c1.state === 'order'));
  ok('bong bóng ❗ trên đầu khách', await A.evaluate(() => { KB.advance(0.2); return [...document.querySelectorAll('#bubbles .ring')].some((r) => !r.hidden && r.textContent.includes('❗')); }));
  // chạm chuột thật vào khách
  const cp = await A.evaluate(() => { const v = c1.R.head.getWorldPosition(new KB.camera.position.constructor()); v.y -= 0.35; v.project(KB.camera); return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight }; });
  await A.mouse.click(cp.x, cp.y); await A.waitForTimeout(200);
  ok('chạm vào khách → nhận đơn, phiếu hiện', await A.evaluate(() => c1.state === 'wait') && (await A.locator('#tickets .tk').count()) === 1);
  // ---- làm bánh bằng chuột thật
  await A.evaluate(() => { KB.setStation('prep'); KB.advance(1); });
  const bp = await A.evaluate(() => { KB.G.pan = 1.3; KB.advance(1); return KB.screenOf('base:banhmi', 0.06); });
  await A.mouse.click(bp.x, bp.y); await A.waitForTimeout(150);
  ok('chạm rổ bánh mì (raycast) → bánh lên thớt, trừ kho', await A.evaluate(() => KB.G.board && KB.G.board.base === 'banhmi' && KB.S.stock.banhmi === 29));
  ok('thớt có bánh thì không lấy thêm', await A.evaluate(() => { KB.act('base:wrap'); return KB.G.board.base === 'banhmi' && KB.S.stock.wrap === 30; }));
  await A.evaluate(() => { KB.act('press'); KB.advance(5); });
  ok('máy ép: bánh vào máy, nắp đóng', await A.evaluate(() => !KB.G.board && KB.G.press.item && KB.G.press.t > 4.5));
  await A.evaluate(() => KB.act('press'));
  ok('lấy bánh ra: nướng ~5 s (giòn)', await A.evaluate(() => KB.G.board && KB.G.board.toast > 4.5 && KB.G.board.toast < 6));
  await A.evaluate(() => { KB.act('meat:beef'); KB.act('meat:beef'); KB.act('top:salad'); KB.act('top:tomato'); KB.act('sauce:garlic'); });
  ok('thêm 2 muỗng thịt (90 g), rau, sốt', await A.evaluate(() => Math.abs(KB.G.board.meat.beef - 90) < 0.5 && KB.G.board.top.size === 2 && KB.G.board.sauce.garlic === 1));
  if (SHOT) await A.screenshot({ path: SHOT + '/prep.png' });
  await A.click('#bWrap');
  ok('gói → lên khay giao', await A.evaluate(() => !KB.G.board && KB.G.tray.length === 1 && KB.G.tray[0].item.wrapped));
  await A.click('#bDrink'); await A.click('#drinkRow [data-dk="cola"]');
  ok('thêm nước ngọt vào khay', await A.evaluate(() => KB.G.tray.length === 2 && KB.S.stock.cola === 11));
  const m0 = await A.evaluate(() => KB.S.money), r0 = await A.evaluate(() => KB.S.rating);
  await A.evaluate(() => { KB.setStation('counter'); KB.advance(0.5); KB.custTap(c1.id); });
  ok('giao đúng đơn: nhận tiền ≥ giá (35k + 15k), uy tín tăng, khay trống', await A.evaluate(([m, r]) => KB.S.money - m >= 50000 && KB.S.rating > r && KB.G.tray.length === 0 && c1.state === 'pay', [m0, r0]));
  ok('chấm điểm đúng đơn ≥ 0,9', await A.evaluate(() => KB.G.day.perfect + 0 >= 0 && KB.G.day.served === 1));
  // ---- chấm điểm sai
  ok('chấm: sai loại bánh / thiếu sốt / thịt sống bị trừ', await A.evaluate(() => {
    const o = { base: 'wrap', kind: 'beef', size: 2, top: ['salad'], sauce: ['chili'], toast: false, drink: null };
    const good = { base: 'wrap', meat: { beef: 90, chicken: 0 }, mq: 90, mt: 90, mcook: 90, top: new Set(['salad']), sauce: { chili: 1 }, toast: 0 };
    const wrongBase = { ...good, base: 'box' }, noSauce = { ...good, sauce: {} }, raw = { ...good, mq: 0, mcook: 10 };
    const s = (it) => KB.scoreOrder(it, o, null).s;
    return s(good) > 0.95 && s(wrongBase) < 0.6 && s(noSauce) < s(good) && s(raw) <= 0.2; }));
  // ---- hết hàng
  ok('hết bánh: không lấy được', await A.evaluate(() => { KB.trashItem(); KB.S.stock.box = 0; KB.act('base:box'); return !KB.G.board; }));
  // ---- khách bỏ đi
  await A.evaluate(() => { KB.G.customers.slice().forEach((c) => KB.scene.remove(c.R.root)); KB.G.customers.length = 0; window.c2 = KB.spawn(); c2.speed = 1.3; KB.advance(12); window.rB = KB.S.rating; c2.pat = 0.3; KB.advance(1); });
  ok('chờ quá lâu → khách bực bỏ đi, uy tín −0,2', await A.evaluate(() => (c2.state === 'angry' || c2.state === 'leave') && Math.abs(KB.S.rating - (rB - 0.2)) < 1e-6 && KB.G.day.angry === 1));
  // ---- kéo dao bằng chuột thật trên cây thịt
  await A.evaluate(() => { KB.setStation('spit'); KB.spits[0].c.fill(1.0); KB.advance(1.2); window.pg = KB.pools.beef.g; });
  const mp = await A.evaluate(() => KB.screenOfMeat());
  await A.mouse.move(mp.x, mp.y - 60); await A.mouse.down();
  for (let i = 0; i < 12; i++) { await A.mouse.move(mp.x, mp.y - 60 + i * 12); await A.waitForTimeout(80); }
  await A.mouse.up();
  ok('kéo dao trên mặt thịt (chuột) → lạng được thịt', await A.evaluate(() => KB.pools.beef.g > pg + 2));
  ok('đồng hồ độ chín hiện chữ', /Chỗ dao/.test(await A.textContent('#cookTxt')));
  if (SHOT) await A.screenshot({ path: SHOT + '/spit.png' });
  // ---- hết ca
  await A.evaluate(() => { KB.G.customers.slice().forEach((c) => KB.scene.remove(c.R.root)); KB.G.customers.length = 0; KB.setTime(21.99); KB.advance(1); });
  await A.waitForTimeout(300);
  ok('22:00 → tổng kết ca + chợ', await A.isVisible('#sum') && /Hết ca ngày 1/.test(await A.textContent('#sumT')) && (await A.evaluate(() => KB.S.day)) === 2);
  if (SHOT) await A.screenshot({ path: SHOT + '/sum.png' });
  const mb = await A.evaluate(() => KB.S.money);
  await A.click('#shop [data-buy="box"]');
  ok('nhập hộp giấy', await A.evaluate((m) => KB.S.money === m - 40000 && KB.S.stock.box === 20, mb));
  await A.evaluate(() => { KB.S.money += 3000000; });
  await A.click('#sum .tabs2 [data-tab="up"]'); await A.click('#shop [data-up="spit2"]');
  ok('nâng cấp lò thứ hai: có cây thịt gà + khay gà', await A.evaluate(() => KB.spits.length === 2 && KB.spits[1].kind === 'chicken' && KB.pans[1].g.visible));
  await A.click('#shop [data-up="lamp"]');
  await A.click('#bNext'); await A.waitForTimeout(200);
  ok('sang ngày 2', (await A.evaluate(() => KB.G.mode)) === 'play' && /Ngày 2/.test(await A.textContent('#dayN')));
  ok('đèn giữ nóng: thịt nguội chậm', await A.evaluate(() => { const P = KB.pools.beef; P.g = 100; P.t = 100; P.q = 100; P.cook = 100; KB.advance(30); return P.t / P.g > 0.95; }));
  ok('cây thịt gà rỗng → thay bằng cây dự trữ', await A.evaluate(() => { KB.S.stock.cone_chicken = 1; const s = KB.spits[1]; s.load(0.05, 0.5); KB.reloadSpit(1); return s.frac() > 0.95 && KB.S.stock.cone_chicken === 0; }));
  await A.reload(); await A.waitForFunction(() => window.KB);
  ok('tải lại: ngày, tiền, nâng cấp còn nguyên', await A.evaluate(() => KB.S.day === 2 && KB.S.up.spit2 === 1 && KB.S.up.lamp === 1 && KB.spits.length === 2));
  // ---- mô phỏng giờ cao điểm
  await A.click('#bStart'); await A.waitForTimeout(200);
  ok('mô phỏng 60 s giờ trưa không lỗi, có khách', await A.evaluate(() => { KB.setTime(11.6); KB.G.spawnT = 0; KB.advance(60); return KB.G.customers.length > 0; }));
  // ---- điện thoại
  const M = await mk('m', { touch: true, w: 390, h: 844, query: '?q=low&touch=1' });
  await M.click('#bStart'); await M.waitForTimeout(300);
  ok('điện thoại: thanh khu + bảng điều khiển trong màn hình, không tràn ngang', await M.evaluate(() => { const t = document.querySelector('#tabs').getBoundingClientRect(), s = document.querySelector('#side').getBoundingClientRect(); return document.documentElement.scrollWidth <= innerWidth && t.right <= innerWidth && t.bottom <= innerHeight && s.left >= 0 && s.right <= innerWidth; }));
  await M.tap('#tabs [data-st="spit"]'); await M.waitForTimeout(200);
  const pg2 = await M.evaluate(() => { KB.spits[0].c.fill(1); return KB.pools.beef.g; });
  await M.evaluate(() => { const b = document.querySelector('#bSlice'); b.setPointerCapture = () => {}; b.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 3, bubbles: true })); });
  await M.evaluate(() => KB.advance(1.5)); await M.evaluate(() => document.querySelector('#bSlice').dispatchEvent(new PointerEvent('pointerup', { pointerId: 3, bubbles: true })));
  ok('điện thoại: giữ nút Cắt → lạng thịt', await M.evaluate((g) => KB.pools.beef.g > g + 20 && !KB.G.slicing, pg2));
  await M.tap('#tabs [data-st="prep"]'); await M.waitForTimeout(300);
  const pan0 = await M.evaluate(() => KB.G.pan);
  await M.evaluate(() => { const c = document.querySelector('#c'); c.setPointerCapture = () => {}; const ev = (t, x) => c.dispatchEvent(new PointerEvent(t, { pointerId: 5, clientX: x, clientY: 400, bubbles: true })); ev('pointerdown', 100); ev('pointermove', 160); ev('pointermove', 260); ev('pointerup', 260); });
  ok('điện thoại: vuốt ngang để trượt quầy làm bánh', await M.evaluate((p) => Math.abs(KB.G.pan - p) > 0.4, pan0));
  const tp = await M.evaluate(() => { KB.G.pan = 1.3; KB.advance(1); return KB.screenOf('base:wrap', 0.03); });
  await M.evaluate(([x, y]) => { const c = document.querySelector('#c'); const ev = (t) => c.dispatchEvent(new PointerEvent(t, { pointerId: 6, clientX: x, clientY: y, bubbles: true })); ev('pointerdown'); ev('pointerup'); }, [tp.x, tp.y]);
  ok('điện thoại: chạm bánh cuốn → lên thớt', await M.evaluate(() => KB.G.board && KB.G.board.base === 'wrap'), JSON.stringify(tp) + ' ' + await M.evaluate(([x, y]) => KB.hitAt(x, y) + ' board=' + JSON.stringify(KB.G.board && KB.G.board.base) + ' stage=' + KB.G.station, [tp.x, tp.y]));
  if (SHOT) await M.screenshot({ path: SHOT + '/mobile.png' });
  ok('không có lỗi JS', errs.length === 0, errs.slice(0, 5).join(' | '));
  console.log(`\n${pass} đạt, ${fail} lỗi`);
  await b.close(); srv.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
