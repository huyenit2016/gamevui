// Cửa vào: kiểm nguồn gọi, danh sách phòng, chuyển WebSocket tới đúng phòng. Mỗi phòng là một Durable Object riêng (room.js).
import { DurableObject } from 'cloudflare:workers';
export { Room } from './room.js';

const allowed = (o, env) => String(env.ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean).includes(o);
const text = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, n);

export default {
  async fetch(q, env) {
    const u = new URL(q.url), o = q.headers.get('Origin') || '', head = { 'Cache-Control': 'no-store', 'Vary': 'Origin' };
    if (allowed(o, env)) { head['Access-Control-Allow-Origin'] = o; head['Access-Control-Allow-Headers'] = 'Content-Type'; }
    const json = (d, s) => Response.json(d, { status: s || 200, headers: head });
    if (q.method === 'OPTIONS') return new Response(null, { status: 204, headers: head });
    if (u.pathname === '/' || u.pathname === '/health') return json({ ok: true, game: 'masoi' });
    if (!allowed(o, env)) return json({ err: 'Trang này không được phép dùng máy chủ.' }, 403);
    const lobby = env.LOBBY.get(env.LOBBY.idFromName('lobby'));
    if (u.pathname === '/rooms' && q.method === 'GET') return json({ rooms: await lobby.list() });
    if (u.pathname === '/rooms' && q.method === 'POST') {
      let b = null; const raw = await q.text(); if (raw.length < 2000) try { b = JSON.parse(raw); } catch (e) {}
      const name = text(b && b.name, 16), room = text(b && b.room, 24) || 'Phòng của ' + name; if (!name) return json({ err: 'Thiếu tên người chơi.' }, 400);
      const code = await lobby.create(room, name, q.headers.get('CF-Connecting-IP') || ''); if (!code) return json({ err: 'Bạn tạo phòng quá nhanh hoặc máy chủ đã đầy phòng, thử lại sau ít phút.' }, 429);
      await env.ROOM.get(env.ROOM.idFromName(code)).init(code, room); return json({ code });
    }
    const m = u.pathname.match(/^\/ws\/(\d{4})$/);
    if (m && q.headers.get('Upgrade') === 'websocket') return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(q);
    return json({ err: 'Không có đường dẫn này.' }, 404);
  }
};

// Danh sách phòng đang mở + cấp mã phòng 4 số
export class Lobby extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.rate = new Map(); ctx.blockConcurrencyWhile(async () => { this.rooms = new Map(await ctx.storage.list()); }); }
  create(name, hostName, ip) {
    const now = Date.now(), h = (this.rate.get(ip) || []).filter(t => now - t < 600000); if (h.length >= 30 || this.rooms.size >= 2000) return null; // mỗi địa chỉ tối đa 30 phòng / 10 phút (nhà mạng hay cho nhiều người dùng chung IP)
    if (this.rate.size > 5000) this.rate.clear(); h.push(now); this.rate.set(ip, h); let code; do code = String(1000 + crypto.getRandomValues(new Uint32Array(1))[0] % 9000); while (this.rooms.has(code));
    this.put(code, { name, hostName, status: 'lobby', count: 0, at: now }); return code;
  }
  put(code, r) { this.rooms.set(code, r); this.ctx.storage.put(code, r); }
  update(code, d) { const r = this.rooms.get(code); if (r) this.put(code, { ...r, ...d, at: Date.now() }); }
  remove(code) { this.rooms.delete(code); this.ctx.storage.delete(code); }
  list() { return [...this.rooms].filter(([, r]) => r.count > 0).map(([code, r]) => ({ code, ...r })).sort((a, b) => (a.status === 'lobby' ? 0 : 1) - (b.status === 'lobby' ? 0 : 1) || b.at - a.at).slice(0, 60); }
}
