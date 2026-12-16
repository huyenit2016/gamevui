// Lofi Studio – giao diện chính. Mọi xử lý diễn ra trên máy người dùng.
import { EFFECTS, LIGHTS, frameToImage, coverRect } from './fx.js';
import { createRenderer, FONT_UI } from './render.js';
import { AMBIENCE, buildMix, synthLofi } from './audio.js';
import { exportRealtime, exportWebCodecs, pickCodecs } from './exporter.js';

const $ = (s) => document.querySelector(s);
const KEY = 'lofistudio_v1';
const MAX_D = 600;

// Ảnh mẫu (tự vẽ, không bản quyền) + vùng cửa sổ theo toạ độ ảnh
const SAMPLES = [
  { id: 'rainy_night_developer', name: 'Lập trình đêm mưa', win: [0.46, 0, 0.54, 0.68] },
  { id: 'a-night-desk', name: 'Bàn đêm', win: [0.51, 0, 0.49, 0.65] },
  { id: 'b-rain-balcony', name: 'Ban công mưa', win: [0, 0, 1, 0.69] },
  { id: 'c-cat-cafe-night', name: 'Mèo & cà phê', win: [0.266, 0.05, 0.53, 0.58] },
  { id: 'winter_bedroom', name: 'Phòng mùa đông', win: [0.46, 0, 0.54, 0.68] },
  { id: 'ocean_view_room', name: 'Biển đêm', win: [0.46, 0, 0.54, 0.68] },
];

const FORMATS = {
  '1080p': { label: '16:9 · 1080p', W: 1920, H: 1080 },
  '720p': { label: '16:9 · 720p', W: 1280, H: 720 },
  'vertical': { label: '9:16 · TikTok/Shorts', W: 1080, H: 1920 },
  'square': { label: '1:1 · 1080', W: 1080, H: 1080 },
};
const DURS = [30, 60, 120, 180, 300, 600];
const POS = [['top_left', 'Trên trái'], ['top_center', 'Trên giữa'], ['top_right', 'Trên phải'], ['center', 'Giữa'], ['bottom_left', 'Dưới trái'], ['bottom_center', 'Dưới giữa'], ['bottom_right', 'Dưới phải']];

const DEFAULT = () => ({
  scene: { src: 'sample', sample: 'rainy_night_developer', motion: 'none', window: [0.46, 0, 0.54, 0.68] },
  effects: Object.entries(EFFECTS).map(([kind, d], i) => ({ kind, on: ['rain', 'droplets', 'dust'].includes(kind), intensity: kind === 'rain' ? 0.7 : 0.5, opacity: kind === 'dust' ? 0.55 : 0.8, region: d.region, rect: null, seed: i + 1 })),
  lights: Object.keys(LIGHTS).map((kind) => ({ kind, on: kind === 'lightning' || kind === 'lamp', strength: kind === 'lightning' ? 0.7 : 0.7, region: LIGHTS[kind].region, rect: null, seed: 3 })),
  logo: { on: true, text: 'huyenit', tag: 'CODE • CREATE • INSPIRE', tagOn: true, color: '#B98CFF', size: 0.034, pos: 'top_left', opacity: 0.88, glow: 1 },
  countdown: { on: true, mode: 'timer', work: 25, brk: 5, bell: true, format: 'HH:MM:SS', pos: 'bottom_right', size: 0.05, color: '#E9DDFF', glow: 1, opacity: 0.95, bg: 0.2, seconds: 0 },
  title: { on: false, text: 'Rainy Night · Study With Me', start: 0.5, dur: 6, pos: 'center', size: 0.065, color: '#F4F4FF', glow: 0.6 },
  fade: { in: 1.5, out: 2 },
  audio: {
    music: { on: true, in: 0, out: 0, loop: true, xf: 2, fadeIn: 2, fadeOut: 3, vol: 0.8 },
    amb: { rain: 0.45, rain_heavy: 0, wind: 0, ocean: 0, fireplace: 0, night: 0, vinyl: 0, cafe: 0, keyboard: 0 },
    thunder: 0.8, eqLow: 0, eqMid: 0, eqHigh: 0, reverb: 0.15, comp: true, normalize: true, fadeIn: 2, fadeOut: 3,
  },
  out: { format: '1080p', duration: 120 },
});

const TEMPLATES = {
  'Mưa đêm': (s) => { on(s, ['rain', 'droplets', 'dust']); lights(s, ['lightning', 'lamp']); amb(s, { rain: 0.45 }); s.audio.thunder = 0.8; },
  'Mưa to + sấm': (s) => { on(s, ['rain', 'droplets']); fx(s, 'rain').intensity = 1; lights(s, ['lightning']); light(s, 'lightning').strength = 1.1; amb(s, { rain_heavy: 0.55 }); s.audio.thunder = 1; },
  'Tuyết rơi': (s) => { on(s, ['snow', 'dust']); lights(s, ['lamp']); amb(s, { wind: 0.3 }); },
  'Lò sưởi': (s) => { on(s, ['embers', 'dust']); lights(s, ['fire']); amb(s, { fireplace: 0.6 }); },
  'Biển đêm': (s) => { on(s, ['shimmer']); lights(s, []); amb(s, { ocean: 0.5 }); },
  'Quán cà phê': (s) => { on(s, ['steam', 'dust']); lights(s, ['lamp']); amb(s, { cafe: 0.5, rain: 0.2 }); },
  'Đêm sao': (s) => { on(s, ['stars', 'fireflies']); lights(s, []); amb(s, { night: 0.4, wind: 0.12 }); },
  'Góc học bài': (s) => { on(s, ['rain', 'dust']); lights(s, ['lamp']); amb(s, { rain: 0.3, keyboard: 0.3 }); },
  'Pomodoro 4+1': (s) => { on(s, ['rain', 'dust']); lights(s, ['lamp']); amb(s, { rain: 0.3, vinyl: 0.15 }); Object.assign(s.countdown, { on: true, mode: 'pomodoro', work: 4, brk: 1, bell: true }); s.out.duration = 600; },
  'Đom đóm': (s) => { on(s, ['fireflies']); lights(s, ['lamp']); amb(s, { night: 0.4 }); },
};
function fx(s, k) { return s.effects.find((e) => e.kind === k); }
function light(s, k) { return s.lights.find((e) => e.kind === k); }
function on(s, ks) { s.effects.forEach((e) => (e.on = ks.includes(e.kind))); }
function lights(s, ks) { s.lights.forEach((e) => (e.on = ks.includes(e.kind))); }
function amb(s, v) { for (const k of Object.keys(s.audio.amb)) s.audio.amb[k] = v[k] || 0; }

