// Ma Sói · Lời Nguyền Làng Sương – bản online nhiều người (5–16 người, có bot), chạy trên khung phòng GV.mp (Firebase).
// Chủ phòng là quản trò tự động. Pha: nhận vai → đêm (bảo vệ → sói → tiên tri → phù thủy) → bình minh → hội đồng → bỏ phiếu → phán quyết (→ thợ săn).
(function () {
  const { ROLES, VILLAGES, SPECIAL, autoCfg, basicCfg, parseCfg, cfgError, rolesFor, GAME } = window.GV_MASOI; // luật: js/masoi-rules.js
  const U = GV.msUI, D3 = GV.ms3d, face = U.face; // giao diện: js/mp-masoi-ui.js

  const CSS = `
.ls{--bg:#0b141b;--pn:#111e27;--pn2:#162630;--ln:#ffffff14;--tx:#e6e8e4;--mu:#98a8ae;--gd:#dfbc7a;--gd2:#9e7944;--te:#88c8b7;--rd:#ec9290;--sf:Georgia,'Times New Roman',serif;
  background:radial-gradient(120% 80% at 50% 0,#14252e,var(--bg));color:var(--tx);border-radius:18px;padding:14px;text-align:left;border:1px solid var(--ln)}
.ls .lsh{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}.ls .lsk{font:700 .68rem/1.4 system-ui;letter-spacing:.18em;color:var(--gd);text-transform:uppercase}
.ls h3{font:400 1.55rem/1.15 var(--sf);margin:2px 0 2px;color:#f1ece2}.ls .lsq{font:italic 1rem var(--sf);color:var(--mu);margin:0}
.ls .lsc{display:flex;gap:14px;text-align:center}.ls .lsc b{display:block;font:400 1.5rem var(--sf);color:var(--te)}.ls .lsc .d b{color:var(--rd)}.ls .lsc small{font-size:.7rem;color:var(--mu)}
.ls .lsst{display:grid;grid-template-columns:repeat(5,1fr);margin:12px 0;border:1px solid var(--ln);border-radius:12px;overflow:hidden;background:#0d1820}
.ls .lsst span{padding:7px 4px;font-size:.72rem;color:var(--mu);text-align:center;border-right:1px solid var(--ln)}.ls .lsst span:last-child{border:0}.ls .lsst span.on{color:var(--gd);background:#dfbc7a1a;font-weight:700}
.ls .lstb{display:flex;gap:4px;border-bottom:1px solid var(--ln);margin-bottom:10px;overflow-x:auto}.ls .lstb button{background:none;border:0;color:var(--mu);padding:8px 10px;font:600 .85rem system-ui;border-bottom:2px solid transparent;cursor:pointer;white-space:nowrap}.ls .lstb button.on{color:var(--gd);border-color:var(--gd)}
.ls .lsscene{background:linear-gradient(#162630cc,#0f1b22ee);border:1px solid var(--ln);border-radius:16px;padding:14px;text-align:center;position:relative;overflow:hidden}
.ls .lsscene.night{background:linear-gradient(#0b1424,#0a1018);}.ls .lsscene .em{font-size:2rem;animation:lsfl 2.4s ease-in-out infinite}@keyframes lsfl{50%{transform:translateY(-3px) scale(1.06)}}
.ls .lsscene .lsn{font:italic 1.08rem/1.45 var(--sf);color:#efe8da;margin:6px 0}.ls .lsm{font-size:.78rem;color:var(--mu)}.ls .lstime{color:var(--gd);font-weight:700}
.ls .lsact{margin:10px 0;padding:10px;border:1px solid #dfbc7a55;border-radius:14px;background:#dfbc7a12;text-align:center}.ls .lsact b{font:400 1.08rem var(--sf);color:var(--gd)}
.ls .lsbtn{background:var(--gd);color:#1b1408;border:0;border-radius:10px;padding:9px 14px;font:700 .9rem system-ui;cursor:pointer;margin:4px}.ls .lsbtn.alt{background:transparent;color:var(--tx);border:1px solid var(--ln)}.ls .lsbtn:disabled{opacity:.4}
.ls .lsgr{display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr));min-width:0;gap:8px;margin-top:10px}
.ls .lsp{min-width:0;position:relative;background:#132129;border:1px solid var(--ln);border-radius:14px;padding:6px 6px 8px;text-align:center;cursor:default;transition:transform .15s,border-color .15s}
.ls .lsp.can{cursor:pointer;border-color:#dfbc7a66}.ls .lsp.can:hover{transform:translateY(-2px);border-color:var(--gd)}.ls .lsp.sel{border-color:var(--gd);box-shadow:0 0 0 2px #dfbc7a55}
.ls .lsp.isdead{opacity:.55}.ls .lsp.ally{border-color:#ec929088}.ls .lsp svg{width:62px;height:62px;display:block;margin:2px auto}.ls .lsface.dead{filter:grayscale(1) brightness(.6)}
.ls .lsp b{display:block;font-size:.86rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ls .lsp small{display:block;font-size:.66rem;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ls .lstag{position:absolute;top:4px;right:6px;font:800 .58rem system-ui;letter-spacing:.08em;color:var(--gd)}.ls .lsvc{position:absolute;top:4px;left:5px;background:var(--rd);color:#250c0c;border-radius:99px;font:800 .68rem system-ui;padding:1px 6px}
.ls .lsnote{position:absolute;bottom:36px;right:6px;font-size:.9rem}.ls .lsdie{font-size:.66rem;color:var(--rd)}
.ls .lsrole{display:flex;gap:12px;align-items:center;background:#132129;border:1px solid #dfbc7a44;border-radius:16px;padding:12px}.ls .lsrole .ri{font-size:2.6rem}.ls .lsrole h4{margin:0;font:400 1.3rem var(--sf);color:var(--gd)}.ls .lsrole p{margin:4px 0 0;font-size:.86rem;color:#cfd6d4}
.ls .lslog{font-size:.84rem;line-height:1.55;color:#cfd6d4;max-height:320px;overflow:auto}.ls .lslog div{border-bottom:1px solid var(--ln);padding:4px 0}
.ls .lswc{margin-top:8px;text-align:left}.ls .lswc .cl{max-height:110px;overflow:auto;font-size:.82rem;background:#0d1820;border-radius:10px;padding:6px}.ls .lswc input{width:100%;margin-top:4px;font-size:16px}
.ls .lsrl div{display:flex;gap:10px;padding:8px 0;border-bottom:1px solid var(--ln)}.ls .lsrl span{font-size:1.5rem}.ls .lsrl p{margin:2px 0 0;font-size:.82rem;color:#cfd6d4}
.ls .lsend{text-align:center;padding:12px;border-radius:14px;margin:8px 0;font:400 1.3rem var(--sf)}.ls .lsend.v{background:#88c8b722;color:var(--te)}.ls .lsend.w{background:#ec929022;color:var(--rd)}
/* ---- giao diện theo bản VIP: thanh tên + thanh biểu tượng bên trái + cảnh trăng/làng ---- */
.ls{padding:0;overflow:hidden;background:radial-gradient(120% 70% at 70% 0,#16303a,var(--bg) 70%)}
.ls .lstop{display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-bottom:1px solid var(--ln);background:#0a1319cc}
.ls .lsbrand{display:flex;gap:10px;align-items:center}.ls .lsbrand b{display:block;font:400 1.15rem var(--sf);letter-spacing:.14em;color:#f1ece2}.ls .lsbrand small{display:block;font:600 .6rem system-ui;letter-spacing:.2em;color:var(--mu)}
.ls .lssync{font:.74rem system-ui;color:var(--mu)}.ls .lssync .dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--te);margin-right:5px}
.ls .lsapp{display:grid;grid-template-columns:84px minmax(0,1fr)}.ls .lsmain{padding:14px 16px;min-width:0}
.ls .lstb{flex-direction:column;gap:6px;border:0;border-right:1px solid var(--ln);margin:0;padding:12px 8px;background:#0a1319aa;overflow:visible}
.ls .lstb button{display:flex;flex-direction:column;align-items:center;gap:4px;border:0;border-radius:12px;padding:10px 2px;font:500 .68rem system-ui;color:var(--mu);border-bottom:0}
.ls .lstb button i{display:grid;place-items:center;font-style:normal}.ls .lstb button.on{background:#dfbc7a1a;color:var(--gd)}.ls .lstb button:hover{color:var(--gd)}
.ls .lsk{letter-spacing:.2em}.ls h3{font-size:2rem}
.ls .lsscene{min-height:210px;background:radial-gradient(circle at 82% 26%,#e8e4bf 0 26px,#cfcaa0 27px 28px,transparent 29px),linear-gradient(#18323d,#0e1c24 70%);display:flex;flex-direction:column;justify-content:center;align-items:flex-start;text-align:left;padding:22px 24px;border-radius:18px}
.ls .lsscene:after{content:"";position:absolute;left:0;right:0;bottom:0;height:70px;background:linear-gradient(#0b141b00,#0b141b),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 70' preserveAspectRatio='none'%3E%3Cpath fill='%23101c24' d='M0 70V48l30-14 30 14v-8l25-16 25 16v10l30-20 30 20v8l25-12 25 12v12l30-22 30 22v-6l30-14 30 14v28z'/%3E%3C/svg%3E") center bottom/100% 100% no-repeat;pointer-events:none}
.ls .lsscene.night{background:radial-gradient(circle at 82% 26%,#d9dcc8 0 24px,#aeb3a6 25px 26px,transparent 27px),linear-gradient(#0a1424,#070d14)}
.ls .lsscene .em{font-size:2.2rem}.ls .lsscene .lsn{font:italic 1.35rem/1.4 var(--sf);max-width:30em}.ls .lsscene>*{position:relative;z-index:1}
.ls .lsbtn{border-radius:8px;padding:11px 20px;font-size:.95rem}
@media(max-width:700px){.ls .lsapp{grid-template-columns:1fr}.ls .lstb{flex-direction:row;border:0;border-bottom:1px solid var(--ln);padding:6px;overflow-x:auto;gap:2px}.ls .lstb button{flex:1 0 auto;flex-direction:row;gap:6px;padding:8px 10px;font-size:.76rem}.ls .lstb button i svg{width:18px;height:18px}.ls .lsmain{padding:10px}.ls h3{font-size:1.4rem}.ls .lsscene{min-height:170px;padding:16px}.ls .lsscene .lsn{font-size:1.1rem}.ls .lstop{padding:10px 12px}.ls .lssync{display:none}}
@media(max-width:600px){.ls{border-radius:14px}.ls h3{font-size:1.25rem}.ls .lsst span{font-size:.62rem;padding:6px 2px}.ls .lsgr{grid-template-columns:repeat(4,1fr);gap:6px}.ls .lsp svg{width:48px;height:48px}.ls .lsp b{font-size:.76rem}.ls .lsscene .lsn{font-size:.98rem}}
@media(max-width:380px){.ls .lsgr{grid-template-columns:repeat(3,1fr)}}`;



  /* ---------- trang đầu + phòng chờ: dùng khung chung GV.mpShell ---------- */
  const RLIST = ['wolf', 'villager', 'seer', 'guard', 'witch', 'hunter'];
  const cfgOf = L => { const n = Math.max(L.seats.length, 5), raw = L.hostOpts.cfg || 'basic', auto = raw === 'auto' || raw === 'basic';
    const c = raw === 'basic' ? basicCfg(n) : auto ? autoCfg(n) : (parseCfg(raw, n) || (() => { try { return JSON.parse(raw); } catch (e) { return autoCfg(n); } })());
    return { n, raw, auto, c, vill: Math.max(0, n - SPECIAL.reduce((t, k) => t + (+c[k] || 0), 0)) }; };
  const OPTS = [{ k: 'reveal', label: 'Lộ vai người chết:', values: ['Có', 'Không'], def: 'Có' }, { k: 'norep', label: 'Bảo vệ không chọn 1 người 2 đêm liền:', values: ['Có', 'Không'], def: 'Có' }, { k: 'selfsave', label: 'Phù thủy được tự cứu mình:', values: ['Có', 'Không'], def: 'Có' }];
  const SH = GV.mpShell.make({
    opts: OPTS,
    min: 5, max: 16, skip: true, logEvents: true, scene: '<div class="msbg"></div>',
    seat: U.seat, face: U.face, card: U.card, empty: U.empty, roomTpl: U.roomTpl, chatItem: U.chatItem, after: U.after, onClick: U.click, onStart: U.started,
    colors: { s0: '#030914', s1: '#071225', s2: '#0a1830', sa: '#efc05c', sa2: '#a8762c', sa3: '#f6d78f', sb: '#8fb6ff', sb2: '#0d1d38', sb3: '#29436d' },
    waitTitle: 'Làng Sương đang chờ…', kicker: 'Một ngôi làng · Hai phe · Vô vàn bí mật', h1: 'Đêm xuống.<br>Ai còn là người?', em: 'Lời Nguyền Làng Sương',
    lead: 'Giữa những gương mặt quen là một lời nói dối. Tụ họp bạn bè, nhận vai bí mật, trò chuyện bằng giọng nói qua từng đêm sương – và tìm ra Ma Sói trước khi quá muộn.',
    feats: ['👥 5–16 người online', '🎭 6 vai bí mật', '🎙 Voice chat trong phòng', '🤖 Thiếu người có bot'], formTitle: 'Thắp đèn, mở phòng', roomPh: 'Ví dụ: Làng Sương tối thứ 7', cta: '▶ Bước vào màn đêm',
    steps: [['🏕️', 'Tụ họp', 'Chủ phòng tạo phòng, gửi mã hoặc link mời. Mọi người bấm sẵn sàng.'], ['📜', 'Nhận vai', 'Máy chủ chia vai ngẫu nhiên, bí mật – chỉ bạn biết mình là ai.'], ['🌙', 'Màn đêm', 'Sói chọn con mồi, Tiên tri soi, Bảo vệ che chở, Phù thủy dùng thuốc.'], ['⚖️', 'Hội đồng', 'Ban ngày tranh luận, bỏ phiếu treo cổ kẻ đáng ngờ nhất.']],
    cfgTitle: 'Danh sách vai <span style="font-weight:400;color:#98a8ae">(ẩn với người chơi)</span>', cfgNote: 'Vai sẽ được chia ngẫu nhiên và bí mật khi bắt đầu. Người chơi không xem được vai của nhau.',
    voiceNote: 'Ban đêm mic tự tắt; người đã chết chỉ được nghe.', guideTab: 'Vai trò', guide: RLIST.map(k => [U.role(k), ROLES[k].n, ROLES[k].d]),
    voiceLock: L => { const pub = L.pub || {}; return L.status === 'playing' && !pub.over && (pub.phase === 'night' || (pub.alive && pub.alive[L.me] === false)); },
    ctl: pb => { const ph = { role: 'Nhận vai', night: 'Đêm ' + pb.day + (pb.step ? ' · ' + ({ guard: 'Bảo vệ', wolves: 'Ma Sói', seer: 'Tiên tri', witch: 'Phù thủy' })[pb.step] : ''), dawn: 'Bình minh', day: 'Hội đồng', vote: 'Bỏ phiếu', verdict: 'Phán quyết', hunter: 'Thợ săn' }[pb.phase] || ''; return `Pha hiện tại: <b>${ph}</b> · còn sống ${Object.values(pb.alive || {}).filter(Boolean).length}/${(pb.order || []).length}`; },
    cfg: {
      err: L => cfgError(L.hostOpts.cfg || 'basic', Math.max(L.seats.length, 5)),
      mode: L => ({ basic: 'Ma Sói cơ bản', auto: 'Đủ vai' })[L.hostOpts.cfg || 'basic'] || 'Tuỳ chỉnh vai',
      render(el, L, $) {
        const { raw, auto, c, vill } = cfgOf(L), edit = L.isHost && !auto, mx = { wolf: 6, seer: 1, guard: 1, witch: 1, hunter: 1 };
        $('.lsr-mode').innerHTML = `<button data-m="basic" class="${raw === 'basic' ? 'on' : ''}" ${L.isHost ? '' : 'disabled'}>Cơ bản (4 vai)</button><button data-m="auto" class="${raw === 'auto' ? 'on' : ''}" ${L.isHost ? '' : 'disabled'}>Đủ vai</button><button data-m="custom" class="${auto ? '' : 'on'}" ${L.isHost ? '' : 'disabled'}>Tuỳ chỉnh</button>`;
        $('.lsr-roles').innerHTML = RLIST.map(k => { const v = k === 'villager' ? vill : +c[k] || 0; return `<div class="lsr-rc">${U.role(k)}<small>${ROLES[k].n}</small><div class="n">${edit && k !== 'villager' ? `<button data-r="${k}" data-d="-1" ${v <= (k === 'wolf' ? 1 : 0) ? 'disabled' : ''}>−</button>` : ''}<span>${v}</span>${edit && k !== 'villager' ? `<button data-r="${k}" data-d="1" ${v >= mx[k] ? 'disabled' : ''}>+</button>` : ''}</div></div>`; }).join('');
        const on = RLIST.map(k => [k, k === 'villager' ? vill : +c[k] || 0]).filter(x => x[1] > 0), box = $('.mroles');
        box.className = 'mroles' + (on.length > 4 ? ' m' : ''); box.innerHTML = on.map(([k, v]) => `<div>${U.role(k)}<span>${({ villager: 'Dân Làng', seer: 'Tiên Tri', guard: 'Bảo Vệ', witch: 'Phù Thủy', hunter: 'Thợ Săn' })[k] || ROLES[k].n}</span><b>${v}</b></div>`).join('');
      },
      click(t, L) {
        if (t.dataset.m && L.isHost) { L.setOpt('cfg', t.dataset.m !== 'custom' ? t.dataset.m : JSON.stringify(autoCfg(Math.max(L.seats.length, 5)))); return true; }
        if (t.dataset.r && L.isHost) { let c = {}; try { c = JSON.parse(L.hostOpts.cfg); } catch (er) { c = autoCfg(Math.max(L.seats.length, 5)); } c[t.dataset.r] = Math.max(0, (+c[t.dataset.r] || 0) + +t.dataset.d); L.setOpt('cfg', JSON.stringify(c)); return true; }
        return false;
      }
    }
  });

  // ---- thống kê & thành tích (lưu trên máy, theo bản VIP): ghi 1 lần/ván khi ván kết thúc ----
  const ACH = [['first', '🌙', 'Người qua sương', 'Hoàn thành ván đầu tiên.'], ['victory', '🔥', 'Ánh lửa đầu tiên', 'Thắng một ván bất kỳ.'], ['both', '🐺', 'Hai mặt trăng', 'Thắng với cả phe Dân và phe Sói.'],
    ['survivor', '🕯️', 'Ngọn nến cuối', 'Thắng và còn sống trong 3 ván.'], ['streak', '⭐', 'Lời nguyền tan vỡ', 'Thắng 3 ván liên tiếp.'], ['roles', '🃏', 'Sáu số phận', 'Hoàn thành ván với đủ 6 vai.'], ['crowd', '👥', 'Làng đông vui', 'Chơi một ván có từ 8 người trở lên.']];
  const freshSt = () => ({ played: 0, won: 0, wolfWins: 0, villageWins: 0, survivedWins: 0, streak: 0, bestStreak: 0, roleGames: {}, roleWins: {}, unlocked: [], big: 0, hist: [] });
  function recordGame(c, p, me) {
    if (!p.over || !me.role) return; const key = 'ls_rec_' + c.code + '_' + c.round; if (GV.store.get(key, 0)) return; GV.store.set(key, 1);
    const st = Object.assign(freshSt(), GV.store.get('ls_stats', {})), wolf = ROLES[me.role].team === 'wolf', won = (p.over.winner === 'wolf') === wolf;
    st.played++; st.roleGames[me.role] = (st.roleGames[me.role] || 0) + 1;
    if (won) { st.won++; st.roleWins[me.role] = (st.roleWins[me.role] || 0) + 1; wolf ? st.wolfWins++ : st.villageWins++; if (me.alive) st.survivedWins++; st.streak++; } else st.streak = 0;
    st.bestStreak = Math.max(st.bestStreak, st.streak); if (p.order.length >= 8) st.big++;
    const cond = { first: st.played >= 1, victory: st.won >= 1, both: st.wolfWins > 0 && st.villageWins > 0, survivor: st.survivedWins >= 3, streak: st.bestStreak >= 3, roles: Object.keys(st.roleGames).length >= 6, crowd: st.big >= 1 };
    ACH.forEach(a => { if (cond[a[0]] && !st.unlocked.includes(a[0])) { st.unlocked.push(a[0]); if (GV.toast) GV.toast('Mở thành tích: ' + a[2]); } });
    st.hist = [{ at: Date.now(), role: me.role, won, n: p.order.length, day: p.day, village: p.village }].concat(st.hist || []).slice(0, 8);
    GV.store.set('ls_stats', st);
  }
  const NOTE = ['', '🐺', '✅', '❓']; // ghi chú cá nhân trên thẻ (lưu trên máy)

  GV.mp.define({
    id: 'masoi', name: 'Ma Sói · Lời Nguyền Làng Sương', icon: '🌫️', min: 5, max: 16, opts: OPTS, css: CSS + SH.css + U.CSS + D3.CSS, entryTpl: SH.entryTpl, lobbyItem: SH.lobbyItem, roomTpl: SH.roomTpl, roomRender(el, L) { SH.roomRender(el, L); if (L.status === 'lobby') { if (D3.key) D3.dispose(); } else D3.speak(); }, roomCleanup() { D3.dispose(); SH.roomCleanup(); }, chatItem: SH.chatItem,
    desc: 'Ma Sói online nhiều người theo phong cách truyện: nhận vai, đêm sương, bình minh, hội đồng làng, bỏ phiếu. 6 vai, 5–16 người, thiếu người có bot.',
    init: GAME.init, reduce: GAME.reduce, tick: GAME.tick, bot: GAME.bot, pub: GAME.pub, priv: GAME.priv, summary: GAME.summary, server: true, // server: chơi được qua máy chủ riêng (js/mp-server.js)
    render(box, c) {
      const p = c.pub, me = c.priv || {}, ui = c.ui, al = p.order.filter(i => (p.alive || {})[i]), dead = p.dead || [], V = VILLAGES[p.village || 0];
      const nm = i => c.esc((p.names || {})[i] || c.names[i] || '?'), R = me.role ? ROLES[me.role] : null;
      ui.tab = ui.tab || 'board'; if (ui.lastAct !== me.act) { ui.sel = null; ui.lastAct = me.act; }
      recordGame(c, p, me); U.seat(p.order);
      const notes = GV.store.get('ls_notes_' + c.code + '_' + c.round, {});
      const dl = p.deadline ? ` · <span class="lstime" data-dl="${p.deadline}"></span>` : '';
      const stepIdx = { role: 0, night: 1, dawn: 2, hunter: 2, day: 3, vote: 4, verdict: 4, end: 4 }[p.phase];
      const stepper = ['Nhận vai', 'Đêm ' + p.day, 'Bình minh', 'Hội đồng', 'Bỏ phiếu'].map((t, i) => `<span class="${i === stepIdx && !p.over ? 'on' : ''}">${t}</span>`).join('');
      const deadHow = { bite: 'bị Sói cắn', poison: 'trúng độc', hang: 'bị treo cổ', shot: 'bị bắn' };
      // lời dẫn từng pha
      let em = '🔥', nar = '', meta = '', night = false;
      const STEP_TXT = { guard: 'Người Bảo vệ thức giấc, lặng lẽ chọn người để che chở…', wolves: 'Tiếng hú vọng từ rừng. Bầy Sói đang chọn con mồi…', seer: 'Tiên tri nhìn vào quả cầu, tìm kiếm sự thật…', witch: 'Phù thủy mở hòm thuốc dưới ánh trăng…' };
      if (p.over) { em = p.over.winner === 'village' ? '🔥' : '🌑'; nar = p.over.winner === 'village' ? 'Bình minh trở lại. Lời nguyền đã tan.' : 'Sương đặc quánh. Không còn ai thắp đèn nữa.'; }
      else if (p.phase === 'role') { em = '📜'; nar = V[2]; meta = `Đã xem vai: ${p.seen}/${p.order.length}${dl}`; }
      else if (p.phase === 'night') { em = '🌙'; night = true; nar = STEP_TXT[p.step] || 'Cả làng chìm trong giấc ngủ…'; meta = `Đêm ${p.day}${dl}`; }
      else if (p.phase === 'dawn' || p.phase === 'hunter') { em = '🌅'; const nw = p.news || []; nar = nw.length ? nw.map(d => `${nm(d.id)} đã ${deadHow[d.how] || 'chết'}. ${d.role ? 'Họ là ' + ROLES[d.role].n + '.' : 'Vai của họ được giữ kín.'}`).join(' ') : 'Sương tan. Đêm qua không ai mất mạng.'; meta = p.phase === 'hunter' ? `🏹 ${nm(p.hunter)} là Thợ săn – đang giương cung…${dl}` : `Ngày ${p.day}${dl}`; }
      else if (p.phase === 'day') { em = '🏛️'; nar = 'Dân làng tụ về quảng trường. Ai đang nói dối?'; meta = `Thảo luận ở Chat · sẵn sàng ${p.ready}/${al.length}${dl}`; }
      else if (p.phase === 'vote') { em = '🗳️'; nar = 'Mỗi người một lá phiếu. Chọn người đáng nghi nhất.'; meta = `Đã bỏ phiếu ${p.voted}/${al.length}${dl}`; }
      else if (p.phase === 'verdict') { em = '⚖️'; const v = p.verdict || {}; nar = v.id ? `Với ${v.n} phiếu, ${nm(v.id)} bị đưa lên giàn treo. Họ là ${ROLES[v.role].n}.` : v.tie ? 'Phiếu chia đôi. Làng chưa thể quyết định.' : 'Không ai bị buộc tội hôm nay.'; meta = dl.replace(' · ', ''); }
      // hành động của tôi
      let act = '', can = () => false;
      const sel = id => `${ui.sel === id ? 'sel' : ''}`;
      switch (me.act) {
        case 'seen': act = `${U.role(me.role)}<b>Bạn là ${R.n}</b><p style="margin:6px 0;font-size:.86rem">${R.d}</p>${me.allies && me.allies.length ? `<p class="lsdie">Đồng bọn: ${me.allies.map(nm).join(', ')}</p>` : ''}<button class="lsbtn" data-a="seen">Tôi đã nhớ vai</button>`; break;
        case 'guard': act = `<b>Che chở ai đêm nay?</b><div class="lsm">Chạm vào một thẻ (có thể chọn bản thân)${me.lastGuard ? ' · không chọn <b>' + nm(me.lastGuard) + '</b> hai đêm liền' : ''}</div><button class="lsbtn alt" data-a="guard-none">Không bảo vệ ai</button>`; can = i => i !== me.lastGuard; break;
        case 'bite': act = `<b>Cắn ai đêm nay?</b>${Object.keys(me.picks || {}).length ? `<div class="lsm">Bầy đã chọn: ${Object.entries(me.picks).map(([k, v]) => nm(k) + ' → ' + nm(v)).join(', ')}</div>` : '<div class="lsm">Chạm vào thẻ con mồi</div>'}`; can = i => i !== c.me && !(me.allies || []).includes(i); break;
        case 'peek': act = '<b>Soi ai đêm nay?</b><div class="lsm">Chạm vào một thẻ</div>'; can = i => i !== c.me; break;
        case 'witch': act = `<b>Hòm thuốc của Phù thủy</b><div style="margin:4px 0">${me.victim ? `Đêm nay <b>${nm(me.victim)}</b> bị Sói cắn.` : 'Bạn không thấy nạn nhân nào (hoặc đã hết thuốc cứu).'}</div>${me.victim ? '<button class="lsbtn" data-a="heal">💧 Dùng thuốc cứu</button>' : ''}<button class="lsbtn alt" data-a="witch-skip">Không dùng thuốc</button>${me.potions && me.potions.poison ? '<div class="lsm">…hoặc chạm vào một thẻ để dùng ☠️ thuốc độc</div>' : ''}`; can = i => me.potions && me.potions.poison && i !== c.me; break;
        case 'ready': act = '<b>Hội đồng làng</b><div class="lsm">Trao đổi ở khung Chat bên dưới, rồi báo sẵn sàng.</div><button class="lsbtn" data-a="ready">Sẵn sàng bỏ phiếu</button>'; break;
        case 'vote': act = '<b>Bỏ phiếu treo cổ</b><div class="lsm">Chạm vào thẻ người bạn nghi ngờ</div><button class="lsbtn alt" data-a="vote-skip">Bỏ phiếu trắng</button>'; can = i => i !== c.me; break;
        case 'shoot': act = '<b>🏹 Bạn là Thợ săn – bắn một người trước khi gục ngã</b><div class="lsm">Chạm vào một thẻ</div><button class="lsbtn alt" data-a="shoot-none">Không bắn</button>'; can = i => i !== c.me; break;
      }
      if (!act && !p.over && me.alive !== false && night) act = '<div class="lsm">😴 Nhắm mắt lại… chờ trời sáng.</div>';
      if (!act && me.alive === false && !p.over) act = '<div class="lsm">👻 Bạn đã chết. Hãy dõi theo, đừng tiết lộ gì trong Chat nhé.</div>';
      // đếm phiếu
      const vc = {}; Object.values(p.votes || {}).forEach(t => { if (t) vc[t] = (vc[t] || 0) + 1; });
      const seerMap = Object.fromEntries((me.seer || []).map(x => [x.target, x.wolf]));
      const tags = {}, cans = [];
      const cards = p.order.map(i => {
        const dd = dead.find(d => d.id === i), isMe = i === c.me, isAlly = (me.allies || []).includes(i), ck = !dd && can(i);
        const tag = isMe ? 'BẠN' : isAlly ? 'SÓI' : seerMap[i] === true ? '🐺 SÓI' : seerMap[i] === false ? '✓ NGƯỜI' : ''; tags[i] = dd && dd.role ? ROLES[dd.role].i : tag === 'BẠN' ? '' : tag || (notes[i] ? NOTE[notes[i]] : ''); if (ck) cans.push(i);
        const roleTxt = dd ? `<span class="lsdie">${dd.role ? ROLES[dd.role].i + ' ' + ROLES[dd.role].n : '❔ Giấu vai'} · ${deadHow[dd.how] || ''}</span>` : p.over ? `${ROLES[p.over.roles[i]].i} ${ROLES[p.over.roles[i]].n}` : c.esc((p.jobs || {})[i] || '');
        return `<div class="lsp${dd ? ' isdead' : ''}${ck ? ' can' : ''}${isAlly ? ' ally' : ''} ${sel(i)}" data-pid="${i}">${vc[i] ? `<span class="lsvc">${vc[i]}</span>` : ''}${tag ? `<span class="lstag">${tag}</span>` : ''}${face(i, dd ? 'dead' : '')}${notes[i] ? `<span class="lsnote">${NOTE[notes[i]]}</span>` : ''}<b>${nm(i)}</b><small>${roleTxt}</small></div>`;
      }).join('');
      const TI = { board: 'moon', me: 'user', book: 'layout', stats: 'trend', rules: 'info' }, tabs = [['board', 'Bàn chơi'], ['me', 'Vai của tôi'], ['book', 'Sổ tay'], ['stats', 'Thành tích'], ['rules', 'Luật']].map(([k, t]) => `<button data-tab="${k}" class="${ui.tab === k ? 'on' : ''}"><i>${GV.ic ? GV.ic(TI[k], 22) : ''}</i><span>${t}</span></button>`).join('');
      let body = '';
      const on3 = D3.enabled();
      if (ui.tab === 'board') {
        body = `${on3 ? `<div class="ls3box"><div class="ls3slot"><div class="ls3nar"><p>${c.esc(nar)}</p><div class="lsm">${meta}</div></div></div>${act ? `<div class="lsact">${act}</div>` : ''}</div>` : ''}<div class="lsscene${night ? ' night' : ''}" ${on3 ? 'hidden' : ''}><div class="em">${em}</div><div class="lsn">“${c.esc(nar)}”</div><div class="lsm">${meta}</div></div>
${p.over ? `<div class="lsend ${p.over.winner === 'village' ? 'v' : 'w'}">${p.over.winner === 'village' ? '🔥 Dân làng chiến thắng' : '🐺 Ma Sói chiến thắng'}</div>` : ''}
${act && !on3 ? `<div class="lsact">${act}</div>` : ''}
${me.role === 'wolf' && p.phase === 'night' && me.alive ? `<div class="lswc"><div class="lsm">🐺 Thì thầm cùng bầy (chỉ Sói thấy)</div><div class="cl">${(me.wchat || []).map(m => `<div><b>${nm(m.id)}:</b> ${c.esc(m.tx)}</div>`).join('') || '<span class="lsm">Chưa có lời nào.</span>'}</div><input class="lswi" maxlength="120" placeholder="Nhắn cho bầy… (Enter để gửi)"></div>` : ''}
<div class="lsgr">${cards}</div><div class="lsm" style="margin-top:6px">Giữ lâu/nhấn đúp vào thẻ để ghi chú riêng: 🐺 nghi Sói · ✅ tin tưởng · ❓ chưa rõ (chỉ bạn thấy).${on3 || D3.fail ? '' : '<br><button class="on3d" data-on3d>Bật làng 3D</button>'}</div>`;
      } else if (ui.tab === 'me') {
        body = R ? `<div class="lsrole">${U.role(me.role)}<div><h4>${R.n}${me.alive === false ? ' · đã chết' : ''}</h4><p>${R.d}</p><p class="lsm">Phe: ${R.team === 'wolf' ? 'Ma Sói' : 'Dân làng'}</p></div></div>
${me.allies && me.allies.length ? `<p>🐺 Đồng bọn: <b>${me.allies.map(nm).join(', ')}</b></p>` : ''}
${me.seer ? `<p>🔮 Kết quả soi: ${me.seer.length ? me.seer.map(x => `${nm(x.target)} (đêm ${x.day}) = ${x.wolf ? '<b style="color:var(--rd)">SÓI</b>' : '<b style="color:var(--te)">không phải Sói</b>'}`).join(' · ') : 'chưa soi ai.'}</p>` : ''}
${me.potions ? `<p>🧪 Thuốc còn lại: cứu ${me.potions.heal ? '✔' : '✘'} · độc ${me.potions.poison ? '✔' : '✘'}</p>` : ''}` : '<p class="lsm">Chưa có vai.</p>';
      } else if (ui.tab === 'stats') {
        const st = Object.assign(freshSt(), GV.store.get('ls_stats', {})), pc = st.played ? Math.round(st.won / st.played * 100) : 0;
        body = `<div class="lsrole"><div class="ri">📊</div><div><h4>Thống kê của bạn</h4><p>Đã chơi <b>${st.played}</b> ván · thắng <b>${st.won}</b> (${pc}%) · chuỗi thắng tốt nhất <b>${st.bestStreak}</b></p><p class="lsm">Phe Dân thắng ${st.villageWins} · phe Sói thắng ${st.wolfWins} · còn sống khi thắng ${st.survivedWins}. Dữ liệu chỉ lưu trên máy này.</p></div></div>
<div class="lsm" style="margin:8px 0 4px">Theo vai</div><div>${Object.keys(ROLES).map(r => `<span class="lsm" style="display:inline-block;margin:2px 10px 2px 0">${ROLES[r].i} ${ROLES[r].n}: ${st.roleWins[r] || 0}/${st.roleGames[r] || 0}</span>`).join('')}</div>
<div class="lsm" style="margin:10px 0 4px">Thành tích (${st.unlocked.length}/${ACH.length})</div><div>${ACH.map(a => `<div class="lsm" style="padding:6px 0;opacity:${st.unlocked.includes(a[0]) ? 1 : .45}">${a[1]} <b>${c.esc(a[2])}</b> – ${c.esc(a[3])}</div>`).join('')}</div>
<div class="lsm" style="margin:10px 0 4px">Ván gần đây</div><div>${(st.hist || []).map(h => `<div class="lsm" style="padding:3px 0">${h.won ? '🏆' : '💀'} ${ROLES[h.role] ? ROLES[h.role].i + ' ' + ROLES[h.role].n : h.role} · ${h.n} người · ${h.day} ngày · ${new Date(h.at).toLocaleDateString('vi-VN')}</div>`).join('') || '<span class="lsm">Chưa có ván nào.</span>'}</div>`;
      } else if (ui.tab === 'book') {
        body = `<div class="lslog">${(p.log || []).slice().reverse().map(l => `<div>${c.esc(l)}</div>`).join('')}</div>`;
      } else {
        body = `<div class="lsrl">${RLIST.map(k => [k, ROLES[k]]).map(([k, r]) => `<div>${U.role(k)}<div><b>${r.n}</b> <span class="lsm">(${r.team === 'wolf' ? 'phe Sói' : 'phe Dân'})</span><p>${r.d}</p></div></div>`).join('')}</div>
<p class="lsm">Dân làng thắng khi loại hết Sói. Sói thắng khi số Sói còn sống bằng hoặc nhiều hơn số người còn lại. Người chết lộ vai. Phiếu hoà thì không ai bị treo.</p>`;
      }
      box.innerHTML = `<div class="ls${ui.fs && on3 && ui.tab === 'board' ? ' fs3' : ''}"><div class="lstop"><div class="lsbrand"><svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="#dfbc7a" stroke-width="1.5" stroke-linecap="round"><circle cx="16" cy="16" r="13"/><path d="M9 12l3 3M23 12l-3 3M11 21c3 2 7 2 10 0M12 8l-2-4M20 8l2-4"/></svg><div><b>MA SÓI</b><small>LỜI NGUYỀN LÀNG SƯƠNG</small></div></div><div class="lssync"><span class="dot"></span> Đồng bộ phòng · ván ${c.round}</div></div>
<div class="lsapp"><div class="lstb">${tabs}</div><div class="lsmain"><div class="lsh"><div><div class="lsk">Một ngôi làng. Hai phe. Vô vàn bí mật.</div><h3>${c.esc(V[0])}</h3><p class="lsq">${c.esc(V[1])}</p></div>
<div class="lsc"><div><b>${al.length}</b><small>Còn sống</small></div><div class="d"><b>${String(dead.length).padStart(2, '0')}</b><small>Đã chết</small></div></div></div>
<div class="lsst">${stepper}</div>${body}</div></div></div>`;
      const wi = box.querySelector('.lswi');
      if (wi) { if (ui.wtext) wi.value = ui.wtext; wi.oninput = () => { ui.wtext = wi.value; }; wi.onkeydown = e => { if (e.key === 'Enter' && wi.value.trim()) { c.send({ t: 'wchat', text: wi.value.trim() }); ui.wtext = ''; wi.value = ''; } }; if (ui.wfocus) { wi.focus(); } wi.onfocus = () => { ui.wfocus = 1; }; wi.onblur = () => { ui.wfocus = 0; }; }
      const setNote = id => { const n = GV.store.get('ls_notes_' + c.code + '_' + c.round, {}); n[id] = ((n[id] || 0) + 1) % NOTE.length; GV.store.set('ls_notes_' + c.code + '_' + c.round, n); this_render(); };
      const this_render = () => { const def = GV.mp.defs.masoi; def.render(box, c); };
      D3.sync(on3 ? box.querySelector('.ls3slot') : null, c, p, me, { can: cans, tags, redraw: this_render, onPick: id => { const k = box.querySelector(`.lsp[data-pid="${id}"]`); if (k) k.click(); } });
      const dn = (p.news || []).length; D3.voice.say([c.code, c.round, p.day, p.phase, p.step, p.over ? 1 : 0].join(), p.over ? p.over.winner : p.phase === 'night' ? (p.step === 'wolves' ? 'wolves' : 'night') : p.phase === 'dawn' && dn ? 'death' : p.phase, (p.phase === 'night' && p.step === 'guard' ? `Đêm thứ ${p.day}. ` : '') + nar);
      let pressT = null, longFired = false;
      box.onpointerdown = e => { const pc = e.target.closest('.lsp'); if (!pc) return; longFired = false; clearTimeout(pressT); pressT = setTimeout(() => { longFired = true; setNote(pc.dataset.pid); }, 550); };
      box.onpointerup = box.onpointerleave = () => clearTimeout(pressT);
      box.ondblclick = e => { const pc = e.target.closest('.lsp'); if (pc) setNote(pc.dataset.pid); };
      box.onclick = e => {
        if (e.target.closest('[data-on3d]')) { D3.setOn(true); return this_render(); }
        const tb = e.target.closest('[data-tab]'); if (tb) { ui.tab = tb.dataset.tab; return this_render(); }
        const a = e.target.closest('[data-a]'), pc = e.target.closest('.lsp.can');
        if (pc && !longFired && me.act) {
          const id = pc.dataset.pid; ui.sel = id;
          const m = { guard: { t: 'guard', target: id }, bite: { t: 'bite', target: id }, peek: { t: 'peek', target: id }, witch: { t: 'witch', poison: id }, vote: { t: 'vote', target: id }, shoot: { t: 'shoot', target: id } }[me.act];
          if (m && (me.act !== 'witch' || confirm('Dùng thuốc độc lên ' + ((p.names || {})[id] || '') + '?'))) c.send(m);
          return this_render();
        }
        if (!a) return;
        const k = a.dataset.a, M = { seen: { t: 'seen' }, 'guard-none': { t: 'guard', target: null }, heal: { t: 'witch', heal: true }, 'witch-skip': { t: 'witch' }, ready: { t: 'ready' }, 'vote-skip': { t: 'vote', target: null }, 'shoot-none': { t: 'shoot', target: null } };
        if (M[k]) c.send(M[k]);
      };
    }
  });
  // ---- Khung toàn trang theo bản VIP: ẩn khung OmniHub, thanh biểu tượng bên trái + thanh tên phía trên ----
  (function vipShell() {
    const it = GV.items.find(x => x.id === 'masoi'); if (!it) return; const orig = it.mount, esc = GV.esc;
    const css = `<style>
body.mpvip .top,body.mpvip .rail,body.mpvip .bnav,body.mpvip .fab,body.mpvip footer,body.mpvip .vbar,body.mpvip .ad,body.mpvip #thead{display:none!important}
body.mpvip main,body.mpvip footer{margin:0!important;width:100%!important;padding:0!important}
body.mpvip main,body.mpvip main>*,body.mpvip main .stage{animation:none!important;transform:none!important}
body.mpvip .stage{padding:0!important;border:0!important;background:none!important;box-shadow:none!important;backdrop-filter:none!important;border-radius:0!important}
.vpa .ls .lstop{display:none}
</style>`;
    const NAV = [['exit', 'home', 'Trang chủ', 'Trang chủ'], ['', 'pad', 'Phòng chơi', 'Phòng'], ['new', 'plus', 'Tạo phòng', 'Tạo'], ['join', 'door', 'Tham gia phòng', 'Vào'], null, ['rules', 'help', 'Hướng dẫn', 'Luật'], ['set', 'gear', 'Cài đặt', 'Cài đặt']];
    it.mount = function (el) {
      document.body.classList.add('mpvip'); document.body.classList.toggle('msnofog', !!GV.store.get('ls_nofog', 0)); el.innerHTML = '';
      const root = document.createElement('div'); root.className = 'vpa';
      root.innerHTML = css + `<style>${U.CSS}</style><div class="vr"><div class="lg" role="img" aria-label="Ma Sói · Lời Nguyền Làng Sương"></div><nav>${NAV.map(n => n ? `<button data-p="${n[0]}" class="${n[0] ? '' : 'on'}" title="${n[2]}">${U.ic(n[1], 25)}<span data-s="${n[3]}">${n[2]}</span></button>` : '<hr>').join('')}</nav><div class="art"><p>“Trong màn sương dày đặc,<br>không ai biết ai là người....<br>và ai là sói!”</p></div></div>
<div class="vm"><div class="vc"></div><div class="vp"><button class="x">Đóng ✕</button><div class="vb"></div></div></div>`;
      el.appendChild(root);
      const host = root.querySelector('.vc'), panel = root.querySelector('.vp'), pb = root.querySelector('.vb'), Q = q => host.querySelector(q);
      const mark = k => root.querySelectorAll('.vr nav button').forEach(x => x.classList.toggle('on', x.dataset.p === k)), close = () => { panel.classList.remove('on'); mark(''); };
      let inRoom = false; U.onRoom = () => { if (!inRoom) { inRoom = true; close(); } };
      const rulesH = () => `<h2>Hướng dẫn</h2><p>Mỗi đêm Ma Sói chọn một người để cắn, các vai đặc biệt lần lượt hành động. Ban ngày cả làng thảo luận ở Chat hoặc voice rồi bỏ phiếu treo cổ một người.</p><p class="mu">Dân làng thắng khi loại hết Sói. Sói thắng khi số Sói còn sống bằng hoặc nhiều hơn số người còn lại. Phiếu hoà thì không ai bị treo.</p><h3>Các vai</h3>` + RLIST.map(k => `<div class="rr">${U.role(k)}<div><b>${ROLES[k].n}</b> <span class="mu">(${ROLES[k].team === 'wolf' ? 'phe Sói' : 'phe Dân'})</span><p>${esc(ROLES[k].d)}</p></div></div>`).join('');
      const setH = () => { const st = Object.assign(freshSt(), GV.store.get('ls_stats', {})), pc = st.played ? Math.round(st.won / st.played * 100) : 0;
        return `<h2>Cài đặt</h2><label>Tên hiển thị (dùng khi vào phòng lần sau)<input type="text" class="snm" maxlength="16" value="${esc(GV.store.get('lo_name', ''))}"></label><label>Hiệu ứng sương mù trôi<input type="checkbox" class="sfog" ${GV.store.get('ls_nofog', 0) ? '' : 'checked'}></label><label>Làng 3D khi đang chơi<input type="checkbox" class="s3d" ${D3.enabled() ? 'checked' : ''} ${D3.fail ? 'disabled' : ''}></label><label>Chất lượng 3D (áp dụng từ ván sau)<select class="sq3">${[['', 'Tự động'], ['low', 'Thấp (nhẹ máy)'], ['high', 'Cao']].map(o => `<option value="${o[0]}" ${GV.store.get('ls_q3', '') === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></label><label>Giọng quản trò đọc lời dẫn<input type="checkbox" class="snar" ${D3.voice.on ? 'checked' : ''}></label>${D3.voice.vi() ? '' : '<p class="mu">Máy này chưa có giọng đọc tiếng Việt, quản trò sẽ im lặng. Cài thêm giọng tiếng Việt trong cài đặt hệ điều hành để nghe.</p>'}${Q('.mset') && !Q('.lobby').hidden ? '<button class="gob">Mở cài đặt phòng</button>' : ''}
<p class="mu">Quản trò: ${GV.mpServer && GV.mpServer.up ? 'máy chủ riêng (chủ phòng cũng không xem được vai người khác)' : 'máy của chủ phòng, qua Firebase'}.</p><h3>Thống kê của bạn</h3><p>Đã chơi <b>${st.played}</b> ván · thắng <b>${st.won}</b> (${pc}%) · chuỗi thắng tốt nhất <b>${st.bestStreak}</b></p><p class="mu">Phe Dân thắng ${st.villageWins} · phe Sói thắng ${st.wolfWins}. Dữ liệu chỉ lưu trên máy này.</p><h3>Thành tích (${st.unlocked.length}/${ACH.length})</h3>` + ACH.map(a => `<div style="padding:6px 0;opacity:${st.unlocked.includes(a[0]) ? 1 : .5}">${a[1]} <b>${esc(a[2])}</b> – ${esc(a[3])}</div>`).join(''); };
      // Tạo / Tham gia phòng: về trang đầu (hỏi trước nếu đang ở trong phòng) rồi đưa con trỏ vào đúng ô
      const toEntry = k => {
        if (Q('.lsroom')) { const L = U.L; /* chủ phòng hoặc người cuối cùng: khung phòng tự hỏi */ if (L && !L.isHost && L.seats.some(x => !x.bot && x.online && x.id !== L.me) && !confirm('Bạn đang ở trong một phòng. Rời phòng này?')) return; Q('.leave').click(); }
        let n = 0; const go = () => { if (!Q('.lse')) { if (n++ < 40) setTimeout(go, 50); return; } inRoom = false; panel.classList.remove('on'); mark(k); const c = Q('.cardx'), f = !Q('.nm').value ? Q('.nm') : Q(k === 'new' ? '.rn' : '.cd'); c.classList.add('hi'); setTimeout(() => c.classList.remove('hi'), 1600); f.focus(); f.scrollIntoView({ block: 'center' }); }; go();
      };
      root.querySelector('.vr').addEventListener('click', e => { const b = e.target.closest('button[data-p]'); if (!b) return; const k = b.dataset.p;
        if (k === 'exit') { location.hash = '#/'; return; } if (!k) return close(); if (k === 'new' || k === 'join') return toEntry(k);
        mark(k); pb.innerHTML = k === 'rules' ? rulesH() : setH(); panel.classList.add('on'); panel.scrollTop = 0; });
      root.querySelector('.x').onclick = close;
      pb.addEventListener('input', e => { if (e.target.matches('.snm')) { const v = e.target.value.trim(); if (v) { GV.store.set('lo_name', v); if (Q('.nm')) Q('.nm').value = v; } } if (e.target.matches('.s3d')) { D3.setOn(e.target.checked); if (Q('.ls')) D3.redraw && D3.redraw(); } if (e.target.matches('.snar')) GV.store.set('ls_nar', e.target.checked ? 1 : 0); if (e.target.matches('.sq3')) GV.store.set('ls_q3', e.target.value); if (e.target.matches('.sfog')) { GV.store.set('ls_nofog', e.target.checked ? 0 : 1); document.body.classList.toggle('msnofog', !e.target.checked); } });
      pb.addEventListener('click', e => { if (e.target.matches('.gob')) { close(); if (Q('.mset')) Q('.mset').hidden = false; } });
      const off = orig(host);
      return () => { document.body.classList.remove('mpvip', 'msnofog'); U.onRoom = null; D3.dispose(); if (typeof off === 'function') off(); };
    };
  })();
  GV.lsT = { ROLES, rolesFor, VILLAGES, face, parseCfg, autoCfg, cfgError, VC: GV.mpShell.VC };
})();
