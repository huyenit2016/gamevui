// Luật Ma Sói · Lời Nguyền Làng Sương – KHÔNG đụng tới DOM/Firebase, dùng chung cho trình duyệt (khi chơi qua Firebase, máy chủ phòng chạy luật)
// và cho máy chủ riêng server/masoi (Cloudflare). Sửa luật ở đây là sửa cho cả hai; nhớ triển khai lại máy chủ.
(function (g) {
  const ROLES = {
    villager: { n: 'Dân làng', team: 'village', i: '🧑‍🌾', d: 'Không có năng lực ban đêm. Lắng nghe, suy luận và bỏ phiếu để tìm ra hết Ma Sói.' },
    wolf: { n: 'Ma Sói', team: 'wolf', i: '🐺', d: 'Biết đồng bọn. Mỗi đêm cả đàn chọn một người để cắn. Ban ngày che giấu thân phận, dẫn dắt cuộc bỏ phiếu.' },
    seer: { n: 'Tiên tri', team: 'village', i: '🔮', d: 'Mỗi đêm soi một người còn sống, biết người đó có phải Sói không. Chỉ mình bạn biết kết quả.' },
    guard: { n: 'Bảo vệ', team: 'village', i: '🛡️', d: 'Mỗi đêm che chở một người (kể cả bản thân) khỏi vết cắn của Sói. Không chặn được thuốc độc hay phát bắn.' },
    witch: { n: 'Phù thủy', team: 'village', i: '🧪', d: 'Có 1 thuốc cứu và 1 thuốc độc cho cả ván, biết ai bị Sói cắn. Mỗi đêm dùng tối đa một thuốc.' },
    hunter: { n: 'Thợ săn', team: 'village', i: '🏹', d: 'Khi chết vì Sói cắn hoặc bị treo cổ, được bắn mang theo một người. Chết vì thuốc độc thì không bắn được.' }
  };
  const JOBS = ['Người giữ rừng', 'Thợ làm bánh', 'Người bán hoa', 'Thợ rèn', 'Người hái thuốc', 'Người chăn cừu', 'Thợ may', 'Người đưa thư', 'Chủ quán trọ', 'Người làm vườn', 'Thợ mộc', 'Người gác cầu', 'Người chèo đò', 'Thầy đồ', 'Người kéo chuông', 'Bà mụ'];
  const VILLAGES = [
    ['Làng Sương', 'Đừng tin mọi lời thì thầm.', 'Sương dâng kín cây cầu đá. Trong quán trọ, một chiếc ghế còn ấm nhưng người ngồi đã biến mất. Chuông làng gọi mọi người về quảng trường.'],
    ['Thung Lũng Trăng', 'Dưới cùng một vầng trăng, ai đang giấu nanh?', 'Đã ba đêm đàn cừu không chịu về chuồng. Trên cửa đình hằn vết móng vuốt. Già làng khoá cổng trước khi mặt trời lặn.'],
    ['Bến Tro Tàn', 'Tro đã nguội. Bí mật thì chưa.', 'Cối xay cũ đứng im từ mùa đông. Có người thấy bóng đen sau khung cửa. Dân làng quây quanh đống lửa, đếm lại từng gương mặt quen.'],
    ['Đồi Chuông', 'Chuông ngân một tiếng, làng vắng một người.', 'Người giữ tháp nhặt được chiếc áo rách ở bìa rừng, không ai nhận là của mình. Chuông chiều vang lên, mọi cánh cửa đều đóng.'],
    ['Hồ Tĩnh Lặng', 'Mặt hồ không kể hết những gì nó thấy.', 'Một con thuyền không người trôi dạt vào bờ lúc rạng sáng. Trên mạn thuyền là dấu tay ướt. Cả làng im lặng nhìn nhau.']
  ];
  const T = { role: 15000, step: 30000, dummy: 3500, dawn: 7000, day: 120000, vote: 60000, verdict: 6000, hunter: 25000 };
  const STEPS = ['guard', 'wolves', 'seer', 'witch'], STEP_ROLE = { guard: 'guard', seer: 'seer', witch: 'witch' };
  const log = (S, t) => { S.log.push(t); if (S.log.length > 60) S.log.shift(); };
  const alive = S => S.order.filter(i => S.alive[i]);
  const has = (S, r) => alive(S).some(i => S.roles[i] === r);
  const SPECIAL = ['wolf', 'seer', 'guard', 'witch', 'hunter'];
  function autoCfg(n) { return { wolf: n <= 6 ? 1 : n <= 9 ? 2 : n <= 12 ? 3 : 4, seer: 1, guard: 1, hunter: n >= 6 ? 1 : 0, witch: n >= 7 ? 1 : 0 }; }
  // cấu hình chủ phòng: chuỗi JSON {wolf,seer,guard,witch,hunter}; Dân làng = phần còn lại. Không hợp lệ → null
  function parseCfg(raw, n) {
    let c = null; try { c = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return null; }
    if (!c || typeof c !== 'object') return null;
    const o = {}; SPECIAL.forEach(k => { o[k] = Math.max(0, Math.min(k === 'wolf' ? 6 : 1, Math.floor(+c[k] || 0))); });
    const sp = SPECIAL.reduce((t, k) => t + o[k], 0);
    if (o.wolf < 1 || sp > n || o.wolf * 2 >= n) return null; o.villager = n - sp; return o;
  }
  const basicCfg = n => Object.assign(autoCfg(n), { witch: 0, hunter: 0 }); // chế độ "Ma Sói cơ bản": Sói, Dân, Tiên tri, Bảo vệ
  function cfgError(raw, n) {
    if (!raw || raw === 'auto' || raw === 'basic') return '';
    const c = parseCfg(raw, n); if (c) return '';
    let o = {}; try { o = JSON.parse(raw); } catch (e) {}
    const w = +o.wolf || 0, sp = SPECIAL.reduce((t, k) => t + (+o[k] || 0), 0);
    return w < 1 ? 'Cần ít nhất 1 Ma Sói.' : w * 2 >= n ? 'Số Ma Sói phải ít hơn một nửa số người.' : sp > n ? 'Số vai đặc biệt nhiều hơn số người.' : 'Cấu hình chưa hợp lệ.';
  }
  function rolesFor(n, api, raw) {
    const c = raw === 'basic' ? basicCfg(n) : (raw && raw !== 'auto' && parseCfg(raw, n)) || autoCfg(n), r = [];
    SPECIAL.forEach(k => { for (let i = 0; i < c[k]; i++) r.push(k); });
    while (r.length < n) r.push('villager'); return api.shuffle(r.slice(0, n));
  }

  /* ---------- luật ---------- */
  function startStep(S, step, now) {
    S.phase = 'night'; S.step = step; S.acted = {};
    const need = step === 'wolves' || has(S, STEP_ROLE[step]);
    S.deadline = now + (need ? T.step : T.dummy); // vẫn chờ một chút khi vai đã chết để không lộ ai còn sống
  }
  function nextStep(S, now) { const i = STEPS.indexOf(S.step); i + 1 < STEPS.length ? startStep(S, STEPS[i + 1], now) : dawn(S, now); }
  function resolveWolves(S, api) {
    const c = {}; Object.values(S.wolfVotes).forEach(t => { c[t] = (c[t] || 0) + 1; });
    const mx = Math.max(0, ...Object.values(c)), top = Object.keys(c).filter(k => c[k] === mx);
    S.victim = top.length ? top[api.rnd(top.length)] : null;
  }
  function kill(S, id, how) { if (!S.alive[id]) return false; S.alive[id] = false; S.dead.push({ id, role: S.roles[id], how, day: S.day }); return true; }
  function checkWin(S) {
    const w = alive(S).filter(i => S.roles[i] === 'wolf').length, o = alive(S).length - w;
    if (w === 0) S.over = { winner: 'village' }; else if (w >= o) S.over = { winner: 'wolf' };
    if (!S.over) return false;
    S.over.roles = S.roles; S.phase = 'end'; S.deadline = null;
    log(S, S.over.winner === 'village' ? '🔥 Ngọn lửa làng vẫn cháy – Dân làng chiến thắng!' : '🌑 Màn sương nuốt trọn ngôi làng – Ma Sói chiến thắng!'); return true;
  }
  function dawn(S, now) {
    const died = [];
    if (S.victim && S.guardPick !== S.victim && !S.saved) died.push([S.victim, 'bite']);
    if (S.poisoned && !died.some(d => d[0] === S.poisoned)) died.push([S.poisoned, 'poison']);
    died.forEach(([id, how]) => kill(S, id, how));
    S.news = died.map(([id, how]) => ({ id, role: S.roles[id], how }));
    log(S, `☀️ Bình minh ngày ${S.day}: ` + (died.length ? died.map(([id]) => S.names[id] + ' (' + ROLES[S.roles[id]].n + ')').join(', ') + ' đã không qua khỏi đêm qua.' : 'không ai chết, sương tan dần.'));
    const h = died.find(([id, how]) => S.roles[id] === 'hunter' && how !== 'poison');
    S.victim = S.poisoned = S.guardPick = null; S.saved = false; S.wolfVotes = {};
    S.phase = 'dawn'; S.deadline = now + T.dawn; S.after = h ? { hunter: h[0], next: 'day' } : { next: 'day' };
  }
  function afterDawn(S, now) {
    if (checkWin(S)) return;
    const a = S.after || {}; S.after = null;
    if (a.hunter) { S.phase = 'hunter'; S.hunter = { id: a.hunter, next: a.next }; S.deadline = now + T.hunter; return; }
    a.next === 'night' ? startNight(S, now) : startDay(S, now);
  }
  function startDay(S, now) { S.phase = 'day'; S.ready = {}; S.deadline = now + T.day; log(S, `🏛️ Hội đồng làng ngày ${S.day} bắt đầu.`); }
  function startVote(S, now) { S.phase = 'vote'; S.votes = {}; S.voted = {}; S.deadline = now + T.vote; log(S, '🗳️ Bỏ phiếu treo cổ.'); }
  function startNight(S, now) { S.day++; S.votes = {}; S.voted = {}; log(S, `🌙 Đêm ${S.day} buông xuống.`); startStep(S, 'guard', now); }
  function tally(S, now) {
    const c = {}; Object.values(S.votes).forEach(t => { if (t) c[t] = (c[t] || 0) + 1; });
    const mx = Math.max(0, ...Object.values(c)), top = Object.keys(c).filter(k => c[k] === mx);
    let hunter = null;
    if (mx > 0 && top.length === 1) {
      const id = top[0]; kill(S, id, 'hang'); S.verdict = { id, n: mx, role: S.roles[id] };
      log(S, `⚖️ Làng treo cổ ${S.names[id]} với ${mx} phiếu – là ${ROLES[S.roles[id]].n}.`); if (S.roles[id] === 'hunter') hunter = id;
    } else { S.verdict = { id: null, tie: top.length > 1 }; log(S, top.length > 1 ? '⚖️ Phiếu hoà – không ai bị treo cổ.' : '⚖️ Không ai nhận phiếu – làng tha cho mọi người.'); }
    S.phase = 'verdict'; S.deadline = now + T.verdict; S.after = hunter ? { hunter, next: 'night' } : { next: 'night' };
  }

  /* ---------- bot ---------- */
  function bot(S, id, api) {
    if (S.over) return null;
    const pick = a => a.length ? a[api.rnd(a.length)] : null;
    if (S.phase === 'role') return S.seen[id] ? null : { t: 'seen' };
    if (S.phase === 'hunter' && S.hunter && S.hunter.id === id) return { t: 'shoot', target: pick(alive(S).filter(i => i !== id && (S.roles[id] !== 'wolf'))) };
    if (!S.alive[id]) return null;
    const role = S.roles[id], al = alive(S), others = al.filter(i => i !== id);
    if (S.phase === 'night') {
      if (S.acted[id]) return null;
      if (S.step === 'guard' && role === 'guard') return { t: 'guard', target: pick(S.rules.norep ? al.filter(i => i !== S.lastGuard) : al) };
      if (S.step === 'wolves' && role === 'wolf') return { t: 'bite', target: pick(al.filter(i => S.roles[i] !== 'wolf')) };
      if (S.step === 'seer' && role === 'seer') { const seen = (S.seerLog[id] || []).map(x => x.target); const t = pick(others.filter(i => !seen.includes(i))); return t ? { t: 'peek', target: t } : null; }
      if (S.step === 'witch' && role === 'witch') {
        if (S.victim && S.witch.heal && (S.rules.selfsave || S.victim !== id) && Math.random() < .55) return { t: 'witch', heal: true };
        if (S.witch.poison && Math.random() < .12) return { t: 'witch', poison: pick(others) };
        return { t: 'witch' };
      }
      return null;
    }
    if (S.phase === 'day') return S.ready[id] ? null : { t: 'ready' };
    if (S.phase === 'vote') {
      if (S.voted[id]) return null;
      if (role === 'seer') { const w = (S.seerLog[id] || []).find(x => x.wolf && S.alive[x.target]); if (w) return { t: 'vote', target: w.target }; }
      // bot nghiêng theo đa số đang có để ván không quá loạn
      const c = {}; Object.values(S.votes).forEach(t => { if (t && t !== id) c[t] = (c[t] || 0) + 1; });
      const lead = Object.keys(c).sort((a, b) => c[b] - c[a])[0];
      let pool = role === 'wolf' ? others.filter(i => S.roles[i] !== 'wolf') : others;
      if (lead && pool.includes(lead) && Math.random() < .6) return { t: 'vote', target: lead };
      return { t: 'vote', target: pick(pool) };
    }
    return null;
  }

  const GAME = {
    min: 5, max: 16,
    init(seats, api) {
      const hs = seats.find(x => x.id === api.host) || {}, now = Date.now(), roles = rolesFor(seats.length, api, (hs.opts || {}).cfg || 'basic'), v = api.rnd(VILLAGES.length), jobs = api.shuffle(JOBS.slice());
      const S = { order: seats.map(s => s.id), names: Object.fromEntries(seats.map(s => [s.id, s.name])), jobs: {}, roles: {}, alive: {}, dead: [], day: 1, log: [], over: null,
        phase: 'role', step: null, deadline: now + T.role, seen: {}, acted: {}, wolfVotes: {}, victim: null, saved: false, poisoned: null, guardPick: null,
        witch: { heal: 1, poison: 1 }, rules: { reveal: (hs.opts || {}).reveal !== 'Không', norep: (hs.opts || {}).norep !== 'Không', selfsave: (hs.opts || {}).selfsave !== 'Không' }, lastGuard: null, seerLog: {}, votes: {}, voted: {}, ready: {}, hunter: null, news: [], verdict: null, village: v, wchat: [] };
      S.order.forEach((id, i) => { S.roles[id] = roles[i]; S.alive[id] = true; S.jobs[id] = jobs[i % jobs.length]; });
      log(S, `📜 ${VILLAGES[v][0]}: ${roles.filter(r => r === 'wolf').length} Ma Sói đang ẩn mình giữa ${seats.length} người.`);
      return S;
    },
    reduce(S, id, a, api) {
      if (S.over) return 'Ván đã kết thúc.';
      const now = Date.now(), role = S.roles[id], ok = t => t && S.alive[t];
      if (a.t === 'skip') { if (id !== api.host) return 'Chỉ chủ phòng điều phối được.'; if (S.deadline) S.deadline = now; return; } // chủ phòng chuyển pha ngay
      if (S.phase === 'role') { if (a.t === 'seen') { S.seen[id] = 1; if (S.order.every(i => S.seen[i])) startStep(S, 'guard', now); } return; }
      if (S.phase === 'hunter') {
        if (!S.hunter || S.hunter.id !== id || a.t !== 'shoot') return 'Đang chờ Thợ săn.';
        if (a.target) { if (!ok(a.target) || a.target === id) return 'Mục tiêu không hợp lệ.'; kill(S, a.target, 'shot'); S.news = [{ id: a.target, role: S.roles[a.target], how: 'shot' }]; log(S, `🏹 Thợ săn ${S.names[id]} bắn ${S.names[a.target]} – là ${ROLES[S.roles[a.target]].n}.`); }
        else log(S, `🏹 Thợ săn ${S.names[id]} hạ cung, không bắn ai.`);
        const nx = S.hunter.next; S.hunter = null; if (checkWin(S)) return; nx === 'night' ? startNight(S, now) : startDay(S, now); return;
      }
      if (!S.alive[id]) return 'Bạn đã chết, hãy dõi theo ván chơi.';
      if (a.t === 'wchat') { if (role !== 'wolf' || S.phase !== 'night') return 'Chỉ Sói nói chuyện được trong đêm.'; const tx = String(a.text || '').trim().slice(0, 120); if (tx) { S.wchat.push({ id, tx }); if (S.wchat.length > 30) S.wchat.shift(); } return; }
      if (S.phase === 'night') {
        if (S.acted[id]) return 'Bạn đã hành động đêm nay.';
        if (S.step === 'guard' && role === 'guard' && a.t === 'guard') { if (a.target && !ok(a.target)) return 'Mục tiêu không hợp lệ.'; if (a.target && S.rules.norep && a.target === S.lastGuard) return 'Không bảo vệ cùng một người hai đêm liên tiếp.'; S.guardPick = a.target || null; S.lastGuard = S.guardPick; S.acted[id] = 1; nextStep(S, now); return; }
        if (S.step === 'wolves' && role === 'wolf' && a.t === 'bite') {
          if (!ok(a.target) || S.roles[a.target] === 'wolf') return 'Hãy chọn một người không phải Sói.';
          S.wolfVotes[id] = a.target; S.acted[id] = 1;
          if (alive(S).filter(i => S.roles[i] === 'wolf').every(i => S.wolfVotes[i])) { resolveWolves(S, api); nextStep(S, now); }
          return;
        }
        if (S.step === 'seer' && role === 'seer' && a.t === 'peek') {
          if (!ok(a.target) || a.target === id) return 'Hãy chọn một người khác còn sống.';
          (S.seerLog[id] = S.seerLog[id] || []).push({ target: a.target, wolf: S.roles[a.target] === 'wolf', day: S.day }); S.acted[id] = 1; S.deadline = Math.min(S.deadline, now + 5000); return;
        }
        if (S.step === 'witch' && role === 'witch' && a.t === 'witch') {
          if (a.heal && a.poison) return 'Mỗi đêm chỉ dùng một thuốc.';
          if (a.heal) { if (!S.witch.heal || !S.victim) return 'Không thể dùng thuốc cứu.'; if (S.victim === id && !S.rules.selfsave) return 'Luật phòng: Phù thủy không được tự cứu mình.'; S.saved = true; S.witch.heal = 0; }
          if (a.poison) { if (!S.witch.poison || !ok(a.poison) || a.poison === id) return 'Không thể dùng thuốc độc.'; S.poisoned = a.poison; S.witch.poison = 0; }
          S.acted[id] = 1; nextStep(S, now); return;
        }
        return 'Chưa đến lượt của bạn.';
      }
      if (S.phase === 'day') { if (a.t === 'ready') { S.ready[id] = 1; return; } return 'Hội đồng đang thảo luận.'; }
      if (S.phase === 'vote') {
        if (a.t !== 'vote') return;
        if (a.target && (!ok(a.target) || a.target === id)) return 'Phiếu không hợp lệ.';
        S.votes[id] = a.target || null; S.voted[id] = 1; return;
      }
      return 'Hãy chờ một chút.';
    },
    tick(S, now) {
      if (S.over || !S.deadline) return false;
      const al = alive(S);
      if (S.phase === 'day' && al.every(i => S.ready[i])) { startVote(S, now); return true; }
      if (S.phase === 'vote' && al.every(i => S.voted[i])) { tally(S, now); return true; }
      if (now < S.deadline) return false;
      if (S.phase === 'role') startStep(S, 'guard', now);
      else if (S.phase === 'night') { if (S.step === 'wolves') resolveWolves(S, { rnd: n => Math.floor(Math.random() * n) }); nextStep(S, now); }
      else if (S.phase === 'dawn' || S.phase === 'verdict') afterDawn(S, now);
      else if (S.phase === 'day') startVote(S, now);
      else if (S.phase === 'vote') tally(S, now);
      else if (S.phase === 'hunter') { log(S, '🏹 Thợ săn không kịp bắn.'); const nx = S.hunter.next; S.hunter = null; if (!checkWin(S)) nx === 'night' ? startNight(S, now) : startDay(S, now); }
      return true;
    },
    bot,
    pub(S) {
      return { phase: S.phase, step: S.phase === 'night' ? S.step : null, day: S.day, deadline: S.deadline, order: S.order, names: S.names, jobs: S.jobs, alive: S.alive, dead: S.rules.reveal || S.over ? S.dead : S.dead.map(d => ({ id: d.id, role: null, how: d.how, day: d.day })), rules: S.rules,
        log: S.log.slice(-30), village: S.village, news: S.phase === 'dawn' || S.phase === 'hunter' ? (S.rules.reveal ? S.news : S.news.map(d => Object.assign({}, d, { role: null }))) : null, verdict: S.phase === 'verdict' ? S.verdict : null,
        votes: S.phase === 'vote' || S.phase === 'verdict' ? S.votes : null, voted: S.phase === 'vote' ? Object.keys(S.voted).length : 0, ready: S.phase === 'day' ? Object.keys(S.ready).length : 0,
        seen: S.phase === 'role' ? Object.keys(S.seen).length : 0, hunter: S.hunter ? S.hunter.id : null, over: S.over, turn: null };
    },
    priv(S, id) {
      if (!S.roles[id]) return { role: null, act: null }; // người xem vào giữa ván
      const role = S.roles[id], p = { role, alive: !!S.alive[id], act: null };
      if (role === 'wolf') { p.allies = S.order.filter(i => S.roles[i] === 'wolf' && i !== id); p.wchat = S.wchat.slice(-20); if (S.phase === 'night' && S.step === 'wolves') p.picks = S.wolfVotes; }
      if (role === 'guard') p.lastGuard = S.rules.norep ? S.lastGuard : null;
      if (role === 'seer') p.seer = S.seerLog[id] || [];
      if (role === 'witch') p.potions = S.witch;
      if (S.over) return p;
      if (S.phase === 'role' && !S.seen[id]) p.act = 'seen';
      if (S.phase === 'hunter' && S.hunter && S.hunter.id === id) p.act = 'shoot';
      if (!S.alive[id]) return p;
      if (S.phase === 'night' && !S.acted[id]) {
        if (S.step === 'guard' && role === 'guard') p.act = 'guard';
        if (S.step === 'wolves' && role === 'wolf') p.act = 'bite';
        if (S.step === 'seer' && role === 'seer') p.act = 'peek';
        if (S.step === 'witch' && role === 'witch') { p.act = 'witch'; p.victim = S.witch.heal ? S.victim : null; }
      }
      if (S.phase === 'day' && !S.ready[id]) p.act = 'ready';
      if (S.phase === 'vote' && !S.voted[id]) p.act = 'vote';
      return p;
    },
    summary(S) { return { title: S.over.winner === 'village' ? '🔥 Dân làng thắng' : '🐺 Ma Sói thắng', lines: S.order.map(i => `${S.names[i]}: ${ROLES[S.roles[i]].i} ${ROLES[S.roles[i]].n}${S.alive[i] ? '' : ' (đã chết)'}`) }; }
  };
  g.GV_MASOI = { ROLES, JOBS, VILLAGES, SPECIAL, autoCfg, basicCfg, parseCfg, cfgError, rolesFor, GAME };
})(typeof window !== 'undefined' ? window : globalThis);