// ---------------------------------------------------------------- trạng thái
let st = DEFAULT();
try {
  const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (saved) st = merge(DEFAULT(), saved);
} catch (_) { /* bỏ qua */ }
function merge(a, b) {
  if (Array.isArray(a)) return Array.isArray(b) ? a.map((x, i) => (b[i] && typeof x === 'object' ? merge(x, b[i]) : x)) : a;
  if (a && typeof a === 'object') { const o = { ...a }; for (const k of Object.keys(a)) if (b && k in b) o[k] = a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) && a[k] !== null ? merge(a[k], b[k]) : b[k]; return o; }
  return b ?? a;
}
let saveT = 0;
function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (_) {} }, 300); }

let bgImg = null;          // ảnh nền đang dùng (HTMLImageElement / ImageBitmap)
let bgName = 'lofi';
let musicBuf = null, musicName = '';
let mixCache = { key: '', buf: null };

// ---- IndexedDB: nhớ ảnh/nhạc đã tải lên để lần sau không phải chọn lại
const idb = (() => {
  let p = null;
  const open = () => p || (p = new Promise((res, rej) => { const r = indexedDB.open('lofistudio', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  return {
    async put(k, v) { try { const db = await open(); await new Promise((res, rej) => { const tx = db.transaction('files', 'readwrite'); tx.objectStore('files').put(v, k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); } catch (_) {} },
    async get(k) { try { const db = await open(); return await new Promise((res) => { const r = db.transaction('files').objectStore('files').get(k); r.onsuccess = () => res(r.result); r.onerror = () => res(null); }); } catch (_) { return null; } },
    async del(k) { try { const db = await open(); db.transaction('files', 'readwrite').objectStore('files').delete(k); } catch (_) {} },
  };
})();

function toast(msg, err) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast show' + (err ? ' err' : '');
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.className = 'toast'), err ? 6000 : 3000);
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (s) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60, p = (n) => String(n).padStart(2, '0'); return h ? `${p(h)}:${p(m)}:${p(x)}` : `${p(m)}:${p(x)}`; };
const D = () => Math.min(MAX_D, Math.max(5, st.out.duration));

// ---------------------------------------------------------------- tải ảnh/nhạc
function loadImage(src) {
  return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('Không đọc được ảnh')); im.src = src; });
}
async function setSample(id) {
  const smp = SAMPLES.find((x) => x.id === id) || SAMPLES[0];
  bgImg = await loadImage(`img/${smp.id}.webp`);
  bgName = smp.name;
  st.scene.src = 'sample'; st.scene.sample = smp.id; st.scene.window = smp.win;
  rebuild(); save(); renderSceneTab();
}
async function useImageFile(file, fromStore = false) {
  if (!file || !/^image\//.test(file.type)) { toast('Hãy chọn file ảnh PNG, JPG hoặc WebP', true); return; }
  if (file.size > 40 * 1024 * 1024) { toast('Ảnh quá lớn (tối đa 40 MB)', true); return; }
  const url = URL.createObjectURL(file);
  try { bgImg = await loadImage(url); } catch (e) { toast(e.message, true); return; }
  bgName = (file.name || 'lofi').replace(/\.[^.]+$/, '');
  if (!fromStore) {
    st.scene.src = 'upload';
    st.scene.window = null; // ảnh mới: người dùng vẽ lại vùng cửa sổ
    idb.put('bg', file);
    toast('Đã đặt ảnh nền. Bấm “Vẽ vùng cửa sổ” để mưa chỉ rơi trong khung kính.');
  }
  rebuild(); save(); renderSceneTab();
}
async function useMusicFile(file, fromStore = false) {
  if (!file) return;
  try {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    musicBuf = await ac.decodeAudioData(await file.arrayBuffer());
    ac.close();
  } catch (_) { toast('Không giải mã được file nhạc này. Thử MP3/WAV khác.', true); return; }
  musicName = file.name || 'Nhạc';
  if (!fromStore) {
    st.audio.music.in = 0; st.audio.music.out = musicBuf.duration; st.audio.music.on = true;
    idb.put('music', file); idb.put('musicName', musicName);
    toast(`Đã nạp “${musicName}” (${fmt(musicBuf.duration)})`);
  }
  mixCache.key = ''; save(); renderAudioTab();
}

// ---------------------------------------------------------------- xem trước
const pv = $('#pv');
const pctx = pv.getContext('2d');
let renderer = null, playhead = 0, playing = false, ac = null, srcNode = null, playT0 = 0;

function pvSize() {
  const f = FORMATS[st.out.format];
  const k = 960 / Math.max(f.W, f.H);
  return [Math.round(f.W * k), Math.round(f.H * k)];
}
let rbT = 0;
function rebuild() {
  clearTimeout(rbT);
  rbT = setTimeout(() => {
    const [w, h] = pvSize();
    if (pv.width !== w || pv.height !== h) { pv.width = w; pv.height = h; }
    renderer = createRenderer({ W: w, H: h, bg: bgImg, st, duration: D() });
    if (!playing) draw();
  }, 30);
}
function draw() {
  if (!renderer) return;
  renderer(pctx, playhead, { fade: playing });
  if (drawMode || dragRect) {
    const [w, h] = [pv.width, pv.height];
    pctx.save(); pctx.strokeStyle = '#40C9FF'; pctx.lineWidth = 2; pctx.setLineDash([8, 6]);
    const r = dragRect || (drawMode && currentRegionFrame());
    if (r) pctx.strokeRect(r[0] * w, r[1] * h, r[2] * w, r[3] * h);
    pctx.restore();
  }
  $('#tcur').textContent = fmt(playhead);
  $('#seek').value = playhead;
}
function currentRegionFrame() {
  const iw = bgImg ? bgImg.naturalWidth || bgImg.width : pv.width, ih = bgImg ? bgImg.naturalHeight || bgImg.height : pv.height;
  const r = drawMode && drawMode.type === 'effect' ? st.effects.find((e) => e.kind === drawMode.kind).rect : st.scene.window;
  return r ? coverRect(r, iw, ih, pv.width, pv.height) : null;
}

function mixKey() {
  const li = st.lights.find((l) => l.kind === 'lightning');
  const cd = st.countdown;
  return JSON.stringify([st.audio, cd.on, cd.mode, cd.work, cd.brk, cd.bell, li.on, li.seed, musicName, musicBuf && musicBuf.duration, D()]);
}
async function getMix() {
  const k = mixKey();
  if (mixCache.key === k && mixCache.buf) return mixCache.buf;
  const buf = await buildMix(st, musicBuf, D());
  mixCache = { key: k, buf };
  return buf;
}
async function play() {
  if (playing) return stop();
  $('#play').textContent = '…'; $('#play').title = 'Đang trộn âm thanh…';
  let mix;
  try { mix = await getMix(); } catch (e) { toast('Trộn âm thanh lỗi: ' + e.message, true); $('#play').textContent = '▶'; return; }
  ac = ac || new (window.AudioContext || window.webkitAudioContext)();
  await ac.resume();
  if (playhead >= D() - 0.1) playhead = 0;
  srcNode = ac.createBufferSource(); srcNode.buffer = mix; srcNode.connect(ac.destination);
  srcNode.start(0, playhead);
  playT0 = ac.currentTime - playhead;
  playing = true; $('#play').textContent = '❚❚'; $('#play').setAttribute('aria-label', 'Tạm dừng');
  const loop = () => {
    if (!playing) return;
    playhead = ac.currentTime - playT0;
    if (playhead >= D()) { stop(); playhead = D(); draw(); return; }
    draw();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
function stop() {
  playing = false;
  try { srcNode && srcNode.stop(); } catch (_) {}
  srcNode = null;
  $('#play').textContent = '▶'; $('#play').setAttribute('aria-label', 'Phát');
}

// ---- vẽ vùng trên khung xem trước
let drawMode = null, dragRect = null, dragStart = null;
function startDraw(mode) {
  stop(); drawMode = mode;
  pv.classList.add('draw'); $('#drawhint').hidden = false;
  $('#drawhint').textContent = mode.type === 'effect' ? 'Kéo chuột quanh vùng cho hiệu ứng · Esc để huỷ' : 'Kéo chuột quanh khung cửa sổ · Esc để huỷ';
  draw();
}
function endDraw() { drawMode = null; dragRect = null; dragStart = null; pv.classList.remove('draw'); $('#drawhint').hidden = true; draw(); }
const ppos = (e) => { const b = pv.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)), Math.max(0, Math.min(1, (e.clientY - b.top) / b.height))]; };
pv.addEventListener('pointerdown', (e) => { if (!drawMode) return; dragStart = ppos(e); try { pv.setPointerCapture(e.pointerId); } catch (_) {} });
pv.addEventListener('pointermove', (e) => { if (!dragStart) return; const p = ppos(e); dragRect = [Math.min(p[0], dragStart[0]), Math.min(p[1], dragStart[1]), Math.abs(p[0] - dragStart[0]), Math.abs(p[1] - dragStart[1])]; draw(); });
pv.addEventListener('pointerup', () => {
  if (!dragStart) return;
  const r = dragRect; dragStart = null;
  if (r && r[2] > 0.02 && r[3] > 0.02) {
    const iw = bgImg ? bgImg.naturalWidth || bgImg.width : pv.width, ih = bgImg ? bgImg.naturalHeight || bgImg.height : pv.height;
    const ir = frameToImage(r, iw, ih, pv.width, pv.height);
    if (drawMode.type === 'effect') { const e = st.effects.find((x) => x.kind === drawMode.kind); e.rect = ir; e.region = 'custom'; renderFxTab(); }
    else { st.scene.window = ir; renderSceneTab(); }
    toast('Đã lưu vùng'); save();
  }
  endDraw(); rebuild();
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && drawMode) endDraw();
  if (e.code === 'Space' && !e.target.closest('input,textarea,select,button')) { e.preventDefault(); play(); }
});
$('#play').onclick = play;
$('#seek').oninput = (e) => { const was = playing; stop(); playhead = +e.target.value; draw(); if (was) play(); };

