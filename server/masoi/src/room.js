// Một phòng Ma Sói = một Durable Object: giữ kết nối, chạy luật (js/masoi-rules.js), bot, đồng hồ; gửi cho mỗi người phần công khai + phần riêng của họ.
import { DurableObject } from 'cloudflare:workers';
import '../../../js/masoi-rules.js';
const { GAME, cfgError } = globalThis.GV_MASOI;

const rnd = n => { const a = new Uint32Array(1), lim = 4294967296 - 4294967296 % n; do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clean = o => JSON.parse(JSON.stringify(o)), own = (o, k) => !!o && Object.hasOwn(o, k);
const text = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f\u200b-\u200c\u200e\u200f\u202a-\u202e]/g, ' ').trim().slice(0, n); // giữ \u200d vì emoji ghép cần
const OPT = { reveal: ['Có', 'Không'], norep: ['Có', 'Không'], selfsave: ['Có', 'Không'] };
const EMPTY_MS = 10 * 60e3, HOST_MS = 45e3, GRACE_MS = 8e3, MAX_PEOPLE = 24;

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sent = {}; this.privSent = {}; this.bucket = new Map(); this.loop = null;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); // giữ kết nối mà không đánh thức phòng
    ctx.blockConcurrencyWhile(async () => {
      this.R = (await ctx.storage.get('R')) || null; this.S = (await ctx.storage.get('S')) || null; this.code = await ctx.storage.get('code');
      if (this.R) for (const [id, p] of Object.entries(this.R.players)) if (p.online && !this.socks(id).length) this.off(p); // máy chủ vừa khởi động lại
    });
  }
  async init(code, name) { if (this.R) return; this.code = code; this.R = { host: null, meta: { game: 'masoi', name, status: 'lobby', round: 1, createdAt: Date.now() }, players: {}, bots: {}, chat: {}, history: {} }; await this.ctx.storage.put({ code, R: this.R }); await this.ctx.storage.setAlarm(Date.now() + 60e3); }

  /* ---- kết nối ---- */
  async fetch() { // phòng không tồn tại: đợi tin 'hi' rồi mới đóng, đóng ngay lúc này thì trình duyệt không nhận được mã lỗi
    const p = new WebSocketPair(); this.ctx.acceptWebSocket(p[1]);
    return new Response(null, { status: 101, webSocket: p[0] });
  }
  uid(ws) { const a = ws.deserializeAttachment(); return a && a.uid; }
  socks(id) { return this.ctx.getWebSockets().filter(w => w.readyState === 1 && (id ? this.uid(w) === id : this.uid(w))); }
  tell(ws, m) { try { ws.send(typeof m === 'string' ? m : JSON.stringify(m)); } catch (e) {} }
  off(p) { p.online = false; p.offAt = Date.now(); delete p.vc; delete p.sp; }
  // tối đa ~15 tin/giây, dồn được 80 (bắt tay voice gửi dồn nhiều tin)
  allow(ws) { const now = Date.now(), b = this.bucket.get(ws) || { n: 80, t: now }; b.n = Math.min(80, b.n + (now - b.t) * .015); b.t = now; this.bucket.set(ws, b); return b.n >= 1 && (b.n--, true); }

  async webSocketMessage(ws, raw) {
    if (!this.R) return ws.close(4404, 'gone');
    if (typeof raw !== 'string' || raw.length > 24000 || !this.allow(ws)) return; let m; try { m = JSON.parse(raw); } catch (e) { return; } if (!m || typeof m !== 'object') return;
    const id = this.uid(ws); if (!id) return m.t === 'hi' ? this.hello(ws, m) : ws.close(4400, 'hi');
    const R = this.R, me = R.players[id], host = R.host === id, st = R.meta.status; if (!me) return ws.close(4400, 'left'); const note = t => this.tell(ws, { t: 'note', m: t });
    switch (m.t) {
      case 'chat': { const t = text(m.text, 200); if (!t) return; const now = Date.now(); this.talk = this.talk || {}; const h = (this.talk[id] || []).filter(x => now - x < 8000); if (h.length >= 6) return note('Bạn nhắn quá nhanh.'); h.push(now); this.talk[id] = h; this.say({ uid: id, name: me.name, text: t }); return this.push(true); }
      case 'act': return this.act(id, m.a, note);
      case 'p': if (!['ready', 'vc', 'sp'].includes(m.k)) return; if (m.v === true) me[m.k] = true; else delete me[m.k]; return this.push(m.k === 'ready');
      case 'opt': { if (!host || st !== 'lobby') return note('Chỉ chủ phòng đổi được khi ở phòng chờ.'); const v = m.v; if (!(own(OPT, m.k) ? OPT[m.k].includes(v) : m.k === 'cfg' && typeof v === 'string' && v.length <= 200)) return; if (m.k === 'cfg' && v !== 'auto' && v !== 'basic') try { const c = JSON.parse(v); if (!c || typeof c !== 'object') return; } catch (e) { return; } me.opts = { ...me.opts, [m.k]: v }; return this.push(true); }
      case 'bot': { if (!host || st !== 'lobby') return; const ids = Object.keys(R.bots); if (m.d > 0) { if (this.seats().length >= GAME.max) return note('Phòng đã đầy.'); let k = 1; while (Object.values(R.bots).some(b => b.name === 'Bot ' + k)) k++; R.bots['b' + rnd(1e9).toString(36)] = { name: 'Bot ' + k, at: Date.now() }; } else if (ids.length) delete R.bots[ids[ids.length - 1]]; return this.push(true); }
      case 'start': return host && st === 'lobby' ? this.start(note) : undefined;
      case 'newg': if (!host || st !== 'ended') return; this.S = null; R.meta.status = 'lobby'; R.meta.round++; delete R.pub; Object.values(R.players).forEach(p => delete p.ready); this.lobby(); return this.push(true);
      case 'hist': if (!host) return; if (m.r == null) R.history = {}; else if (own(R.history, m.r)) delete R.history[m.r]; return this.push(true);
      case 'voice': { if (typeof m.to !== 'string' || !m.m || !['offer', 'answer', 'ice'].includes(m.m.t) || typeof m.m.d !== 'string') return; const s = JSON.stringify({ t: 'voice', from: id, m: { t: m.m.t, d: m.m.d } }); this.socks(m.to).forEach(w => this.tell(w, s)); return; }
      case 'leave': { this.socks(id).forEach(w => w.close(1000, 'left')); return this.gone(id); }
      case 'close': return host ? this.destroy() : undefined;
    }
  }
  async hello(ws, m) {
    if (typeof m.token !== 'string' || !/^[0-9a-f]{48}$/.test(m.token)) return ws.close(4400, 'token'); const R = this.R;
    const id = 'm' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('masoi:' + m.token)))].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join(''), name = text(m.name, 16) || 'Khách';
    if (!this.R) return ws.close(4404, 'gone'); let p = R.players[id];
    if (!p) { if (R.meta.status === 'lobby' && this.seats().length >= GAME.max || Object.keys(R.players).length >= MAX_PEOPLE) return ws.close(4409, 'full'); p = R.players[id] = { name, at: Date.now() }; this.sys(name + ' đã tham gia phòng'); }
    if (R.meta.status === 'lobby') p.name = name; p.online = true; delete p.offAt; ws.serializeAttachment({ uid: id }); if (!R.host || !R.players[R.host]) R.host = id;
    this.push(true, ws); this.tell(ws, { t: 'full', uid: id, R: this.pubTree(), P: this.priv(id), now: Date.now() }); this.lobby(); this.run(); await this.plan();
  }
  webSocketClose(ws) { return this.drop(ws); }
  webSocketError(ws) { return this.drop(ws); }
  async drop(ws) {
    const id = this.uid(ws); this.bucket.delete(ws); if (!this.R || !id || this.ctx.getWebSockets().some(w => w !== ws && w.readyState === 1 && this.uid(w) === id)) return;
    const p = this.R.players[id]; if (!p || !p.online) return; this.off(p); this.sys(p.name + ' mất kết nối'); this.push(true); this.lobby(); await this.plan();
  }
  async gone(id) {
    const R = this.R, p = R.players[id]; if (!p) return; delete R.players[id]; this.sys(p.name + ' đã rời phòng'); const next = this.nextHost();
    if (!next && !Object.keys(R.players).length) return this.destroy(); if (R.host === id) this.crown(next || Object.keys(R.players)[0]); this.push(true); this.lobby(); await this.plan();
  }
  nextHost() { return Object.entries(this.R.players).filter(([i, p]) => p.online && i !== this.R.host).sort((a, b) => a[1].at - b[1].at).map(x => x[0])[0]; }
  crown(id) { const R = this.R, o = R.players[R.host] || {}; const p = R.players[id]; p.opts = p.opts || o.opts || this.opts || {}; R.host = id; this.sys(p.name + ' là chủ phòng mới'); }

  /* ---- ván chơi ---- */
  seats() { const R = this.R, a = []; for (const [id, p] of Object.entries(R.players)) a.push({ id, name: p.name, at: p.at, opts: p.opts || {} }); for (const [id, b] of Object.entries(R.bots)) a.push({ id, name: b.name, at: b.at, bot: true, opts: {} }); return a.sort((x, y) => x.at - y.at || (x.id < y.id ? -1 : 1)); }
  api() { return { rnd, shuffle, host: this.R.host }; }
  start(note) {
    const s = this.seats(), n = s.length; if (n < GAME.min) return note(`Cần ít nhất ${GAME.min} người (thêm bot nếu thiếu).`); if (n > GAME.max) return note(`Tối đa ${GAME.max} người.`);
    const e = cfgError(((this.R.players[this.R.host] || {}).opts || {}).cfg, n); if (e) return note(e);
    this.sys('Chủ phòng đã nhấn Bắt đầu trò chơi'); this.S = GAME.init(s, this.api()); this.R.meta.status = 'playing'; this.S.log.forEach(t => this.sys(t)); this.after(); this.lobby(); this.run();
  }
  // chỉ nhận đúng các trường luật cần; mục tiêu phải là người trong ván (tránh khoá lạ như "constructor")
  act(id, a, note) {
    const S = this.S; if (!S || S.over || !a || typeof a !== 'object' || !S.order.includes(id) || typeof a.t !== 'string') return; const o = { t: a.t };
    for (const k of ['target', 'poison']) if (a[k] != null) { if (!S.order.includes(a[k])) return note('Mục tiêu không hợp lệ.'); o[k] = a[k]; } if (a.heal === true) o.heal = true; if (a.text != null) o.text = text(a.text, 120);
    const e = this.logged(() => GAME.reduce(S, id, o, this.api())); if (e) return note(e); this.after();
  }
  logged(f) { const S = this.S, last = S.log[S.log.length - 1], r = f(), i = S.log.lastIndexOf(last); S.log.slice(i + 1).forEach(t => this.sys(t)); return r; }
  after() {
    const S = this.S, R = this.R; R.pub = clean(GAME.pub(S));
    if (S.over && R.meta.status === 'playing') { R.meta.status = 'ended'; const h = GAME.summary(S), n = R.meta.round; R.history[n] = { round: n, at: Date.now(), title: `Ván ${n} · ${h.title}`, lines: h.lines }; const k = Object.keys(R.history); if (k.length > 30) delete R.history[k[0]]; this.lobby(); }
    this.push(true);
  }
  run() { if (this.loop || !this.S || this.S.over || !this.socks().length) return; this.loop = setTimeout(() => { this.loop = null; this.step(); this.run(); }, 800); } // không còn ai trong phòng thì ván tạm dừng
  step() {
    const S = this.S, R = this.R; if (!S || S.over) return; const now = Date.now(); let ch = false;
    this.logged(() => { for (const id of S.order) { const p = R.players[id]; if (p && (p.online || now - (p.offAt || 0) < GRACE_MS)) continue; const a = GAME.bot(S, id, this.api()); if (a) { GAME.reduce(S, id, a, this.api()); ch = true; break; } } if (!S.over && GAME.tick(S, now, this.api())) ch = true; });
    if (ch) this.after();
  }
  priv(id) { return this.S ? clean(GAME.priv(this.S, id)) : null; }

  /* ---- gửi thay đổi, lưu ---- */
  say(m) { const c = this.R.chat, last = Object.values(c).pop(), at = Math.max(Date.now(), last ? last.at + 1 : 0); c['c' + at] = { ...m, at }; const k = Object.keys(c); if (k.length > 50) delete c[k[0]]; }
  sys(t) { this.say({ uid: 'sys', name: 'Hệ thống', sys: 1, text: t.slice(0, 200) }); }
  pubTree() { return this.R; }
  push(save, skip) { // chỉ gửi nhánh đã đổi
    const R = this.R, d = {}, all = this.socks(); let any = false; for (const k of ['host', 'meta', 'players', 'bots', 'chat', 'history', 'pub']) { const s = R[k] === undefined ? 'null' : JSON.stringify(R[k]); if (this.sent[k] !== s) { this.sent[k] = s; d[k] = R[k] === undefined ? null : R[k]; any = true; } }
    if (R.host && R.players[R.host]) this.opts = R.players[R.host].opts; const now = Date.now(), by = {};
    for (const w of all) { if (w === skip) continue; const id = this.uid(w); if (!(id in by)) { const P = this.priv(id), s = JSON.stringify(P); by[id] = this.privSent[id] !== s ? { P } : {}; this.privSent[id] = s; } if (any || 'P' in by[id]) this.tell(w, { t: 'r', d, now, ...by[id] }); }
    if (save) this.ctx.storage.put({ R: this.R, S: this.S });
  }
  lobby() { const R = this.R, h = R.players[R.host], s = JSON.stringify([R.meta.status, Object.values(R.players).filter(p => p.online).length, h && h.name]); if (s === this.lob) return; this.lob = s; const [status, count, hostName] = JSON.parse(s); this.ctx.waitUntil(this.env.LOBBY.get(this.env.LOBBY.idFromName('lobby')).update(this.code, { status, count, hostName: hostName || '' })); }

  /* ---- hẹn giờ: dọn phòng trống, chuyển chủ phòng, đánh thức ván đang chơi nếu máy chủ bị khởi động lại ---- */
  async plan() {
    if (!this.R) return; const now = Date.now(), on = this.socks().length; if (on) this.emptyAt = 0; else this.emptyAt = this.emptyAt || now; const h = this.R.players[this.R.host], T = [];
    if (!on) T.push(this.emptyAt + EMPTY_MS); else { if (h && !h.online) T.push((h.offAt || now) + HOST_MS); if (this.S && !this.S.over) T.push(now + 60e3); } if (T.length) await this.ctx.storage.setAlarm(Math.max(now + 500, Math.min(...T)));
  }
  async alarm() {
    if (!this.R) return; const now = Date.now(), on = this.socks().length, h = this.R.players[this.R.host];
    if (!on) { const last = Math.max(this.R.meta.createdAt, ...Object.values(this.R.players).map(p => p.offAt || 0)); if (now - last >= (Object.keys(this.R.players).length ? EMPTY_MS : 50e3) - 1000) return this.destroy(); this.emptyAt = last; }
    else if (h && !h.online && now - (h.offAt || 0) >= HOST_MS - 1000) { const n = this.nextHost(); if (n) { this.crown(n); this.push(true); this.lobby(); } }
    this.run(); await this.plan();
  }
  async destroy() { this.sent = {}; this.privSent = {}; this.lob = ''; this.emptyAt = 0; this.opts = null; clearTimeout(this.loop); this.loop = null; this.R = this.S = null; for (const w of this.ctx.getWebSockets()) try { w.close(4404, 'gone'); } catch (e) {} await this.env.LOBBY.get(this.env.LOBBY.idFromName('lobby')).remove(this.code); await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); }
}
