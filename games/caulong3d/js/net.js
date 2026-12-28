// Đấu online 1–1 qua Firebase, dùng lại nhánh phòng của GameVui (mprooms/mplobby, game 'caulong') nên không cần sửa Rules.
// Mỗi người chỉ ghi vào act/<uid> của mình: ev/<id> (sự kiện: đánh, ghi điểm…) và pos (vị trí).
const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Không tải được thư viện mạng')); document.head.appendChild(s); });
let F = null;
async function fb() {
  if (F) return F;
  if (!window.GV) window.GV = { store: { get(k, d) { try { const v = localStorage.getItem('gv_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('gv_' + k, JSON.stringify(v)); } catch (e) {} } } };
  if (!window.GV.fbInfo) { await load('../../js/firebase-config.js'); await load('../../js/fb.js'); }
  const i = GV.fbInfo(); try { const f = await i.timeout(i.fb()); return F = Object.assign({ explain: i.explain, timeout: i.timeout }, f); } catch (e) { throw new Error(i.explain(e)); }
}
export async function rooms(cb) { // danh sách phòng đang chờ (trực tiếp)
  const f = await fb(), q = f.db.ref('mplobby').orderByChild('at').startAt(Date.now() - 2 * 3600e3);
  const on = s => cb(Object.entries(s.val() || {}).filter(([c, r]) => r && r.game === 'caulong' && r.status === 'lobby' && r.count === 1 && /^\d{4}$/.test(c)).sort((a, b) => b[1].at - a[1].at).map(([code, r]) => ({ code, host: String(r.hostName || '').slice(0, 16), name: String(r.name || '').slice(0, 24) })));
  q.on('value', on); return () => q.off('value', on);
}
export async function createRoom(name, to) {
  const f = await fb(); for (let i = 0; i < 12; i++) {
    const code = String(1000 + Math.floor(Math.random() * 9000)), r = await f.timeout(f.db.ref(`mprooms/${code}/host`).transaction(c => c === null ? f.uid : undefined));
    if (!r.committed) continue;
    await f.timeout(f.db.ref(`mprooms/${code}/meta`).set({ game: 'caulong', name: 'Sân của ' + name, status: 'lobby', round: 1, to, createdAt: f.TS }));
    await f.db.ref(`mprooms/${code}/players/${f.uid}`).set({ name, online: true, at: Date.now() });
    await f.db.ref('mplobby/' + code).set({ game: 'caulong', name: 'Sân của ' + name, hostName: name, status: 'lobby', count: 1, at: f.TS }).catch(() => {});
    return session(f, code, true, to);
  }
  throw new Error('Không tạo được phòng, thử lại.');
}
export async function joinRoom(code, name) {
  const f = await fb(), meta = (await f.timeout(f.db.ref(`mprooms/${code}/meta`).once('value'))).val();
  if (!meta || meta.game !== 'caulong') throw new Error('Không tìm thấy phòng ' + code);
  const pl = (await f.db.ref(`mprooms/${code}/players`).once('value')).val() || {};
  if (!pl[f.uid] && Object.keys(pl).length >= 2) throw new Error('Phòng đã đủ 2 người.');
  const host = (await f.db.ref(`mprooms/${code}/host`).once('value')).val(); if (host === f.uid) throw new Error('Đây là phòng của chính bạn (mở ở máy khác để vào).');
  await f.db.ref(`mprooms/${code}/act/${f.uid}`).remove().catch(() => {});
  await f.timeout(f.db.ref(`mprooms/${code}/players/${f.uid}`).set({ name, online: true, at: Date.now() }));
  return session(f, code, false, [11, 21].includes(meta.to) ? meta.to : 11);
}
function session(f, code, isHost, to) {
  const ref = f.db.ref('mprooms/' + code), me = ref.child('players/' + f.uid);
  const s = { code, isHost, me: isHost ? 0 : 1, to, opp: null, onEvent: null, onPos: null, onOpp: null, closed: false };
  let oppId = null, evRef = null, posRef = null, n = 0;
  const onPos = x => { const v = x.val(); if (v && s.onPos) s.onPos(v); }, onEv = x => { const v = x.val(); if (v && s.onEvent) s.onEvent(v); };
  const unwatch = () => { if (evRef) { evRef.off('child_added', onEv); posRef.off('value', onPos); evRef = posRef = null; } };
  const players = x => {
    const v = x.val() || {}; if (s.closed) return;
    const other = Object.entries(v).find(([id]) => id !== f.uid);
    if (!v[f.uid] && !other) { s.closed = true; s.onOpp && s.onOpp(null, true); return; }
    const id = other ? other[0] : null;
    if (id !== oppId) { unwatch(); oppId = id; if (id) { evRef = ref.child(`act/${id}/ev`); posRef = ref.child(`act/${id}/pos`); evRef.on('child_added', onEv); posRef.on('value', onPos); } }
    s.opp = other ? { name: String(other[1].name || 'Đối thủ').slice(0, 16), online: other[1].online !== false } : null;
    if (isHost) f.db.ref('mplobby/' + code).update({ count: other ? 2 : 1, status: other ? 'playing' : 'lobby', at: f.TS }).catch(() => {});
    s.onOpp && s.onOpp(s.opp, false);
  };
  me.child('online').onDisconnect().set(false);
  // người khách: phòng bị chủ xoá thì không còn host
  const hostRef = ref.child('host'), onHost = x => { if (!x.val() && !s.closed) { s.closed = true; s.onOpp && s.onOpp(null, true); } };
  s.watch = () => { ref.child('players').on('value', players); if (!isHost) hostRef.on('value', onHost); }; // gọi sau khi đã gắn onOpp/onEvent
  s.send = ev => { if (!s.closed) ref.child(`act/${f.uid}/ev`).push(Object.assign({ n: ++n }, ev)).catch(() => {}); };
  s.pos = p => { if (!s.closed) ref.child(`act/${f.uid}/pos`).set(p).catch(() => {}); };
  s.uid = f.uid; s.oppId = () => oppId;
  s.leave = async () => {
    if (s.left) return; s.left = true; s.closed = true; unwatch(); ref.child('players').off('value', players); hostRef.off('value', onHost);
    try { if (isHost) await f.db.ref().update({ [`mprooms/${code}`]: null, [`mplobby/${code}`]: null }); else { await ref.child('act/' + f.uid).remove(); await me.remove(); } } catch (e) {}
  };
  return s;
}