// kéo-thả ảnh nền vào khung
const sw = $('#stagewrap');
sw.addEventListener('dragover', (e) => { e.preventDefault(); $('#drop').hidden = false; });
sw.addEventListener('dragleave', () => ($('#drop').hidden = true));
sw.addEventListener('drop', (e) => { e.preventDefault(); $('#drop').hidden = true; const f = e.dataTransfer.files[0]; if (f) (/^audio\//.test(f.type) ? useMusicFile(f) : useImageFile(f)); });
$('#fimg').onchange = (e) => { useImageFile(e.target.files[0]); e.target.value = ''; };
$('#fmus').onchange = (e) => { useMusicFile(e.target.files[0]); e.target.value = ''; };

// ---------------------------------------------------------------- liên kết input ↔ trạng thái
const getP = (path) => path.split('.').reduce((o, k) => o[k], st);
const setP = (path, v) => { const ks = path.split('.'); const last = ks.pop(); ks.reduce((o, k) => o[k], st)[last] = v; };
function onInput(e) {
  const el = e.target.closest('[data-b]');
  if (!el) return;
  const path = el.dataset.b;
  let v = el.type === 'checkbox' ? el.checked : el.type === 'range' || el.type === 'number' ? parseFloat(el.value) : el.value;
  setP(path, v);
  const out = el.parentElement.querySelector('.val');
  if (out && el.type === 'range') out.textContent = fmtVal(el.dataset.f, v);
  if (path.startsWith('audio') || path.startsWith('lights')) mixCache.key = '';
  if (el.dataset.rerender) ({ fx: renderFxTab, audio: renderAudioTab, text: renderTextTab }[el.dataset.rerender] || renderAudioTab)();
  rebuild(); save();
}
document.addEventListener('input', onInput);
document.addEventListener('change', (e) => { if (e.target.matches('select[data-b], input[type=checkbox][data-b]')) onInput(e); });

function fmtVal(f, v) {
  if (f === 'pct') return Math.round(v * 100) + '%';
  if (f === 'db') return (v > 0 ? '+' : '') + v.toFixed(1);
  if (f === 's') return v.toFixed(1) + 's';
  if (f === 't') return fmt(v);
  if (f === 'm') return v + ' phút';
  return String(v);
}
const rng = (label, path, min, max, step, f = 'pct', extra = '') => {
  const v = getP(path);
  return `<div class="rng"><label>${label}</label><input type="range" data-b="${path}" min="${min}" max="${max}" step="${step}" value="${v}" aria-label="${esc(label)}" ${extra}><span class="val">${fmtVal(f, v)}</span></div>`;
};
const swc = (label, path, extra = '') => `<label class="row"><span>${label}</span><input type="checkbox" class="sw" data-b="${path}" ${getP(path) ? 'checked' : ''} aria-label="${esc(label)}" ${extra}></label>`;
const sel = (label, path, opts, extra = '') => `<label class="row"><span>${label}</span><select class="field" data-b="${path}" aria-label="${esc(label)}" ${extra}>${opts.map(([k, l]) => `<option value="${k}" ${getP(path) === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
const txt = (label, path, max = 60) => `<label class="row"><span>${label}</span><input class="field" data-b="${path}" maxlength="${max}" value="${esc(getP(path))}" aria-label="${esc(label)}"></label>`;
const col = (label, path) => `<label class="row"><span>${label}</span><input type="color" data-b="${path}" value="${esc(getP(path))}" aria-label="${esc(label)}"></label>`;

// ---------------------------------------------------------------- các tab
function renderSceneTab() {
  const up = st.scene.src === 'upload' && bgImg;
  $('#tab-scene').innerHTML = `
    <div class="sec">
      <div class="upload" id="upimg" role="button" tabindex="0">
        ${up ? `<img src="${esc(bgImg.src)}" alt="Ảnh nền">` : '<div style="font-size:30px">🖼️</div>'}
        <b>${up ? 'Đổi ảnh nền' : 'Tải ảnh nền của bạn'}</b>
        <span class="small">PNG / JPG / WebP · nên dùng ảnh 1920×1080 (hoặc 1080×1920 cho video dọc). Có thể kéo thả vào khung xem trước.</span>
      </div>
    </div>
    <div class="sec"><h4>Vùng cửa sổ</h4>
      <p class="small">${st.scene.window ? 'Mưa, tuyết, tia chớp chỉ hiện trong vùng này.' : '<span class="warn">Chưa có vùng cửa sổ: hiệu ứng tạm phủ nửa trên khung. Hãy vẽ vùng để mưa không đè lên cả phòng.</span>'}</p>
      <button class="btn wide" id="drawwin">✎ ${st.scene.window ? 'Vẽ lại vùng cửa sổ' : 'Vẽ vùng cửa sổ'}</button>
    </div>
    ${sel('Chuyển động', 'scene.motion', [['none', 'Ảnh tĩnh'], ['breathe', 'Máy quay trôi nhẹ'], ['zoom', 'Zoom chậm vào giữa']])}
    <div class="sec"><h4>Hoặc dùng ảnh mẫu</h4>
      <div class="thumbs">${SAMPLES.map((s) => `<button data-smp="${s.id}" class="${st.scene.src === 'sample' && st.scene.sample === s.id ? 'on' : ''}" title="${esc(s.name)}"><img src="img/${s.id}.webp" alt="${esc(s.name)}" loading="lazy"></button>`).join('')}</div>
    </div>`;
  $('#upimg').onclick = () => $('#fimg').click();
  $('#upimg').onkeydown = (e) => { if (e.key === 'Enter') $('#fimg').click(); };
  $('#drawwin').onclick = () => startDraw({ type: 'window' });
  document.querySelectorAll('[data-smp]').forEach((b) => (b.onclick = () => setSample(b.dataset.smp)));
}

function renderFxTab() {
  const regionSel = (i, arr) => `<label class="row"><span>Vùng</span><select class="field" data-b="${arr}.${i}.region" data-rerender="fx"><option value="window" ${st[arr][i].region === 'window' ? 'selected' : ''}>Trong cửa sổ</option><option value="custom" ${st[arr][i].region === 'custom' ? 'selected' : ''}>Vùng tự vẽ</option><option value="full" ${st[arr][i].region === 'full' ? 'selected' : ''}>Toàn khung</option></select></label>`;
  $('#tab-fx').innerHTML = `
    <div class="sec"><h4>Hạt chuyển động</h4>
    ${st.effects.map((e, i) => `
      <div class="fx ${e.on ? 'open' : ''}">
        <div class="head"><input type="checkbox" class="sw" data-b="effects.${i}.on" data-rerender="fx" ${e.on ? 'checked' : ''} aria-label="${EFFECTS[e.kind].label}"><b>${EFFECTS[e.kind].label}</b></div>
        <div class="more">
          ${rng('Cường độ', `effects.${i}.intensity`, 0.05, 1, 0.05)}
          ${rng('Độ đậm', `effects.${i}.opacity`, 0.05, 1, 0.05)}
          ${regionSel(i, 'effects')}
          ${e.region === 'custom' ? `<button class="btn wide" data-drawfx="${e.kind}">✎ ${e.rect ? 'Vẽ lại vùng' : 'Vẽ vùng'}</button>` : ''}
          ${e.region === 'full' && ['rain', 'snow', 'droplets'].includes(e.kind) ? '<p class="warn">Phủ toàn khung sẽ đè lên cả căn phòng.</p>' : ''}
        </div>
      </div>`).join('')}
    </div>
    <div class="sec"><h4>Ánh sáng</h4>
    ${st.lights.map((l, i) => `
      <div class="fx ${l.on ? 'open' : ''}">
        <div class="head"><input type="checkbox" class="sw" data-b="lights.${i}.on" data-rerender="fx" ${l.on ? 'checked' : ''} aria-label="${LIGHTS[l.kind].label}"><b>${LIGHTS[l.kind].label}</b></div>
        <div class="more">
          ${rng('Cường độ', `lights.${i}.strength`, 0.1, 1.5, 0.05)}
          ${l.kind === 'lightning' ? `<button class="btn wide" data-reseed="${i}">🎲 Đổi thời điểm chớp</button><p class="small">Chớp lặp mỗi 96 giây (lần đầu ở giây thứ 3). Tiếng sấm (tab Âm thanh) đến trễ vài giây, khớp từng lần chớp.</p>` : ''}
        </div>
      </div>`).join('')}
    </div>`;
  document.querySelectorAll('[data-drawfx]').forEach((b) => (b.onclick = () => startDraw({ type: 'effect', kind: b.dataset.drawfx })));
  document.querySelectorAll('[data-reseed]').forEach((b) => (b.onclick = () => { st.lights[+b.dataset.reseed].seed = 1 + Math.floor(Math.random() * 9999); mixCache.key = ''; rebuild(); save(); toast('Đã đổi lịch chớp'); }));
}

function renderAudioTab() {
  const m = st.audio.music, len = musicBuf ? musicBuf.duration : 0;
  $('#tab-audio').innerHTML = `
    <div class="sec"><h4>Nhạc nền</h4>
      <div class="upload" id="upmus" role="button" tabindex="0">
        <div style="font-size:26px">🎵</div>
        <b>${musicBuf ? esc(musicName) : 'Tải nhạc của bạn (MP3 / WAV / FLAC)'}</b>
        <span class="small">${musicBuf ? 'Dài ' + fmt(len) + ' · bấm để đổi bài' : 'Chỉ dùng nhạc bạn sở hữu, miễn phí bản quyền hoặc có giấy phép.'}</span>
      </div>
      <div class="chips" style="margin-top:8px"><button class="chip" data-synth="chill">✨ Nhạc demo chill</button><button class="chip" data-synth="sleep">✨ Nhạc demo ngủ</button></div>
      ${musicBuf ? `
        ${swc('Phát nhạc', 'audio.music.on')}
        ${rng('Âm lượng', 'audio.music.vol', 0, 1.5, 0.05)}
        ${rng('Điểm vào', 'audio.music.in', 0, Math.max(1, len - 1), 0.1, 't')}
        ${rng('Điểm ra', 'audio.music.out', 1, len, 0.1, 't')}
        ${swc('Lặp lại đến hết video', 'audio.music.loop')}
        ${rng('Crossfade chỗ nối', 'audio.music.xf', 0, 8, 0.5, 's')}
        ${rng('Fade in', 'audio.music.fadeIn', 0, 15, 0.5, 's')}
        ${rng('Fade out', 'audio.music.fadeOut', 0, 15, 0.5, 's')}` : ''}
    </div>
    <div class="sec"><h4>Tiếng môi trường (tổng hợp, không bản quyền)</h4>
      ${Object.entries(AMBIENCE).map(([k, l]) => rng(l, `audio.amb.${k}`, 0, 1, 0.05)).join('')}
      ${rng('Tiếng sấm (cần bật Tia chớp)', 'audio.thunder', 0, 1.5, 0.05)}
    </div>
    <div class="sec"><h4>Master</h4>
      ${rng('EQ trầm', 'audio.eqLow', -12, 12, 0.5, 'db')}
      ${rng('EQ trung', 'audio.eqMid', -12, 12, 0.5, 'db')}
      ${rng('EQ cao', 'audio.eqHigh', -12, 12, 0.5, 'db')}
      ${rng('Reverb', 'audio.reverb', 0, 1, 0.05)}
      ${swc('Compressor', 'audio.comp')}
      ${swc('Chuẩn hoá độ to (~−14 dB)', 'audio.normalize')}
      ${rng('Mờ vào', 'audio.fadeIn', 0, 15, 0.5, 's')}
      ${rng('Mờ ra', 'audio.fadeOut', 0, 15, 0.5, 's')}
    </div>`;
  $('#upmus').onclick = () => $('#fmus').click();
  $('#upmus').onkeydown = (e) => { if (e.key === 'Enter') $('#fmus').click(); };
  document.querySelectorAll('[data-synth]').forEach((b) => (b.onclick = async () => {
    b.disabled = true;
    try {
      musicBuf = await synthLofi(b.dataset.synth);
      musicName = b.dataset.synth === 'sleep' ? 'Demo ngủ (tự tạo)' : 'Demo chill (tự tạo)';
      st.audio.music.in = 0; st.audio.music.out = musicBuf.duration; st.audio.music.xf = 0.5; st.audio.music.on = true;
      idb.del('music'); mixCache.key = ''; save(); renderAudioTab();
      toast('Đã tạo vòng nhạc demo bằng thuật toán');
    } finally { b.disabled = false; }
  }));
}

function renderTextTab() {
  const pos = POS;
  $('#tab-text').innerHTML = `
    <div class="sec"><h4>Logo</h4>
      ${swc('Hiện logo', 'logo.on')}
      ${txt('Chữ logo', 'logo.text', 30)}
      ${swc('Dòng phụ', 'logo.tagOn')}
      ${txt('Dòng phụ', 'logo.tag', 50)}
      ${sel('Vị trí', 'logo.pos', pos)}
      ${rng('Cỡ', 'logo.size', 0.015, 0.09, 0.001)}
      ${rng('Phát sáng neon', 'logo.glow', 0, 2, 0.05)}
      ${rng('Độ đậm', 'logo.opacity', 0.1, 1, 0.05)}
      ${col('Màu', 'logo.color')}
    </div>
    <div class="sec"><h4>Đồng hồ đếm ngược</h4>
      ${swc('Hiện đồng hồ', 'countdown.on')}
      ${sel('Chế độ', 'countdown.mode', [['timer', 'Đếm ngược hết video'], ['pomodoro', 'Pomodoro (tập trung / nghỉ)']], 'data-rerender="text"')}
      ${st.countdown.mode === 'pomodoro' ? `
        ${rng('Tập trung', 'countdown.work', 0.5, 60, 0.5, 'm')}
        ${rng('Nghỉ giải lao', 'countdown.brk', 0.5, 30, 0.5, 'm')}
        ${swc('Chuông nhẹ khi đổi giai đoạn', 'countdown.bell')}
        <p class="small">Video tối đa 10 phút nên hãy chọn chu kỳ ngắn (ví dụ 4 + 1 phút) để thấy đủ cả giờ tập trung lẫn giờ nghỉ.</p>` : sel('Định dạng', 'countdown.format', [['HH:MM:SS', 'HH:MM:SS'], ['MM:SS', 'MM:SS']])}
      ${sel('Vị trí', 'countdown.pos', pos)}
      ${rng('Cỡ', 'countdown.size', 0.02, 0.25, 0.005)}
      ${rng('Phát sáng', 'countdown.glow', 0, 2, 0.05)}
      ${rng('Nền mờ phía sau', 'countdown.bg', 0, 0.9, 0.05)}
      ${col('Màu', 'countdown.color')}
      <p class="small">${st.countdown.mode === 'pomodoro' ? 'Đồng hồ chạy theo từng vòng tập trung → nghỉ, đổi màu xanh khi nghỉ.' : 'Đồng hồ đếm từ thời lượng video về 00:00:00, cập nhật theo từng khung hình.'}</p>
    </div>
    <div class="sec"><h4>Tiêu đề</h4>
      ${swc('Hiện tiêu đề', 'title.on')}
      <label class="row" style="align-items:start"><span>Nội dung</span><textarea class="field" data-b="title.text" maxlength="120" aria-label="Nội dung tiêu đề">${esc(st.title.text)}</textarea></label>
      ${sel('Vị trí', 'title.pos', pos)}
      ${rng('Cỡ', 'title.size', 0.02, 0.15, 0.005)}
      ${rng('Bắt đầu', 'title.start', 0, 60, 0.5, 's')}
      ${rng('Hiện trong', 'title.dur', 1, 60, 0.5, 's')}
      ${rng('Phát sáng', 'title.glow', 0, 2, 0.05)}
      ${col('Màu', 'title.color')}
    </div>
    <div class="sec"><h4>Hình mờ vào / ra</h4>
      ${rng('Mờ vào', 'fade.in', 0, 10, 0.5, 's')}
      ${rng('Mờ ra', 'fade.out', 0, 10, 0.5, 's')}
    </div>`;
}

document.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => {
  document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('on', x === b));
  document.querySelectorAll('.tabbody').forEach((x) => (x.hidden = x.id !== 'tab-' + b.dataset.tab));
}));

// ---------------------------------------------------------------- cột phải
function renderRight() {
  $('#tpls').innerHTML = Object.keys(TEMPLATES).map((k) => `<button class="chip" data-tpl="${esc(k)}">${esc(k)}</button>`).join('');
  $('#fmts').innerHTML = Object.entries(FORMATS).map(([k, f]) => `<button class="chip ${st.out.format === k ? 'on' : ''}" data-fmt="${k}">${f.label}</button>`).join('');
  $('#durs').innerHTML = DURS.map((d) => `<button class="chip ${st.out.duration === d ? 'on' : ''}" data-dur="${d}">${d < 60 ? d + ' giây' : d / 60 + ' phút'}</button>`).join('');
  $('#dcustom').value = fmt(st.out.duration);
  $('#seek').max = D(); $('#tdur').textContent = fmt(D());
  const w = $('#durwarn');
  w.hidden = D() <= 300;
  w.textContent = 'Video dài trên 5 phút: xuất lâu hơn và dùng nhiều RAM (file nằm trong bộ nhớ cho tới khi tải về).';
  document.querySelectorAll('[data-tpl]').forEach((b) => (b.onclick = () => { TEMPLATES[b.dataset.tpl](st); if (playhead > D()) playhead = 0; mixCache.key = ''; stop(); renderFxTab(); renderAudioTab(); renderTextTab(); renderRight(); rebuild(); save(); toast('Đã áp dụng mẫu “' + b.dataset.tpl + '”'); }));
  document.querySelectorAll('[data-fmt]').forEach((b) => (b.onclick = () => { st.out.format = b.dataset.fmt; renderRight(); rebuild(); save(); }));
  document.querySelectorAll('[data-dur]').forEach((b) => (b.onclick = () => setDur(+b.dataset.dur)));
}
// ---- mẫu của tôi (lưu thiết lập hiệu ứng/âm/chữ, không gồm ảnh nền và thời lượng) + lưu/mở dự án
const TPL_KEY = 'lofistudio_tpls', TPL_PARTS = ['effects', 'lights', 'logo', 'countdown', 'title', 'fade', 'audio'];
function loadTpls() { try { const a = JSON.parse(localStorage.getItem(TPL_KEY) || '[]'); return Array.isArray(a) ? a.filter((x) => x && typeof x.name === 'string' && x.st && typeof x.st === 'object').slice(0, 12) : []; } catch (_) { return []; } }
function saveTpls(a) { try { localStorage.setItem(TPL_KEY, JSON.stringify(a)); } catch (_) {} }
/** Gộp b vào a nhưng chỉ nhận giá trị đúng kiểu của mặc định (dữ liệu từ file/localStorage không đáng tin). */
function safeMerge(a, b) {
  if (Array.isArray(a)) return Array.isArray(b) ? a.map((x, i) => (i in b ? safeMerge(x, b[i]) : x)) : a;
  if (a && typeof a === 'object') { const o = { ...a }; if (b && typeof b === 'object') for (const k of Object.keys(a)) if (k in b) o[k] = safeMerge(a[k], b[k]); return o; }
  if (a === null) return Array.isArray(b) && b.length === 4 && b.every((n) => typeof n === 'number' && isFinite(n)) ? b : a;
  if (typeof a === 'number') return typeof b === 'number' && isFinite(b) ? b : a;
  if (typeof a === 'string') return typeof b === 'string' ? b.slice(0, 200) : a;
  if (typeof a === 'boolean') return typeof b === 'boolean' ? b : a;
  return a;
}
function applySettings(src, parts) {
  const base = safeMerge(DEFAULT(), src);
  for (const k of parts) st[k] = base[k];
  mixCache.key = ''; renderFxTab(); renderAudioTab(); renderTextTab(); renderSceneTab(); renderRight(); rebuild(); save();
}
function renderMyTpls() {
  const a = loadTpls();
  $('#mytpls').innerHTML = a.map((t, i) => `<span class="chip mine"><button data-mt="${i}" class="lnk">★ ${esc(t.name)}</button><button data-mtdel="${i}" class="lnk x" title="Xoá mẫu" aria-label="Xoá mẫu ${esc(t.name)}">✕</button></span>`).join('');
  document.querySelectorAll('[data-mt]').forEach((b) => (b.onclick = () => { const t = loadTpls()[+b.dataset.mt]; if (t) { applySettings(t.st, TPL_PARTS); toast('Đã áp dụng mẫu “' + t.name + '”'); } }));
  document.querySelectorAll('[data-mtdel]').forEach((b) => (b.onclick = () => { const a2 = loadTpls(); a2.splice(+b.dataset.mtdel, 1); saveTpls(a2); renderMyTpls(); }));
}
$('#tplsave').onclick = () => {
  const name = (prompt('Đặt tên cho mẫu (tối đa 24 ký tự):', '') || '').trim().slice(0, 24);
  if (!name) return;
  const a = loadTpls().filter((t) => t.name !== name);
  if (a.length >= 12) { toast('Tối đa 12 mẫu, hãy xoá bớt', true); return; }
  const o = {}; for (const k of TPL_PARTS) o[k] = JSON.parse(JSON.stringify(st[k]));
  a.push({ name, st: o }); saveTpls(a); renderMyTpls(); toast('Đã lưu mẫu “' + name + '”');
};
$('#prjsave').onclick = () => {
  const blob = new Blob([JSON.stringify({ app: 'lofistudio', v: 2, st }, null, 1)], { type: 'application/json' });
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = 'lofistudio-project.json'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  toast('Đã lưu dự án (không kèm ảnh nền và nhạc)');
};
$('#prjopen').onclick = () => $('#fprj').click();
$('#fprj').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    if (f.size > 1e6) throw new Error('big');
    const j = JSON.parse(await f.text());
    if (!j || j.app !== 'lofistudio' || !j.st || typeof j.st !== 'object') throw new Error('bad');
    const keep = st.scene.src === 'upload' && bgImg ? st.scene : null;
    applySettings(j.st, [...TPL_PARTS, 'scene', 'out']);
    st.out.duration = Math.min(MAX_D, Math.max(5, Math.round(st.out.duration)));
    if (!FORMATS[st.out.format]) st.out.format = '1080p';
    if (st.scene.src === 'upload') { if (keep) st.scene = { ...st.scene, src: 'upload' }; else { st.scene.src = 'sample'; st.scene.sample = SAMPLES.some((x) => x.id === st.scene.sample) ? st.scene.sample : SAMPLES[0].id; } }
    if (st.scene.src === 'sample') await setSample(st.scene.sample);
    renderSceneTab(); renderRight(); rebuild(); save();
    toast('Đã mở dự án' + (j.st.scene && j.st.scene.src === 'upload' && !keep ? ' (ảnh nền riêng không nằm trong file, đã dùng ảnh mẫu)' : ''));
  } catch (_) { toast('File dự án không hợp lệ', true); }
};

