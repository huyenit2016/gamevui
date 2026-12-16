// Test Hủ Tiếu Gõ 3D (games/hutieugo): tải trang, chọn nhân vật, đi bộ + va chạm, nhận đơn → nấu → giao → thu tiền, chấm điểm sai món,
// khách bỏ đi khi chờ lâu, gõ mõ, hết đêm + chợ + nâng cấp, lưu máy, điện thoại cảm ứng.
// Chạy: NODE_PATH=$(npm root -g) node tools/tests/hutieugo.test.js   (Three.js phục vụ cục bộ từ vendor/three)
const ROOT = require('path').resolve(__dirname, '..', '..');
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0, fail = 0; const ok = (n, c, x) => { c ? pass++ : fail++; console.log((c ? 'OK   ' : 'FAIL ') + n + (c ? '' : ' -> ' + x)); };
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.woff2': 'font/woff2' };
const SHOT = process.env.SHOT_DIR;
(async () => {
  const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', MT[path.extname(f)] || 'application/octet-stream'); r.end(d); }); }).listen(8211);
  const URL = 'http://localhost:8211/games/hutieugo/index.html';
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), errs = [];
  const mk = async (name, o = {}) => {
    const ctx = await b.newContext({ viewport: { width: o.w || 1280, height: o.h || 760 }, hasTouch: !!o.touch, isMobile: !!o.touch });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message)); p.on('console', (m) => m.type() === 'error' && !/ERR_|Failed to load|404/.test(m.text()) && errs.push(name + ': ' + m.text()));
    await p.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
    if (o.save) await p.addInitScript((s) => localStorage.setItem('hutieugo_v1', JSON.stringify(s)), o.save);
    await p.addInitScript(() => localStorage.setItem('hutieugo_how', '1'));
    await p.goto(URL + (o.query || '?q=low')); await p.waitForFunction(() => window.HTG, null, { timeout: 60000 }); return p;
  };
  const A = await mk('a');
  ok('tải trang + tiêu đề', /Hủ Tiếu Gõ 3D/.test(await A.title()) && await A.isVisible('#start'));
  ok('màn hình đầu: mô hình diorama nền tối (ẩn phố, hiện đế)', await A.evaluate(() => HTG.W.diorama && HTG.W.base.visible && !HTG.W.sky.visible && HTG.W.extras.length > 20 && HTG.W.extras.every((o) => !o.visible)));
  const meshes = await A.evaluate(() => { let n = 0; HTG.scene.traverse((o) => o.isMesh && n++); return n; });
  ok('cảnh 3D dựng đủ (nhiều mesh)', meshes > 300, meshes);
  if (SHOT) await A.screenshot({ path: SHOT + '/title.png' });
  await A.click('#chars [data-c="vendorM"]');
  ok('chọn Chú Tư (lưu máy)', await A.evaluate(() => HTG.S.char === 'vendorM' && JSON.parse(localStorage.getItem('hutieugo_v1')).char === 'vendorM'));
  await A.click('#chars [data-c="vendorF"]');
  await A.click('#bStart'); await A.waitForTimeout(300); await A.evaluate(() => HTG.setRain(0));
  ok('vào chế độ chơi, HUD hiện', (await A.evaluate(() => HTG.mode)) === 'play' && await A.isVisible('#hud') && await A.isVisible('#act'));
  // đi bộ
  const x0 = await A.evaluate(() => HTG.player.position.x);
  await A.keyboard.down('d'); await A.waitForFunction((x) => HTG.player.position.x - x > 0.8, x0, { timeout: 30000 }).catch(() => {}); await A.keyboard.up('d');
  ok('đi bộ bằng phím D', (await A.evaluate(() => HTG.player.position.x)) - x0 > 0.8);
  ok('va chạm: không đi xuyên xe hủ tiếu / xuống đường', await A.evaluate(() => { HTG.tp(0, -2.2); const a = HTG.player.position.z; HTG.tp(0, 6); return (a > -1.7 || Math.abs(HTG.player.position.x) > 1.1) && HTG.player.position.z <= 2.45; }));
  // lỗi di chuyển đã sửa
  ok('FPS thấp (khung 0,1 s) vẫn đi đúng tốc độ 2,6 m/s', await A.evaluate(() => { HTG.tp(-6, 0.5); const x = HTG.player.position.x; HTG.keys.KeyD = true; HTG.advance(0.1, 0.1); HTG.advance(0.1, 0.1); HTG.keys.KeyD = false; const d = Math.hypot(HTG.player.position.x - x, HTG.player.position.z - 0.5); return d > 0.48 && d < 0.56; }));
  ok('không đi xuyên ghế nhựa', await A.evaluate(() => { const st = HTG.G.activeSeats()[0].pos; HTG.tp(st.x + 0.05, st.z + 0.05); return Math.hypot(HTG.player.position.x - st.x, HTG.player.position.z - st.z) > 0.44; }));
  ok('đi thẳng vào tường/ô cửa không lọt vào trong', await A.evaluate(() => { const y0 = HTG.cam.yaw; HTG.cam.yaw = 0; const res = []; for (const x of [-2.0, -1.35, 1.4, 2.2, 0]) { HTG.tp(x, -1.0); HTG.keys.KeyW = true; HTG.advance(2); HTG.keys.KeyW = false; res.push(HTG.player.position.z); } HTG.cam.yaw = y0; return res.every((z) => z > -1.95); }));
  ok('mở bảng nấu khi đang giữ cần → thả cần, đóng bảng không tự đi', await A.evaluate(() => { HTG.tp(0.2, -1.3); HTG.joy.x = 1; HTG.joy.id = 9; HTG.openCook(); const r = HTG.joy.x === 0 && HTG.joy.id === null; HTG.closeCook(); const x = HTG.player.position.x; HTG.advance(0.5); return r && Math.abs(HTG.player.position.x - x) < 1e-6; }));
  ok('vào chơi: tắt mô hình diorama, hiện phố', await A.evaluate(() => !HTG.W.diorama && !HTG.W.base.visible && HTG.W.extras.every((o) => o.visible)));
  // khách tới, ngồi xuống, gọi món
  await A.evaluate(() => { HTG.G.customers.slice().forEach((c) => HTG.G.remove(c)); HTG.G.spawnT = 999; window.c1 = HTG.spawn('student'); c1.order = { dish: 'namvang', extra: 'nohanh', extraT: 'không hành' }; HTG.advance(14); });
  ok('khách đi tới ghế và gọi món', await A.evaluate(() => c1.state === 'waitOrder' && Math.hypot(c1.root.position.x - c1.seat.pos.x, c1.root.position.z - c1.seat.pos.z) < 0.05));
  ok('bong bóng ❗ + vòng kiên nhẫn trên đầu khách', await A.evaluate(() => { HTG.advance(0.2); return [...document.querySelectorAll('#bubbles .ring')].some((r) => !r.hidden && r.textContent.includes('❗')); }));
  ok('ở xa: nút bấm mờ', await A.evaluate(() => { HTG.tp(-8, 1.5); return !HTG.act; }));
  const act = await A.evaluate(() => { const p = c1.root.position; return HTG.tp(p.x + 0.9 * Math.sign(-p.x || 1), p.z + 0.8)?.t; });
  ok('lại gần khách → TƯƠNG TÁC', act === 'TƯƠNG TÁC', act);
  await A.waitForTimeout(250); await A.click('#act');
  ok('nhận đơn → khách chờ món, có phiếu đơn', await A.evaluate(() => c1.state === 'waitFood') && (await A.locator('#tickets .tk').count()) === 1);
  // nấu
  ok('về xe → NẤU HỦ TIẾU', (await A.evaluate(() => HTG.tp(0.2, -1.3)?.t)) === 'NẤU HỦ TIẾU');
  await A.waitForTimeout(250); await A.click('#act');
  ok('mở bảng nấu, đơn đúng khách', await A.isVisible('#cook') && /Nam Vang/.test(await A.textContent('#want')) && /không hành/.test(await A.textContent('#want')));
  ok('bước 1: chưa chọn sợi thì chưa sang bước', await A.isDisabled('#cookNext') && (await A.locator('#stepBar .stp').count()) === 6);
  await A.click('#stepBody [data-n="hu"]');
  ok('chọn sợi → tự sang bước Trụng', (await A.evaluate(() => HTG.CK.step)) === 1 && await A.isVisible('#boilBtn') && await A.isDisabled('#cookNext'));
  // trụng: giữ tới vùng xanh rồi thả (dùng advance để xác định)
  await A.evaluate(() => { HTG.boilDown(); HTG.advance(1.65); HTG.boilUp(); });
  const q = await A.evaluate(() => HTG.CK.q);
  ok('trụng vào vùng xanh → chín tới', q === 1, q);
  await A.click('#cookNext');
  ok('bước Xóc ráo', (await A.evaluate(() => HTG.CK.step)) === 2 && await A.isVisible('#shakeBtn'));
  for (let i = 0; i < 3; i++) await A.click('#shakeBtn');
  await A.waitForTimeout(600);
  ok('xóc 3 lần → ráo, tự sang Topping, sợi hiện trong tô 3D', await A.evaluate(() => HTG.CK.shakes === 3 && HTG.CK.step === 3 && HTG.scene.children.some((o) => o.getObjectByName && o.getObjectByName('fill') && o.getObjectByName('fill').children.length >= 9)));
  for (const t of ['tom', 'thit', 'trung']) await A.click(`#stepBody [data-t="${t}"]`);
  await A.click('#cookNext');
  ok('bước Nước lèo: chưa chan thì chưa sang', (await A.evaluate(() => HTG.CK.step)) === 4 && await A.isDisabled('#cookNext'));
  await A.evaluate(() => { HTG.pourDown(); HTG.advance(1.8); HTG.pourUp(); });
  ok('chan nước lèo tới vạch → vừa', await A.evaluate(() => HTG.CK.bq === 1 && HTG.CK.broth > 0.72 && HTG.CK.broth < 0.9));
  await A.click('#cookNext');
  await A.click('#stepBody [data-h="gia"]');
  ok('bước Rau: hiện nút Múc ra', await A.isVisible('#cookGo') && !(await A.isDisabled('#cookGo')));
  if (SHOT) await A.screenshot({ path: SHOT + '/cook.png' });
  const st0 = await A.evaluate(() => ({ ...HTG.S.stock }));
  await A.click('#cookGo');
  ok('múc ra tô: đóng bảng, đang bưng 1 tô, trừ kho', await A.evaluate((s) => document.querySelector('#cook').hidden && HTG.G.carry.length === 1 && HTG.S.stock.tom === s.tom - 1 && HTG.S.stock.hanh === s.hanh && HTG.S.stock.nuoc === s.nuoc - 1, st0));
  ok('tô hiện trên tay nhân vật', await A.evaluate(() => { let f = false; HTG.player.traverse((o) => { if (o.name === 'fill') f = true; }); return f; }));
  ok('phiếu đơn đánh dấu đã nấu', await A.evaluate(() => { HTG.advance(0.2); return c1.cooked && !!document.querySelector('#tickets .tk.ok'); }));
  const g = await A.evaluate(() => { const p = c1.root.position; return HTG.tp(p.x + 0.9 * Math.sign(-p.x || 1), p.z + 0.8)?.t; });
  ok('tới bàn → GIAO MÓN', g === 'GIAO MÓN', g);
  const m0 = await A.evaluate(() => HTG.S.money), r0 = await A.evaluate(() => HTG.S.rep);
  await A.waitForTimeout(250); await A.click('#act');
  ok('giao món: khách ăn, tô trên bàn, điểm hoàn hảo', await A.evaluate(() => c1.state === 'eat' && c1.quality === 1 && HTG.G.carry.length === 0 && !!c1.bowl.parent));
  if (SHOT) { await A.evaluate(() => HTG.advance(1)); await A.screenshot({ path: SHOT + '/eat.png' }); }
  await A.evaluate(() => { HTG.tp(-8, 1.5); HTG.advance(12); });
  ok('ăn xong: để tiền trên bàn, uy tín tăng', await A.evaluate((r) => HTG.G.cashPiles.length === 1 && HTG.S.rep > r && HTG.G.cashPiles[0].amount >= 45000, r0));
  await A.evaluate(() => { const p = HTG.G.cashPiles[0].mesh.position; HTG.tp(p.x, p.z + 0.9); HTG.advance(0.1); });
  ok('đi ngang qua → thu tiền (giá + boa)', await A.evaluate((m) => HTG.G.cashPiles.length === 0 && HTG.S.money - m >= 45000 && HTG.G.night.served === 1, m0));
  await A.evaluate(() => { HTG.tp(-8, 1.5); HTG.advance(18); });
  ok('khách rời quán, ghế trống lại', await A.evaluate(() => HTG.G.customers.length === 0 && HTG.G.activeSeats().every((s) => !s.busy)));
  // chấm điểm
  ok('chấm điểm: thiếu nước lèo / không xóc ráo bị trừ', await A.evaluate(() => { const o = { dish: 'bovien', extra: 'none' }; return HTG.G.score({ noodle: 'hu', items: ['bovien'], herbs: ['hanh', 'gia'], q: 1, bq: 0.4, drain: false }, o) < 0.8; }));
  ok('chấm điểm: sai sợi + thiếu topping bị trừ', await A.evaluate(() => { const o = { dish: 'bovien', extra: 'none' }; const good = HTG.G.score({ noodle: 'hu', items: ['bovien'], herbs: ['hanh', 'gia'], q: 1 }, o); const bad = HTG.G.score({ noodle: 'mi', items: ['tom'], herbs: [], q: 0.4 }, o); return good === 1 && bad < 0.4; }));
  // khách bỏ đi
  await A.evaluate(() => { window.c2 = HTG.spawn('office'); HTG.advance(16); window.rB = HTG.S.rep; c2.pat = 0.5; HTG.advance(1); });
  ok('chờ quá lâu → khách bực bỏ đi, uy tín −0,2', await A.evaluate(() => (c2.state === 'angryLeave' || c2.state === 'leave') && Math.abs(HTG.S.rep - (rB - 0.2)) < 1e-6 && HTG.G.night.angry === 1));
  // gõ mõ
  await A.evaluate(() => { HTG.advance(10); HTG.G.spawnT = 50; });
  await A.keyboard.press('g');
  ok('gõ mõ: tăng khách (spawnT giảm, hồi chiêu)', await A.evaluate(() => HTG.G.spawnT <= 1.2 && HTG.G.knockT > 0 && HTG.G.knockCD > 0));
  // khay bưng / hết hàng
  ok('hết nguyên liệu → báo lỗi, không nấu', await A.evaluate(() => { HTG.S.stock.bovien = 0; const r = HTG.G.cook({ noodle: 'hu', items: ['bovien'], herbs: [], q: 1 }); return r && /Hết/.test(r.error); }));
  // phụ bếp (nâng cấp) nấu đúng đơn
  ok('phụ bếp nấu đúng đơn', await A.evaluate(() => { const c = { order: { dish: 'hoanhthanh', extra: 'nogia' } }; const s = HTG.perfectSpec(c); return HTG.G.score(s, c.order) === 1; }));
  // hết đêm
  await A.evaluate(() => { HTG.G.customers.slice().forEach((c) => HTG.G.remove(c)); HTG.setTime(23.99); HTG.advance(1); });
  await A.waitForTimeout(300);
  ok('24:00 → tổng kết đêm + chợ', await A.isVisible('#sum') && /Hết ngày 1/.test(await A.textContent('#sumT')) && (await A.evaluate(() => HTG.S.night)) === 2);
  if (SHOT) await A.screenshot({ path: SHOT + '/sum.png' });
  const mB = await A.evaluate(() => HTG.S.money);
  await A.click('#shop [data-buy="tom"]');
  ok('mua nguyên liệu ở chợ', await A.evaluate((m) => HTG.S.money === m - 75000 && HTG.S.stock.tom >= 15, mB));
  await A.evaluate(() => { HTG.S.money += 2000000; });
  await A.click('#sum .tabs [data-tab="up"]'); await A.click('#shop [data-up="table2"]');
  ok('nâng cấp bàn 2 → bàn hiện, thêm 3 ghế', await A.evaluate(() => HTG.S.up.table2 === 1 && HTG.G.activeSeats().length === 6 && HTG.W.tables[1].g.visible));
  await A.click('#shop [data-up="lights"]');
  ok('dây đèn lồng hiện', await A.evaluate(() => HTG.W.lanterns.visible));
  await A.click('#bNext'); await A.waitForTimeout(200);
  ok('sang ngày 2', (await A.evaluate(() => HTG.mode)) === 'play' && /Ngày 2/.test(await A.textContent('#nightN')));
  await A.reload(); await A.waitForFunction(() => window.HTG);
  ok('tải lại: tiền/nâng cấp/đêm còn nguyên', await A.evaluate(() => HTG.S.night === 2 && HTG.S.up.table2 === 1 && HTG.S.up.lights === 1 && HTG.W.lanterns.visible));
  // tự chơi 1 đêm ngắn để kiểm tra không lỗi
  await A.evaluate(() => { HTG.start(); HTG.G.spawnT = 0; });
  ok('mô phỏng 60 s giờ cao điểm không lỗi, có khách', await A.evaluate(() => { HTG.setTime(19.2); HTG.advance(60); return HTG.G.customers.length > 0; }));
  if (SHOT) { await A.evaluate(() => { HTG.tp(1.2, 0.8); HTG.advance(0.5); }); await A.screenshot({ path: SHOT + '/play.png' }); }
  // ngày đêm
  const env = await A.evaluate(() => { HTG.setRain(0); HTG.setTime(16.5); HTG.advance(0.1); const E = HTG.W.env; const d = { sun: E.sun.intensity, lamp: E.sl.intensity, hemi: E.hemi.intensity }; HTG.setTime(21); HTG.advance(0.1); return { d, n: { sun: E.sun.intensity, lamp: E.sl.intensity, hemi: E.hemi.intensity } }; });
  ok('ngày đêm: chiều có nắng + đèn tắt, tối đèn đường bật', env.d.sun > 1 && env.d.lamp < 1 && env.n.sun === 0 && env.n.lamp > 50 && env.d.hemi > env.n.hemi, JSON.stringify(env));
  ok('đồng hồ HUD đổi biểu tượng theo giờ', /🌙 21:/.test(await A.textContent('#clock')));
  // mưa
  const rn = await A.evaluate(() => { const iv0 = HTG.G.spawnInterval(); HTG.setRain(1); HTG.advance(3); const iv1 = HTG.G.spawnInterval(); return { iv0, iv1, drops: HTG.W.rainFx && HTG.scene.children.some((o) => o.isLineSegments && o.visible), wet: HTG.W.wet, rough: HTG.W.env.ground.roughness, umb: !!HTG.W.tarp }; });
  ok('mưa: hạt mưa hiện, đất ướt bóng, ít khách hơn', rn.drops && rn.wet > 0.2 && rn.rough < 0.75 && rn.iv1 > rn.iv0 * 1.5, JSON.stringify(rn));
  ok('mưa: khách đi bộ cầm dù, ngồi xuống thì cất', await A.evaluate(() => { HTG.G.customers.slice().forEach((x) => HTG.G.remove(x)); HTG.G.spawnT = 999; const c = HTG.spawn('tourist'); HTG.advance(0.5); const a = !!c.umb; HTG.advance(25); return a && !c.umb && c.state !== 'walk'; }));
  ok('mưa: biểu tượng 🌧️ trên đồng hồ', await A.evaluate(() => { HTG.advance(0.3); return document.querySelector('#clock').textContent.includes('🌧️'); }));
  ok('bạt che mưa: giăng khi mưa, khách bớt sốt ruột', await A.evaluate(() => { HTG.S.up.tarp = 1; HTG.advance(0.2); const v = HTG.W.tarp.visible; const iv = HTG.G.spawnInterval(); HTG.S.up.tarp = 0; const iv2 = HTG.G.spawnInterval(); HTG.setRain(0); HTG.advance(0.2); return v && iv < iv2 && !HTG.W.tarp.visible; }));
  ok('lịch mưa tái lập theo ngày, khoảng 50% ngày có mưa', await A.evaluate(async () => { const m = await import('/games/hutieugo/js/game.js'); let n = 0; for (let i = 1; i <= 200; i++) if (m.planWeather(i)) n++; const a = JSON.stringify(m.planWeather(3)) === JSON.stringify(m.planWeather(3)); return a && n > 60 && n < 140; }));
  // điện thoại
  const M = await mk('m', { touch: true, w: 844, h: 390, query: '?q=low&touch=1' });
  await M.click('#bStart'); await M.waitForTimeout(300);
  ok('điện thoại: cần điều khiển hiện', await M.isVisible('#joy'));
  const jb = await M.locator('#joy').boundingBox(); const xm = await M.evaluate(() => HTG.player.position.x);
  await M.evaluate(([x, y]) => { const el = document.querySelector('#joy'); const ev = (t, cx) => el.dispatchEvent(new PointerEvent(t, { pointerId: 7, clientX: cx, clientY: y, bubbles: true })); el.setPointerCapture = () => {}; ev('pointerdown', x); ev('pointermove', x + 45); window.__joyUp = () => ev('pointerup', x + 45); }, [jb.x + jb.width / 2, jb.y + jb.height / 2]);
  await M.waitForFunction((x) => HTG.player.position.x - x > 0.6, xm, { timeout: 30000 }).catch(() => {});
  await M.evaluate(() => window.__joyUp());
  ok('điện thoại: kéo cần → nhân vật đi', (await M.evaluate(() => HTG.player.position.x)) - xm > 0.6);
  ok('điện thoại: không tràn ngang, nút trong màn hình', await M.evaluate(() => { const r = document.querySelector('#act').getBoundingClientRect(); return document.documentElement.scrollWidth <= innerWidth && r.right <= innerWidth && r.bottom <= innerHeight; }));
  await M.evaluate(() => { HTG.tp(0.2, -1.3); HTG.openCook(); });
  ok('điện thoại: bảng nấu vừa màn hình', await M.evaluate(() => { const r = document.querySelector('#cook').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0; }));
  if (SHOT) await M.screenshot({ path: SHOT + '/mobile.png' });
  ok('không có lỗi JS', errs.length === 0, errs.slice(0, 5).join(' | '));
  console.log(`\n${pass} đạt, ${fail} lỗi`);
  await b.close(); srv.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
