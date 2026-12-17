import { probe, envelope, autoThreshold, findSilences, mergeIntervals, subtractIntervals, keepRanges } from './silence.js';
import { parseSubs } from './srt.js';
import { drawFrame, FONTS } from './compose.js';
import { exportClips } from './export.js';
import { makeZip } from '../../videosplit/js/zip.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (s) => { s = Math.max(0, s); const m = Math.floor(s / 60), x = s - m * 60; return `${m}:${x < 10 ? '0' : ''}${x.toFixed(1)}`; };
const fmtI = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let toastT = 0;
function toast(m, err) { const t = $('#toast'); t.textContent = m; t.className = 'toast show' + (err ? ' err' : ''); clearTimeout(toastT); toastT = setTimeout(() => (t.className = 'toast'), 3200); }
function log(m, err) { const l = $('#log'), d = document.createElement('div'); if (err) d.className = 'err'; const n = new Date(); d.textContent = `${n.toTimeString().slice(0, 8)}  ${m}`; l.appendChild(d); l.scrollTop = l.scrollHeight; while (l.children.length > 80) l.firstChild.remove(); }

// ------------------------------------------------------------------ cài đặt
const KEY = 'talkcut_v1';
const DEF = {
  mode: 'talk', cutOn: true, auto: true, thr: -40, minSil: 0.4, padB: 0.08, padA: 0.15,
  capOn: true, font: 'Baloo 2', font2: 'Patrick Hand', size: 0.058, weight: 800, color: '#ffffff', color2: '#ffe14d', stroke: '#000000', strokeW: 0.14, y: 0.74, emScale: 1.15,
  aspect: '9:16', fit: 'blur', quality: 720, speed: 1, merge: false,
};
const MODES = { talk: { cutOn: true, capOn: true, merge: false }, review: { cutOn: true, capOn: true, merge: true }, vlog: { cutOn: false, capOn: false, merge: true } };
let S = { ...DEF };
try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && typeof o === 'object') for (const k of Object.keys(DEF)) if (k in o && typeof o[k] === typeof DEF[k]) S[k] = o[k]; } catch (_) {}
const saveS = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (_) {} };
const CUTK = new Set(['cutOn', 'auto', 'thr', 'minSil', 'padB', 'padA', 'speed']);
const FONTOPT = FONTS.map(([v, l]) => [v, l]);
const SPEC = [
  { h: 'Cắt khoảng lặng' },
  { k: 'cutOn', t: 'sw', l: 'Cắt chỗ im lặng' },
  { k: 'auto', t: 'sw', l: 'Tự chọn ngưỡng (khuyên dùng)', sub: 1, dep: 'cutOn' },
  { k: 'thr', t: 'range', l: 'Ngưỡng im lặng (dB)', min: -60, max: -15, step: 1, sub: 1, dep: ['cutOn', '!auto'], u: ' dB' },
  { k: 'minSil', t: 'num', l: 'Im lặng từ (giây)', min: 0.1, max: 5, step: 0.05, sub: 1, dep: 'cutOn' },
  { k: 'padB', t: 'num', l: 'Chừa trước khi nói', min: 0, max: 1, step: 0.01, sub: 1, dep: 'cutOn' },
  { k: 'padA', t: 'num', l: 'Chừa sau khi nói', min: 0, max: 1, step: 0.01, sub: 1, dep: 'cutOn' },
  { h: 'Phụ đề' },
  { k: 'capOn', t: 'sw', l: 'Hiện phụ đề (từ file .srt/.vtt)' },
  { k: 'font', t: 'sel', l: 'Font 1', opts: FONTOPT, sub: 1, dep: 'capOn' },
  { k: 'font2', t: 'sel', l: 'Font 2 (từ *nhấn*)', opts: FONTOPT, sub: 1, dep: 'capOn' },
  { k: 'size', t: 'range', l: 'Cỡ chữ', min: 0.03, max: 0.1, step: 0.002, sub: 1, dep: 'capOn' },
  { k: 'y', t: 'range', l: 'Vị trí dọc', min: 0.15, max: 0.92, step: 0.01, sub: 1, dep: 'capOn' },
  { k: 'color', t: 'color', l: 'Màu chữ', sub: 1, dep: 'capOn' },
  { k: 'color2', t: 'color', l: 'Màu từ nhấn', sub: 1, dep: 'capOn' },
  { k: 'strokeW', t: 'range', l: 'Viền chữ', min: 0, max: 0.3, step: 0.01, sub: 1, dep: 'capOn' },
  { h: 'Hình ảnh' },
  { k: 'aspect', t: 'sel', l: 'Khung hình', opts: [['9:16', '9:16 dọc (TikTok, Reels)'], ['16:9', '16:9 ngang'], ['1:1', '1:1 vuông'], ['4:5', '4:5 (Facebook)']] },
  { k: 'fit', t: 'sel', l: 'Video lệch khung', opts: [['blur', 'Giữ đủ hình, nền mờ'], ['contain', 'Giữ đủ hình, nền đen'], ['fill', 'Lấp đầy, cắt mép']] },
  { k: 'quality', t: 'sel', l: 'Chất lượng', num: 1, opts: [[720, '720p (nhanh)'], [1080, '1080p (nét hơn)']] },
  { k: 'speed', t: 'num', l: 'Tốc độ', min: 0.8, max: 1.5, step: 0.05 },
  { h: 'Xuất' },
  { k: 'merge', t: 'sw', l: 'Ghép các video đã chọn thành 1' },
];
function buildSettings() {
  $('#settings').innerHTML = SPEC.map((r) => {
    if (r.h) return `<h4>${r.h}</h4>`;
    const v = S[r.k], id = 's_' + r.k;
    let c = '';
    if (r.t === 'sw') c = `<input type="checkbox" class="sw" id="${id}" ${v ? 'checked' : ''}>`;
    else if (r.t === 'range') c = `<input type="range" id="${id}" min="${r.min}" max="${r.max}" step="${r.step}" value="${v}"><output class="mono" style="min-width:42px;text-align:right;font-size:12px;color:var(--mut)"></output>`;
    else if (r.t === 'num') c = `<input type="number" id="${id}" min="${r.min}" max="${r.max}" step="${r.step}" value="${v}">`;
    else if (r.t === 'color') c = `<input type="color" id="${id}" value="${esc(v)}">`;
    else if (r.t === 'sel') c = `<select id="${id}">${r.opts.map(([k, l]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    return `<div class="row ${r.sub ? 'sub' : ''}" data-k="${r.k}"><label for="${id}">${r.l}</label>${c}</div>`;
  }).join('') + '<p class="note">Phụ đề: kéo thả file .srt/.vtt cùng tên với video, hoặc nhập trong “Chỉnh sửa video”. Gõ <code>*từ*</code> để nhấn từ đó. Chưa có tự nghe-chép phụ đề.</p>';
  refreshDeps();
}
function refreshDeps() {
  for (const r of SPEC) {
    if (!r.k) continue;
    const el = document.querySelector(`.row[data-k="${r.k}"]`); if (!el) continue;
    const deps = [].concat(r.dep || []), off = deps.some((d) => (d[0] === '!' ? S[d.slice(1)] : !S[d]));
    el.classList.toggle('dis', off);
    const o = el.querySelector('output'); if (o) { const rr = r; o.textContent = (rr.k === 'size' || rr.k === 'strokeW' || rr.k === 'y') ? Math.round(S[rr.k] * 100) + '%' : S[rr.k] + (rr.u || ''); }
  }
}
$('#settings').addEventListener('input', (e) => {
  const el = e.target.closest('[id^="s_"]'); if (!el) return;
  const k = el.id.slice(2), r = SPEC.find((x) => x.k === k);
  let v = el.type === 'checkbox' ? el.checked : el.type === 'range' || el.type === 'number' ? parseFloat(el.value) : el.value;
  if (r.num) v = Number(v);
  if (typeof v === 'number' && isNaN(v)) return;
  if (r.t === 'num') v = clamp(v, r.min, r.max);
  S[k] = v; saveS(); refreshDeps();
  if (k === 'cutOn' || k === 'merge') markCustom();
  if (CUTK.has(k)) items.forEach(recompute);
  afterChange();
});
function markCustom() { S.mode = ''; document.querySelectorAll('.mode').forEach((b) => b.classList.remove('on')); }
$('#modes').addEventListener('click', (e) => {
  const b = e.target.closest('.mode'); if (!b) return;
  Object.assign(S, MODES[b.dataset.mode], { mode: b.dataset.mode }); saveS(); buildSettings();
  document.querySelectorAll('.mode').forEach((x) => x.classList.toggle('on', x === b));
  items.forEach(recompute); afterChange();
});
document.querySelectorAll('.mode').forEach((x) => x.classList.toggle('on', x.dataset.mode === S.mode));

const ASPECT = { '9:16': [9, 16], '16:9': [16, 9], '1:1': [1, 1], '4:5': [4, 5] };
function dims() { const [a, b] = ASPECT[S.aspect] || ASPECT['9:16'], sh = S.quality, k = sh / Math.min(a, b); return { W: Math.round((a * k) / 2) * 2, H: Math.round((b * k) / 2) * 2 }; }
const capStyle = () => ({ font: S.font, font2: S.font2, size: S.size, weight: S.weight, emScale: S.emScale, color: S.color, color2: S.color2, stroke: S.stroke, strokeW: S.strokeW, y: S.y });

// ------------------------------------------------------------------ video + phân tích
let items = [], nextId = 1, active = null, queue = Promise.resolve();
const baseName = (n) => n.replace(/\.[^.]+$/, '');
const isVideo = (f) => (f.type || '').startsWith('video/') || /\.(mp4|mov|m4v|webm|mkv)$/i.test(f.name);
const isSub = (f) => /\.(srt|vtt)$/i.test(f.name);

async function addFiles(list) {
  const files = [...list], subs = files.filter(isSub), vids = files.filter(isVideo);
  if (!vids.length) { if (subs.length) toast('Hãy thả cả video cùng file phụ đề'); else toast('Không có file video nào hợp lệ', true); return; }
  for (const f of vids) {
    const it = { id: nextId++, file: f, name: f.name, url: URL.createObjectURL(f), status: 'wait', pct: 0, sel: true, dur: 0, w: 0, h: 0, env: null, adds: [], keeps: [], captions: [], texts: [], cuts: [], keepR: [], outDur: 0, out: null };
    const sf = subs.find((s) => baseName(s.name).toLowerCase() === baseName(f.name).toLowerCase());
    if (sf) { try { it.captions = parseSubs(await sf.text()); log(`${f.name}: nạp ${it.captions.length} dòng phụ đề từ ${sf.name}`); } catch (_) {} }
    items.push(it);
    queue = queue.then(() => analyze(it)).catch(() => {});
  }
  if (!active) setActive(items[0]);
  render();
}
async function analyze(it) {
  it.status = 'ana'; render();
  try {
    const info = await probe(it.file);
    it.dur = info.dur; it.w = info.w; it.h = info.h; it.hasAudio = info.hasAudio;
    log(`${it.name}: ${fmtI(it.dur)} · ${it.w}×${it.h}${it.hasAudio ? '' : ' · KHÔNG có tiếng (không cắt lặng được)'}`);
    it.env = await envelope(info, (p) => { it.pct = p; updRow(it); }, () => !items.includes(it));
    try { info.input.dispose && info.input.dispose(); } catch (_) {}
    it.thrAuto = autoThreshold(it.env);
    it.status = 'ready'; recompute(it);
    log(`${it.name}: cắt ${it.cuts.length} chỗ, ${fmtI(it.dur)} → ${fmtI(it.outDur)}`);
  } catch (e) {
    if (e.message === 'cancel') return;
    it.status = 'err'; it.err = e.message; log(`${it.name}: lỗi ${e.message}`, true);
  }
  render(); if (active === it) setActive(it, true);
}
function params(it) { return { thr: S.auto ? (it.thrAuto ?? -40) : S.thr, minSil: S.minSil, padB: S.padB, padA: S.padA }; }
export function recompute(it) {
  if (!it.dur) return;
  it.auto = S.cutOn && it.env && it.hasAudio ? findSilences(it.env, it.dur, params(it)) : [];
  it.cuts = subtractIntervals(mergeIntervals([...it.auto, ...it.adds]), it.keeps);
  it.keepR = keepRanges(it.dur, it.cuts);
  it.outDur = it.keepR.reduce((a, r) => a + (r.b - r.a), 0) / S.speed;
}
const readyItems = () => items.filter((i) => i.sel && (i.status === 'ready' || i.status === 'done' || i.status === 'err' && i.dur));

// ------------------------------------------------------------------ danh sách
function chipOf(it) {
  if (it.status === 'wait') return ['Chờ', ''];
  if (it.status === 'ana') return [`Phân tích ${Math.round(it.pct * 100)}%`, 'work'];
  if (it.status === 'exp') return [`Đang xuất ${Math.round(it.pct * 100)}%`, 'work'];
  if (it.status === 'done') return ['Đã xuất', 'ok'];
  if (it.status === 'err') return ['Lỗi', 'bad'];
  return ['Sẵn sàng', 'ok'];
}
function rowHtml(it) {
  const [c, cl] = chipOf(it);
  const meta = it.dur ? `${fmtI(it.dur)} → ${fmtI(it.outDur)}${it.cuts.length ? `, cắt ${it.cuts.length} chỗ` : ''} · ${it.w}×${it.h}${it.captions.length ? ` · ${it.captions.length} phụ đề` : ''}` : (it.err ? esc(it.err) : 'Đang đọc…');
  return `<div class="it ${it === active ? 'act' : ''}" data-id="${it.id}"><input type="checkbox" ${it.sel ? 'checked' : ''} data-sel aria-label="Chọn"><div class="nm"><b title="${esc(it.name)}">${esc(it.name)}</b><small>${meta}</small></div><span class="chip ${cl}" data-chip>${c}</span><div class="acts">${it.out ? `<a class="ibtn" href="${it.out.url}" download="${esc(it.out.name)}" title="Tải video đã xuất" aria-label="Tải">⬇</a>` : ''}<button class="ibtn" data-edit title="Chỉnh sửa" aria-label="Chỉnh sửa">✎</button><button class="ibtn" data-rm title="Bỏ video này" aria-label="Bỏ">✕</button></div></div>`;
}
function render() {
  $('#list').innerHTML = items.map(rowHtml).join('');
  $('#empty').hidden = items.length > 0;
  const sel = items.filter((i) => i.sel).length;
  $('#selinfo').textContent = `${sel}/${items.length} video được chọn`;
  $('#selall').checked = items.length > 0 && sel === items.length;
  afterChange(true);
}
function updRow(it) { const r = document.querySelector(`.it[data-id="${it.id}"] [data-chip]`); if (r) { const [c, cl] = chipOf(it); r.textContent = c; r.className = 'chip ' + cl; } }
$('#list').addEventListener('click', (e) => {
  const row = e.target.closest('.it'); if (!row) return;
  const it = items.find((x) => x.id === +row.dataset.id); if (!it) return;
  if (e.target.closest('[data-sel]')) { it.sel = e.target.checked; render(); return; }
  if (e.target.closest('[data-rm]')) { removeItem(it); return; }
  if (e.target.closest('a')) return;
  setActive(it); render();
  if (e.target.closest('[data-edit]')) openEditor(it);
});
$('#list').addEventListener('dblclick', (e) => { const row = e.target.closest('.it'); if (row && !e.target.closest('input,button,a')) { const it = items.find((x) => x.id === +row.dataset.id); if (it && it.dur) openEditor(it); } });
function removeItem(it) {
  items = items.filter((x) => x !== it); try { URL.revokeObjectURL(it.url); if (it.out) URL.revokeObjectURL(it.out.url); } catch (_) {}
  if (active === it) setActive(items[0] || null);
  render();
}
$('#selall').onchange = (e) => { items.forEach((i) => (i.sel = e.target.checked)); render(); };
$('#del').onclick = () => { items.filter((i) => i.sel).forEach(removeItem); };
$('#add').onclick = () => $('#fin').click();
$('#fin').onchange = (e) => { addFiles(e.target.files); e.target.value = ''; };
const mid = $('#drop');
mid.addEventListener('dragover', (e) => { e.preventDefault(); mid.classList.add('drag'); });
mid.addEventListener('dragleave', () => mid.classList.remove('drag'));
mid.addEventListener('drop', (e) => { e.preventDefault(); mid.classList.remove('drag'); addFiles(e.dataTransfer.files); });

// ------------------------------------------------------------------ trình phát (dùng cho xem trước và trình chỉnh sửa)
class Player {
  constructor(cv, max) {
    this.cv = cv; this.ctx = cv.getContext('2d'); this.max = max; this.item = null; this.playing = false; this.onTick = null;
    const v = (this.v = document.createElement('video')); v.playsInline = true; v.preload = 'auto';
    v.addEventListener('seeked', () => this.draw()); v.addEventListener('loadeddata', () => this.draw()); v.addEventListener('ended', () => this.pause());
  }
  resize() { const { W, H } = dims(), k = Math.min(1, this.max / Math.max(W, H)); const w = Math.round(W * k), h = Math.round(H * k); if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; } }
  setItem(it) {
    if (it !== this.item) {
      this.pause(); this.item = it;
      if (it) { this.v.src = it.url; this.v.load(); this.v.addEventListener('loadedmetadata', () => { const r = it.keepR[0]; this.v.currentTime = r ? r.a : 0; }, { once: true }); }
      else this.v.removeAttribute('src');
    }
    this.resize(); this.draw(); this.onTick && this.onTick();
  }
  get t() { return this.v.currentTime; }
  outAt(t) { const it = this.item; if (!it) return 0; let cut = 0; for (const c of it.cuts) { if (c.s >= t) break; cut += Math.min(t, c.e) - c.s; } return (t - cut) / S.speed; }
  srcAtOut(o) { const it = this.item; let rem = o * S.speed; for (const r of it.keepR) { const l = r.b - r.a; if (rem <= l) return r.a + rem; rem -= l; } return it.dur; }
  draw() {
    const it = this.item, v = this.v, ready = it && v.readyState >= 2, t = v.currentTime, o = it ? this.outAt(t) : 0;
    const cap = it && S.capOn ? it.captions.find((c) => t >= c.s && t < c.e) : null;
    const texts = it ? it.texts.filter((x) => o >= x.start && o < x.end) : [];
    drawFrame(this.ctx, this.cv.width, this.cv.height, ready ? v : null, v.videoWidth, v.videoHeight, { fit: S.fit, caption: cap, style: capStyle(), texts });
  }
  play() {
    const it = this.item; if (!it || !it.dur) return;
    if (this.v.currentTime >= it.dur - 0.05) this.v.currentTime = it.keepR[0] ? it.keepR[0].a : 0;
    this.v.playbackRate = S.speed; this.v.play().catch(() => {}); this.playing = true;
    const tick = () => {
      if (!this.playing) return;
      const t = this.v.currentTime;
      for (const c of it.cuts) if (t >= c.s - 0.003 && t < c.e - 0.003) { if (c.e >= it.dur - 0.03) { this.pause(); return; } this.v.currentTime = c.e; break; }
      this.draw(); this.onTick && this.onTick(); requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick); this.onTick && this.onTick();
  }
  pause() { this.playing = false; this.v.pause(); this.onTick && this.onTick(); }
  toggle() { this.playing ? this.pause() : this.play(); }
  seek(t) { this.v.currentTime = clamp(t, 0, this.item ? this.item.dur : 0); }
}
const P1 = new Player($('#pv'), 460), P2 = new Player($('#epv'), 760);
function setActive(it, force) { active = it; if (it && it.dur) P1.setItem(it); else if (!it) P1.setItem(null); if (force) P1.setItem(it); $('#edit').disabled = !(it && it.dur); }
P1.onTick = () => { const it = P1.item; $('#ptime').textContent = it ? `${fmtI(P1.outAt(P1.t))} / ${fmtI(it.outDur)}` : '0:00 / 0:00'; $('#pplay').textContent = P1.playing ? '❚❚' : '▶'; };
$('#pplay').onclick = () => P1.toggle();
P1.v.addEventListener('seeked', () => P1.onTick());

// ------------------------------------------------------------------ xuất
let running = false, cancelled = false, results = [];
function afterChange(silent) {
  P1.resize(); P1.draw(); P1.onTick();
  const r = readyItems(), n = S.merge ? (r.length ? 1 : 0) : r.length;
  $('#export').textContent = `Xuất ${n} video`; $('#export').disabled = running || n === 0;
  if (!running) { $('#bartext').textContent = !items.length ? 'Thêm video để bắt đầu' : items.some((i) => i.status === 'ana' || i.status === 'wait') ? 'Đang phân tích âm thanh…' : n ? `${r.length} video sẵn sàng${S.merge ? ', sẽ ghép thành 1' : ''}` : 'Chưa chọn video nào'; }
  $('#zip').hidden = results.length < 2;
  if (!silent) document.querySelectorAll('.it').forEach((row) => { const it = items.find((x) => x.id === +row.dataset.id); if (it) { const s = row.querySelector('small'); if (s) s.innerHTML = rowHtml(it).match(/<small>(.*?)<\/small>/)[1]; } });
}
function jobOf(its) {
  return its.map((it) => ({ file: it.file, ranges: it.keepR, captions: it.captions, texts: it.texts }));
}
$('#export').onclick = async () => {
  if (running) return;
  const sel = readyItems(); if (!sel.length) return;
  const empty = sel.find((i) => !i.keepR.length); if (empty) { toast(`“${empty.name}” bị cắt hết, hãy chỉnh lại ngưỡng`, true); return; }
  running = true; cancelled = false; $('#export').disabled = true; $('#cancel').hidden = false; P1.pause();
  const { W, H } = dims(), jobs = S.merge ? [sel] : sel.map((i) => [i]), t0 = performance.now();
  const cfg = { W, H, fps: 30, fit: S.fit, capOn: S.capOn, capStyle: capStyle(), speed: S.speed, quality: S.quality };
  results = [];
  try {
    for (let j = 0; j < jobs.length; j++) {
      const its = jobs[j]; its.forEach((i) => { i.status = 'exp'; i.pct = 0; }); render();
      const label = its.length > 1 ? `ghép ${its.length} video` : its[0].name;
      log(`Bắt đầu xuất ${label} (${W}×${H})`);
      let r;
      try {
        r = await exportClips(jobOf(its), cfg, (p) => {
          its.forEach((i) => { i.pct = p; updRow(i); });
          $('#barfill').style.width = ((j + p) / jobs.length * 100).toFixed(1) + '%';
          $('#bartext').textContent = `Đang xuất ${j + 1}/${jobs.length}: ${label} · ${Math.round(p * 100)}%`;
        }, () => cancelled);
      } catch (e) {
        its.forEach((i) => (i.status = 'ready'));
        if (e.message === 'cancel') { log('Đã huỷ'); break; }
        its.forEach((i) => { i.status = 'err'; i.err = e.message; }); log(`Lỗi khi xuất ${label}: ${e.message}`, true); continue;
      }
      const name = (its.length > 1 ? 'ghep-' + its.length + '-video' : baseName(its[0].name)) + '_cat.' + r.ext;
      const out = { url: URL.createObjectURL(r.blob), name, blob: r.blob };
      its.forEach((i) => { if (i.out) URL.revokeObjectURL(i.out.url); i.status = 'done'; i.out = out; });
      results.push(out);
      log(`Xong ${label}: ${fmtI(r.seconds)} · ${(r.blob.size / 1e6).toFixed(1)} MB`);
    }
    if (!cancelled) { $('#bartext').textContent = `Đã xuất ${results.length} video trong ${fmtI((performance.now() - t0) / 1000)}`; toast('Xuất xong! Bấm ⬇ ở từng video để tải'); }
  } finally { running = false; $('#cancel').hidden = true; if (cancelled) $('#barfill').style.width = '0%'; render(); }
};
$('#cancel').onclick = () => { cancelled = true; };
$('#zip').onclick = async () => {
  const names = new Set(), files = results.map((r) => { let n = r.name, k = 1; while (names.has(n)) n = r.name.replace(/(\.[^.]+)$/, `_${++k}$1`); names.add(n); return { name: n, blob: r.blob }; });
  const z = await makeZip(files), a = document.createElement('a'); a.href = URL.createObjectURL(z); a.download = 'video-da-cat.zip'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 8000);
};

// ------------------------------------------------------------------ trình chỉnh sửa
const ed = $('#editor');
let eit = null;
function openEditor(it) {
  if (!it || !it.dur) return;
  eit = it; ed.hidden = false; document.body.style.overflow = 'hidden'; P1.pause();
  $('#etitle').textContent = it.name; P2.setItem(it); renderCaps(); renderHooks(); drawTL(); P2.onTick();
}
function closeEditor() { P2.pause(); ed.hidden = true; document.body.style.overflow = ''; eit = null; P1.setItem(active, true); render(); }
$('#edit').onclick = () => openEditor(active); $('#eclose').onclick = closeEditor;
document.addEventListener('keydown', (e) => { if (!ed.hidden) { if (e.key === 'Escape') closeEditor(); else if (e.key === ' ' && !e.target.closest('input,textarea,select,button')) { e.preventDefault(); P2.toggle(); } } });
$('#eplay').onclick = () => P2.toggle();
let curCap = -1;
P2.onTick = () => {
  const it = eit; if (!it) return;
  $('#etime').textContent = `${fmt(P2.outAt(P2.t))} / ${fmt(it.outDur)}`; $('#eplay').textContent = P2.playing ? '❚❚' : '▶';
  $('#esum').textContent = `${fmtI(it.dur)} → ${fmtI(it.outDur)} · cắt ${it.cuts.length} chỗ`;
  const i = it.captions.findIndex((c) => P2.t >= c.s && P2.t < c.e);
  if (i !== curCap) { curCap = i; document.querySelectorAll('#caps .cr').forEach((r, k) => r.classList.toggle('cur', k === i)); const r = document.querySelectorAll('#caps .cr')[i]; if (r && P2.playing) r.scrollIntoView({ block: 'nearest' }); }
  drawTL();
};
function refreshEditor() { recompute(eit); P2.draw(); P2.onTick(); renderHooks(false); render(); }

function renderCaps() {
  const it = eit; if (!it) return;
  $('#caps').innerHTML = it.captions.length ? it.captions.map((c, i) => `<div class="cr" data-i="${i}"><button class="ibtn" data-go title="Tới đây" aria-label="Tới đây">▶</button><input type="number" step="0.1" min="0" value="${c.s.toFixed(2)}" data-f="s" aria-label="Bắt đầu"><input type="number" step="0.1" min="0" value="${c.e.toFixed(2)}" data-f="e" aria-label="Kết thúc"><input type="text" class="field" maxlength="300" value="${esc(c.text)}" data-f="text" aria-label="Nội dung"><button class="ibtn" data-x title="Xoá" aria-label="Xoá">✕</button></div>`).join('') : '<p class="hint">Chưa có phụ đề. Bấm “Nhập .srt/.vtt” hoặc “+ Thêm”.</p>';
  curCap = -1;
}
$('#caps').addEventListener('input', (e) => { const row = e.target.closest('.cr'); if (!row) return; const c = eit.captions[+row.dataset.i], f = e.target.dataset.f; if (!f) return; if (f === 'text') c.text = e.target.value; else { const v = parseFloat(e.target.value); if (!isNaN(v)) c[f] = Math.max(0, v); } P2.draw(); });
$('#caps').addEventListener('change', (e) => { if (e.target.dataset.f === 's' || e.target.dataset.f === 'e') { eit.captions.sort((a, b) => a.s - b.s); renderCaps(); P2.onTick(); } });
$('#caps').addEventListener('click', (e) => { const row = e.target.closest('.cr'); if (!row) return; const i = +row.dataset.i; if (e.target.closest('[data-go]')) { P2.seek(eit.captions[i].s + 0.01); P2.onTick(); } else if (e.target.closest('[data-x]')) { eit.captions.splice(i, 1); renderCaps(); P2.draw(); } });
$('#capadd').onclick = () => { const t = P2.t; eit.captions.push({ s: t, e: Math.min(eit.dur, t + 2), text: 'Phụ đề mới' }); eit.captions.sort((a, b) => a.s - b.s); renderCaps(); P2.draw(); };
$('#capfile').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const c = parseSubs(await f.text()); if (!c.length) throw new Error('empty'); eit.captions = c; renderCaps(); P2.draw(); toast(`Đã nạp ${c.length} dòng phụ đề`); } catch (_) { toast('Không đọc được phụ đề (cần .srt hoặc .vtt)', true); } };

function renderHooks(rebuild = true) {
  const it = eit; if (!it) return;
  if (!rebuild) return;
  $('#hooks').innerHTML = it.texts.length ? it.texts.map((t, i) => `<div class="hk" data-i="${i}"><textarea maxlength="120" data-f="text" aria-label="Nội dung">${esc(t.text)}</textarea><div class="r2">Từ <input type="number" step="0.1" min="0" value="${t.start}" data-f="start"> đến <input type="number" step="0.1" min="0" value="${t.end}" data-f="end"> giây <button class="ibtn" data-x style="margin-left:auto" aria-label="Xoá">✕</button></div><div class="r2">Cỡ <input type="range" min="0.03" max="0.16" step="0.005" value="${t.size}" data-f="size"> Dọc <input type="range" min="0.05" max="0.95" step="0.01" value="${t.y}" data-f="y"> <input type="color" value="${esc(t.color)}" data-f="color"></div></div>`).join('') : '<p class="hint">Chưa có text hook. Bấm “+ Thêm text”.</p>';
}
$('#hooks').addEventListener('input', (e) => { const row = e.target.closest('.hk'); if (!row || !e.target.dataset.f) return; const t = eit.texts[+row.dataset.i], f = e.target.dataset.f; t[f] = f === 'text' || f === 'color' ? e.target.value : parseFloat(e.target.value); P2.draw(); });
$('#hooks').addEventListener('click', (e) => { if (e.target.closest('[data-x]')) { eit.texts.splice(+e.target.closest('.hk').dataset.i, 1); renderHooks(); P2.draw(); } });
$('#hookadd').onclick = () => { const o = P2.outAt(P2.t); eit.texts.push({ text: 'Hook của bạn', start: +o.toFixed(1), end: +Math.min(eit.outDur, o + 3).toFixed(1), x: 0.5, y: 0.2, size: 0.085, color: '#ffffff', stroke: '#000000', font: 'Baloo 2' }); renderHooks(); P2.draw(); };

// đường thời gian: sóng âm + vùng cắt
const tl = $('#tl'), tg = tl.getContext('2d'); let tlCache = null, drag = null;
function drawTL() {
  const it = eit; if (!it || ed.hidden) return;
  const w = tl.clientWidth || 600, h = 120; if (tl.width !== w) tl.width = w; tl.height = h;
  tg.clearRect(0, 0, w, h); tg.fillStyle = '#fff'; tg.fillRect(0, 0, w, h);
  const X = (t) => (t / it.dur) * w;
  if (!tlCache || tlCache.w !== w || tlCache.id !== it.id) {
    const cols = new Float32Array(w); const n = it.env ? it.env.length : 0;
    for (let x = 0; x < w; x++) { const a = Math.floor((x / w) * (it.dur / 0.01)), b = Math.max(a + 1, Math.floor(((x + 1) / w) * (it.dur / 0.01))); let m = -100; for (let i = a; i < b && i < n; i++) if (it.env[i] > m) m = it.env[i]; cols[x] = clamp((m + 60) / 60, 0, 1); }
    tlCache = { w, id: it.id, cols };
  }
  tg.fillStyle = '#d9427f'; for (let x = 0; x < w; x++) { const v = tlCache.cols[x] * 80; tg.fillRect(x, 20 + (80 - v) / 2 + 10, 1, Math.max(1, v)); }
  for (const c of it.cuts) { tg.fillStyle = 'rgba(196,40,60,.30)'; tg.fillRect(X(c.s), 18, Math.max(1, X(c.e) - X(c.s)), h - 18); tg.fillStyle = '#c4283c'; tg.fillRect(X(c.s), 18, Math.max(1, X(c.e) - X(c.s)), 4); }
  tg.setLineDash([4, 3]); tg.strokeStyle = '#1a8d57'; tg.lineWidth = 2; for (const k of it.keeps) tg.strokeRect(X(k.s) + 1, 24, Math.max(2, X(k.e) - X(k.s) - 2), h - 30); tg.setLineDash([]);
  if (drag && drag.moved) { tg.fillStyle = 'rgba(30,90,200,.25)'; tg.fillRect(Math.min(drag.x0, drag.x1), 18, Math.abs(drag.x1 - drag.x0), h - 18); }
  tg.fillStyle = '#8a5a6e'; tg.font = '10px Roboto, sans-serif'; const step = it.dur > 120 ? 30 : it.dur > 40 ? 10 : 5; for (let t = 0; t < it.dur; t += step) { tg.fillRect(X(t), 0, 1, 8); tg.fillText(fmtI(t), X(t) + 3, 12); }
  tg.fillStyle = '#3a1626'; tg.fillRect(X(P2.t) - 1, 0, 2, h);
}
const tlx = (e) => clamp(e.clientX - tl.getBoundingClientRect().left, 0, tl.clientWidth);
tl.addEventListener('pointerdown', (e) => { if (!eit) return; tl.setPointerCapture(e.pointerId); drag = { x0: tlx(e), x1: tlx(e), moved: false }; });
tl.addEventListener('pointermove', (e) => { if (!drag) return; drag.x1 = tlx(e); if (Math.abs(drag.x1 - drag.x0) > 6) drag.moved = true; drawTL(); });
tl.addEventListener('pointerup', (e) => {
  if (!drag || !eit) return; const d = drag; drag = null; const it = eit, T = (x) => (x / tl.clientWidth) * it.dur;
  if (d.moved) {
    const s = T(Math.min(d.x0, d.x1)), en = T(Math.max(d.x0, d.x1));
    if (en - s >= 0.1) { it.adds.push({ s, e: en }); it.keeps = it.keeps.filter((k) => !(k.s >= s - 1e-6 && k.e <= en + 1e-6)); refreshEditor(); toast(`Đã cắt thêm ${(en - s).toFixed(1)} giây`); }
  } else {
    const t = T(d.x1), cut = it.cuts.find((c) => t >= c.s && t < c.e), keep = it.keeps.find((k) => t >= k.s && t < k.e);
    if (cut) { it.adds = it.adds.filter((a) => a.e <= cut.s || a.s >= cut.e); it.keeps.push({ s: cut.s, e: cut.e }); refreshEditor(); toast('Đã giữ lại đoạn này'); }
    else if (keep) { it.keeps = it.keeps.filter((k) => k !== keep); refreshEditor(); toast('Đã cắt lại đoạn này'); }
    else { P2.seek(t); P2.draw(); P2.onTick(); }
  }
  drawTL();
});
tl.addEventListener('pointercancel', () => { drag = null; drawTL(); });
window.addEventListener('resize', () => { if (!ed.hidden) { P2.resize(); P2.draw(); drawTL(); } });
P2.v.addEventListener('seeked', () => P2.onTick());

// ------------------------------------------------------------------ khởi động
buildSettings(); render();
window.TC = { S, get items() { return items; }, get active() { return active; }, addFiles, recompute, dims, P1, P2, openEditor, closeEditor, setActive, get results() { return results; } };