function setDur(d) {
  st.out.duration = Math.min(MAX_D, Math.max(5, Math.round(d)));
  if (playhead > D()) playhead = 0;
  mixCache.key = ''; stop(); renderRight(); rebuild(); save();
}
$('#dcustom').onchange = (e) => {
  const p = e.target.value.trim().split(':').map(Number);
  if (p.some(isNaN)) { e.target.value = fmt(st.out.duration); return; }
  const s = p.reduce((a, b) => a * 60 + b, 0);
  if (s > MAX_D) toast('Tối đa 10 phút trên trình duyệt', true);
  setDur(s);
};

// ---------------------------------------------------------------- xuất video
let job = null;
$('#export').onclick = async () => {
  if (job) return;
  stop();
  const f = FORMATS[st.out.format], dur = D(), fps = 30;
  const btn = $('#export');
  btn.disabled = true; $('#result').hidden = true; $('#prog').hidden = false;
  $('#pbar').style.width = '0%'; $('#ptext').textContent = 'Đang trộn âm thanh…';
  const t0 = performance.now();
  try {
    const mix = await getMix();
    const cfg = await pickCodecs(f.W, f.H, mix.sampleRate);
    const onProgress = (done, total, elapsed) => {
      const p = done / total;
      $('#pbar').style.width = (p * 100).toFixed(1) + '%';
      const el = (performance.now() - t0) / 1000;
      const eta = p > 0.02 ? el / p - el : 0;
      $('#ptext').textContent = `${Math.round(p * 100)}% · khung ${done}/${total}${eta ? ' · còn ~' + fmt(eta) : ''}`;
    };
    if (cfg) {
      const bitmap = bgImg ? await createImageBitmap(bgImg) : null;
      const base = new URL('../../css/fonts/', location.href).href;
      const fonts = [
        { family: 'Baloo 2', url: base + 'baloo-2-latin-wght-normal.woff2', weight: '400 800' },
        { family: 'Baloo 2', url: base + 'baloo-2-vietnamese-wght-normal.woff2', weight: '400 800' },
        { family: 'Roboto', url: base + 'roboto-latin-wght-normal.woff2', weight: '100 900' },
        { family: 'Roboto', url: base + 'roboto-vietnamese-wght-normal.woff2', weight: '100 900' },
      ];
      const channels = [new Float32Array(mix.getChannelData(0)), new Float32Array(mix.getChannelData(mix.numberOfChannels > 1 ? 1 : 0))];
      job = exportWebCodecs({ W: f.W, H: f.H, fps, duration: dur, cfg, sampleRate: mix.sampleRate, channels, st: JSON.parse(JSON.stringify(st)), bg: bitmap, fonts }, onProgress);
    } else {
      if (!confirm('Trình duyệt này không hỗ trợ xuất nhanh (WebCodecs). Có thể ghi theo thời gian thực: mất đúng ' + fmt(dur) + ' và phải giữ tab mở. Tiếp tục?')) throw Object.assign(new Error('Đã huỷ'), { cancelled: true });
      job = exportRealtime({ W: f.W, H: f.H, fps, duration: dur, st, bg: bgImg, mix, onProgress });
    }
    const r = await job.promise;
    const url = URL.createObjectURL(r.blob);
    const safe = (bgName || 'lofi').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').replace(/[^a-z0-9]+/gi, '') || 'Lofi';
    const tag = dur % 60 === 0 ? dur / 60 + 'M' : Math.round(dur) + 'S';
    $('#rvideo').src = url;
    $('#rdl').href = url; $('#rdl').download = `HuyenIT_${safe}_${tag}.${r.ext}`;
    $('#rinfo').textContent = `${f.W}×${f.H} · ${fmt(dur)} · ${(r.blob.size / 1e6).toFixed(1)} MB · xuất trong ${fmt((performance.now() - t0) / 1000)} (${r.mode})`;
    $('#result').hidden = false;
    toast('Xuất video xong!');
  } catch (e) {
    if (!e.cancelled) toast('Xuất video lỗi: ' + e.message, true); else toast('Đã huỷ');
  } finally {
    job = null; btn.disabled = false; $('#prog').hidden = true;
  }
};
$('#cancel').onclick = () => job && job.cancel();

// ---------------------------------------------------------------- khởi động
(async function init() {
  renderRight(); renderMyTpls(); renderFxTab(); renderAudioTab(); renderTextTab();
  try { await document.fonts.load(`800 40px ${FONT_UI}`); } catch (_) {}
  const storedBg = st.scene.src === 'upload' ? await idb.get('bg') : null;
  if (storedBg) await useImageFile(storedBg, true);
  else await setSample(st.scene.sample || SAMPLES[0].id);
  const storedMus = await idb.get('music');
  if (storedMus) { await useMusicFile(storedMus, true); musicName = (await idb.get('musicName')) || musicName; renderAudioTab(); }
  renderSceneTab();
  rebuild();
  // tay cầm kiểm thử
  window.LOFI = { st, get playhead() { return playhead; }, set playhead(v) { playhead = v; draw(); }, setDur, useImageFile, useMusicFile, getMix, rebuild, startDraw };
})();
