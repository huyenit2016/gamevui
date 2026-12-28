// Nối phòng chơi (mp-core.js) với máy chủ riêng bằng WebSocket. Máy chủ giữ toàn bộ trạng thái ván và tự làm quản trò; trình duyệt chỉ nhận
// phần công khai + phần riêng của chính mình. `db` ở đây là lớp giả dạng Firebase tối thiểu: lệnh ghi được đổi thành tin nhắn, máy chủ tự kiểm quyền.
(function () {
  const url = () => String(window.GV_MASOI_SERVER || '').replace(/\/+$/, '');
  // mã bí mật của máy này: máy chủ băm ra uid nên không ai mạo danh được; chỉ gửi trong tin nhắn đầu, không nằm trên URL
  const token = () => { let t = GV.store.get('srv_token', ''); if (!/^[0-9a-f]{48}$/.test(t)) { t = [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join(''); GV.store.set('srv_token', t); } return t; };
  const api = async (p, body, ms) => { const c = new AbortController(), k = setTimeout(() => c.abort(), ms || 10000); try { const r = await fetch(url() + p, body ? { method: 'POST', body: JSON.stringify(body), signal: c.signal } : { signal: c.signal }); const j = await r.json(); if (!r.ok) throw new Error(j.err || 'Máy chủ trả lỗi ' + r.status); return j; } finally { clearTimeout(k); } };
  const ERR = { 4404: 'Phòng không còn tồn tại.', 4409: 'Phòng đã đủ người.', 4400: 'Máy chủ từ chối kết nối.' };

  const M = GV.mpServer = { url, up: false,
    async ok() { if (!url()) return false; try { M.up = !!(await api('/health', null, 6000)).ok; } catch (e) { M.up = false; } if (!M.up && GV.toast) GV.toast('Máy chủ riêng chưa trả lời, tạm chơi qua Firebase.'); return M.up; },
    rooms: () => api('/rooms').then(r => r.rooms || []), create: (name, room) => api('/rooms', { name, room }).then(r => r.code), open };

  function open(code, name) {
    return new Promise((done, fail) => {
      const C = { uid: null, R: null, P: null, onNote: null, send, close }, L = { room: new Set(), priv: new Set(), voice: new Set() };
      let ws = null, ended = false, ready = false, tries = 0, seen = 0, vc = false, vn = 0, beat = null, again = null;
      const emit = (k, v) => [...L[k]].forEach(f => f({ val: () => v })), note = t => C.onNote && C.onNote(t);
      function send(m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); return Promise.resolve(); }
      function close() { ended = true; clearInterval(beat); clearTimeout(again); if (ws) ws.close(1000); }
      function link() {
        ws = new WebSocket(url().replace(/^http/, 'ws') + '/ws/' + code); const w = ws; seen = Date.now();
        w.onopen = () => w.send(JSON.stringify({ t: 'hi', token: token(), name }));
        w.onmessage = e => {
          seen = Date.now(); if (e.data === 'pong') return; const m = JSON.parse(e.data);
          if (m.t === 'full') { C.uid = m.uid; C.R = m.R; C.P = m.P; stamp(m.now); tries = 0; if (vc) send({ t: 'p', k: 'vc', v: true }); if (!ready) { ready = true; done(C); } else { note('Đã nối lại ✓'); emit('priv', C.P); emit('room', C.R); } }
          else if (m.t === 'r') { for (const k in m.d) if (m.d[k] === null) delete C.R[k]; else C.R[k] = m.d[k]; stamp(m.now); if (m.P !== undefined) C.P = m.P; emit('room', C.R); if (m.P !== undefined) emit('priv', C.P); }
          else if (m.t === 'priv') { C.P = m.P; emit('priv', C.P); } else if (m.t === 'note') note(m.m);
          else if (m.t === 'voice') emit('voice', { [m.from]: { ['v' + ++vn + '_' + Date.now()]: m.m } });
        };
        w.onclose = e => {
          if (w !== ws || ended) return; if (ERR[e.code]) { ended = true; clearInterval(beat); if (!ready) return fail(new Error(ERR[e.code])); C.R = null; return emit('room', null); }
          if (!ready && tries >= 2) { ended = true; clearInterval(beat); return fail(new Error('Không nối được máy chủ, thử lại sau.')); }
          if (ready) note('Mất kết nối, đang nối lại…'); again = setTimeout(link, Math.min(10000, 700 * 2 ** tries++));
        };
      }
      const stamp = now => { if (C.R && C.R.pub) C.R.pub._t = now; }; // đồng hồ đếm ngược tính theo giờ máy chủ
      beat = setInterval(() => { if (Date.now() - seen > 75000 && ws && ws.readyState === 1) { const o = ws, h = o.onclose; o.onclose = null; o.close(); h({ code: 0 }); } else if (ws && ws.readyState === 1) ws.send('ping'); }, 25000);

      const P = Promise.resolve(), me = () => C.uid;
      function write(s, v) { // s = đường dẫn trong phòng
        const [a, b, c, d] = s; if (a === 'players' && b === me()) { if (c === 'opts') return send({ t: 'opt', k: d, v }); if (c === 'vc') vc = !!v; if (c === 'ready' || c === 'vc' || c === 'sp') return send({ t: 'p', k: c, v: !!v }); }
        if (a === 'act' && b === me() && v) return send({ t: 'act', a: v.a }); if (a === 'bots') return send({ t: 'bot', d: v ? 1 : -1 }); if (a === 'history' && v === null) return send({ t: 'hist', r: b || null });
        return P; // tên, có mặt, thông báo hệ thống, danh sách phòng…: máy chủ tự lo
      }
      const ref = path => { const s = path.split('/').filter(Boolean), top = s[0] === 'mprooms' && s[1] === code, r = s.slice(2), kind = top ? (!r.length ? 'room' : r[0] === 'voice' && r[1] === me() ? 'voice' : '') : s[0] === 'mpprivate' ? 'priv' : '';
        const w = v => top ? write(r, v) : P;
        return { child: p => ref(path + '/' + p), set: w, remove: () => w(null), update: () => P, transaction: () => P, once: () => Promise.resolve({ val: () => null }), onDisconnect: () => ({ set: () => P, remove: () => P, update: () => P }),
          push: v => top && r[0] === 'chat' && !v.sys ? send({ t: 'chat', text: v.text }) : top && r[0] === 'voice' ? send({ t: 'voice', to: r[1], m: v }) : P,
          on: (_, f) => { if (kind) { L[kind].add(f); if (kind !== 'voice') setTimeout(() => L[kind].has(f) && f({ val: () => kind === 'room' ? C.R : C.P }), 0); } }, off: (_, f) => { if (kind) L[kind].delete(f); } }; };
      C.db = { ref: p => ref(p || '') }; link();
    });
  }
})();
