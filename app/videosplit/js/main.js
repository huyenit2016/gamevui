// Tách video online – giao diện. Mọi xử lý chạy trên máy người dùng.
import { cutSegment, outFormatFor, probe } from './split.js';
import { makeZip } from './zip.js';

const $ = (s) => document.querySelector(s);
const KEY = 'videosplit_v1';
const COLORS = ['#9B72FF', '#40C9FF', '#E879F9', '#4ADE80', '#FBBF24', '#F87171', '#60A5FA', '#34D399'];
const MAX_ROWS = 300;

const st = { rows: [], offset: 0, rest: false, mode: 'fast', prefix: '' };
let file = null, info = null, dur = 0, sel = -1, videoUrl = null, dirHandle = null, running = false, handle = {};
let results = []; // {name, blob|null, size, err, url}

try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (_) { /* bỏ qua */ }
if (!Array.isArray(st.rows)) st.rows = [];
const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ rows: st.rows, offset: st.offset, rest: st.rest, mode: st.mode, prefix: st.prefix })); } catch (_) { /* bỏ qua */ } };

const r3 = (x) => Math.round(x * 1000) / 1000;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function fmt(t) {
  t = Math.max(0, t);
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  const ss = (s < 10 ? '0' : '') + s.toFixed(1);
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
const fmtSize = (b) => (b > 1e9 ? (b / 1e9).toFixed(2) + ' GB' : b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB');
function toast(msg, err) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast show' + (err ? ' err' : '');
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.className = 'toast'), err ? 7000 : 3200);
}

// ---------------------------------------------------------------- tính vị trí các đoạn
/** Mỗi đoạn: start, end (đã kẹp trong video), sec (số giây người dùng nhập, hoặc phần còn lại nếu là đoạn cuối), valid. */
export function layout() {
  let t = r3(st.offset || 0);
  const n = st.rows.length;
  return st.rows.map((r, i) => {
    let sec = r.sec;
    if (st.rest && i === n - 1) sec = Math.max(0, r3(dur - t));
    const start = t, end = Math.min(dur, r3(t + sec));
    const valid = sec > 0 && start < dur - 0.001 && end - start > 0.001;
    t = r3(t + sec);
    return { i, start, end, sec, valid, clipped: r3(start + sec) > dur + 0.001 && valid };
  });
}

// ---------------------------------------------------------------- vẽ giao diện
function renderList() {
  const L = layout();
  $('#list').innerHTML = st.rows.map((r, i) => {
    const l = L[i], last = st.rest && i === st.rows.length - 1;
    return `<div class="seg ${i === sel ? 'sel' : ''} ${l.valid ? '' : 'bad'}" data-i="${i}" role="listitem">
      <input type="checkbox" class="sw" data-on ${r.on !== false ? 'checked' : ''} aria-label="Xuất đoạn ${i + 1}" title="Bỏ chọn để bỏ qua đoạn này (vẫn tính thời gian)">
      <span class="dot idx" style="background:${COLORS[i % COLORS.length]}"></span>
      <div class="rng"><b>Đoạn ${i + 1}</b><span class="mono" data-range></span></div>
      <label class="sec"><input class="field" data-sec type="number" min="0.1" step="0.1" value="${r3(l.sec)}" ${last ? 'disabled' : ''} aria-label="Số giây đoạn ${i + 1}"> giây</label>
      <div class="acts"><button class="btn sm" data-play title="Xem đoạn này" ${info && info.hasVideo ? '' : 'disabled'}>▶</button><button class="btn sm x" data-del title="Xoá đoạn" aria-label="Xoá đoạn ${i + 1}">✕</button></div>
    </div>`;
  }).join('');
  refresh();
}

/** Cập nhật phần chữ/thanh/tổng mà không dựng lại ô nhập (để không mất con trỏ khi đang gõ). */
function refresh() {
  const L = layout();
  document.querySelectorAll('#list .seg').forEach((el) => {
    const l = L[+el.dataset.i]; if (!l) return;
    el.classList.toggle('bad', !l.valid);
    el.querySelector('[data-range]').textContent = l.valid ? `${fmt(l.start)} → ${fmt(l.end)}${l.clipped ? ' (bị cắt cho vừa video)' : ''}` : (l.sec > 0 ? 'nằm ngoài video' : 'cần lớn hơn 0');
    const inp = el.querySelector('[data-sec]');
    if (inp.disabled) inp.value = r3(l.sec);
  });
  $('#count').textContent = st.rows.length ? `(${L.filter((l) => l.valid && st.rows[l.i].on !== false).length} sẽ được xuất)` : '';
  // thanh đoạn trên video
  if (dur) {
    $('#segbar').innerHTML = L.map((l) => {
      const w = l.valid ? (l.end - l.start) / dur * 100 : 0;
      return w > 0 ? `<i data-i="${l.i}" class="${st.rows[l.i].on === false ? 'off' : ''} ${l.i === sel ? 'sel' : ''}" style="width:${w}%;background:${COLORS[l.i % COLORS.length]}" title="Đoạn ${l.i + 1}: ${fmt(l.start)} → ${fmt(l.end)}">${w > 4 ? l.i + 1 : ''}</i>` : '';
    }).join('') + '<b id="head"></b>';
    moveHead();
  }
  // tổng kết
  const total = L.reduce((a, l) => a + l.sec, 0), used = r3((st.offset || 0) + total), rem = r3(dur - used);
  const out = L.filter((l) => !l.valid && l.sec > 0).length;
  let s = `Đã dùng <b>${fmt(used - (st.offset || 0))}</b> / video <b>${fmt(dur)}</b>`;
  if (st.offset > 0) s += ` (bắt đầu từ ${fmt(st.offset)})`;
  if (rem > 0.05) s += ` · còn dư <b>${fmt(rem)}</b> chưa chia`;
  if (rem < -0.05) s += ` · <span class="warn">vượt video ${fmt(-rem)}, đoạn cuối bị cắt${out ? `, ${out} đoạn nằm ngoài video sẽ bị bỏ` : ''}</span>`;
  if (L.some((l) => l.sec <= 0)) s += ` · <span class="bad">có đoạn 0 giây</span>`;
  $('#sum').innerHTML = st.rows.length ? s : 'Chưa có đoạn nào. Bấm “Thêm đoạn” hoặc dùng công cụ chia nhanh ở trên.';
  $('#go').disabled = running || !file || !L.some((l) => l.valid && st.rows[l.i].on !== false);
  $('#cRest').checked = !!st.rest;
}
function moveHead() {
  const v = $('#vid'), h = $('#head'); if (!h || !dur) return;
  h.style.left = Math.min(100, (v.currentTime / dur) * 100) + '%';
  $('#tcur').textContent = fmt(v.currentTime);
}

// ---------------------------------------------------------------- thao tác với danh sách đoạn
function setRows(rows, rest = false) { st.rows = rows.slice(0, MAX_ROWS); st.rest = rest; sel = -1; save(); renderList(); }
function makeEach(n) {
  if (!(n > 0) || !dur) return;
  const span = Math.max(0, dur - (st.offset || 0));
  const cnt = Math.min(MAX_ROWS, Math.max(1, Math.ceil(span / n - 1e-9)));
  if (Math.ceil(span / n - 1e-9) > MAX_ROWS) toast(`Chia mỗi ${n} giây sẽ có quá nhiều đoạn, chỉ tạo ${MAX_ROWS} đoạn đầu.`, true);
  const rows = Array.from({ length: cnt }, () => ({ sec: r3(n), on: true }));
  rows[cnt - 1].sec = r3(span - n * (cnt - 1)) || r3(n);
  setRows(rows, false);
}
function makeParts(k) {
  if (!(k >= 1) || !dur) return;
  k = Math.min(MAX_ROWS, Math.floor(k));
  const per = r3(Math.max(0, dur - (st.offset || 0)) / k);
  setRows(Array.from({ length: k }, () => ({ sec: per, on: true })), true);
}

$('#bEach').onclick = () => makeEach(parseFloat($('#qEach').value));
$('#bParts').onclick = () => makeParts(parseFloat($('#qParts').value));
$('#qStart').oninput = (e) => { st.offset = Math.max(0, parseFloat(e.target.value) || 0); save(); refresh(); };
$('#bAdd').onclick = () => {
  const last = st.rows[st.rows.length - 1];
  const L = layout(); const used = L.length ? L[L.length - 1].start + L[L.length - 1].sec : (st.offset || 0);
  const left = r3(dur - used);
  const sec = last ? last.sec : 10;
  st.rows.push({ sec: r3(left > 0.1 && left < sec ? left : sec), on: true });
  if (st.rest && st.rows.length > 1) { /* đoạn cuối mới sẽ lấy phần còn lại; đoạn trước giữ số giây đã nhập */ }
  save(); renderList();
  const li = document.querySelectorAll('#list .seg'); if (li.length) li[li.length - 1].scrollIntoView({ block: 'nearest' });
};
$('#cRest').onchange = (e) => {
  if (!e.target.checked && st.rows.length) { const l = layout(); st.rows[st.rows.length - 1].sec = r3(l[l.length - 1].sec) || 1; }
  st.rest = e.target.checked; save(); renderList();
};

$('#list').addEventListener('input', (e) => {
  const row = e.target.closest('.seg'); if (!row) return;
  const i = +row.dataset.i;
  if (e.target.matches('[data-sec]')) {
    const v = parseFloat(e.target.value);
    st.rows[i].sec = Number.isFinite(v) && v > 0 ? r3(v) : 0;
    save(); refresh();
  }
});
$('#list').addEventListener('change', (e) => {
  const row = e.target.closest('.seg'); if (!row) return;
  if (e.target.matches('[data-on]')) { st.rows[+row.dataset.i].on = e.target.checked; save(); refresh(); }
});
$('#list').addEventListener('click', (e) => {
  const row = e.target.closest('.seg'); if (!row) return;
  const i = +row.dataset.i;
  if (e.target.closest('[data-del]')) { st.rows.splice(i, 1); sel = -1; save(); renderList(); return; }
  if (e.target.closest('[data-play]')) { playSeg(i); return; }
  if (!e.target.matches('input')) { sel = i; document.querySelectorAll('#list .seg').forEach((el) => el.classList.toggle('sel', +el.dataset.i === i)); refresh(); }
});

// ---------------------------------------------------------------- phát thử đoạn
let stopAt = null;
function playSeg(i) {
  const l = layout()[i]; if (!l || !l.valid) return;
  const v = $('#vid'); sel = i; stopAt = l.end;
  v.currentTime = l.start; v.play().catch(() => {}); refresh();
}
$('#vid').addEventListener('timeupdate', () => {
  const v = $('#vid');
  if (stopAt != null && v.currentTime >= stopAt) { v.pause(); stopAt = null; }
  moveHead();
});
$('#vid').addEventListener('pause', () => { if (stopAt != null && $('#vid').currentTime < stopAt - 0.3) stopAt = null; });
$('#segbar').addEventListener('click', (e) => {
  const t = e.target.closest('i');
  const b = $('#segbar').getBoundingClientRect();
  const v = $('#vid');
  if (t) { sel = +t.dataset.i; refresh(); }
  v.currentTime = Math.max(0, Math.min(dur, ((e.clientX - b.left) / b.width) * dur));
});

// ---------------------------------------------------------------- chọn file
async function openFile(f) {
  if (!f) return;
  if (!/^video\//.test(f.type) && !/\.(mkv|mov|mp4|m4v|webm)$/i.test(f.name)) { toast('Hãy chọn file video (MP4, MOV, WebM, MKV).', true); return; }
  const prevName = $('#dname').textContent, prevInfo = $('#dinfo').textContent;
  $('#dname').textContent = f.name; $('#dinfo').textContent = 'Đang đọc file…';
  let p;
  try { p = await probe(f); } catch (e) {
    console.warn(e);
    toast(`Không đọc được “${f.name}”. Hãy thử file MP4, MOV, WebM hoặc MKV khác.`, true);
    $('#dname').textContent = prevName; $('#dinfo').textContent = prevInfo; // giữ nguyên video đang mở
    return;
  }
  file = f; info = p; dur = r3(p.duration);
  if (!(dur > 0)) { toast('Không xác định được độ dài video.', true); file = null; return; }
  if (videoUrl) URL.revokeObjectURL(videoUrl);
  videoUrl = URL.createObjectURL(f);
  const v = $('#vid'); v.src = videoUrl; $('#player').hidden = false;
  $('#tdur').textContent = fmt(dur);
  $('#dinfo').textContent = `${fmt(dur)} · ${p.w ? p.w + '×' + p.h + ' · ' : ''}${[p.vcodec, p.acodec].filter(Boolean).join(' + ')} · ${fmtSize(f.size)} (bấm để đổi file)`;
  $('#pnote').textContent = p.hasVideo ? 'Bấm ▶ ở từng đoạn để xem thử đoạn đó, hoặc bấm vào thanh màu để tua.' : 'File chỉ có âm thanh; vẫn tách được.';
  if (!$('#prefix').value) $('#prefix').placeholder = baseName();
  if (f.size > 1.5e9 && !dirHandle) toast('File lớn: nên bấm “Lưu thẳng vào thư mục” (Chrome/Edge) để không đầy bộ nhớ.');
  // giữ các đoạn đã lưu nếu còn vừa video, không thì tạo mặc định
  const L = st.rows.length ? layout() : [];
  const fits = st.rows.length && L.some((l) => l.valid);
  if (!fits) makeEach(dur <= 40 ? Math.max(1, Math.round(dur / 3)) : 10); else renderList();
  results = []; $('#results').hidden = true;
}
const baseName = () => (file ? file.name.replace(/\.[^.]+$/, '') : 'video').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80) || 'video';

const drop = $('#drop');
drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); openFile(e.dataTransfer.files[0]); });
$('#file').onchange = (e) => { openFile(e.target.files[0]); e.target.value = ''; };
drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#file').click(); } });
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => { if (!e.target.closest('#drop')) { e.preventDefault(); openFile(e.dataTransfer.files[0]); } });

// ---------------------------------------------------------------- tuỳ chọn
document.querySelectorAll('input[name=mode]').forEach((r) => { r.checked = r.value === st.mode; r.onchange = () => { st.mode = r.value; save(); }; });
$('#prefix').value = st.prefix || '';
$('#prefix').oninput = (e) => { st.prefix = e.target.value; save(); };
$('#qStart').value = st.offset || 0;
if (typeof window.showDirectoryPicker === 'function') $('#dirrow').hidden = false;
$('#bDir').onclick = async () => {
  try {
    dirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
    $('#dirname').textContent = `Các đoạn sẽ được lưu thẳng vào thư mục “${dirHandle.name}”, không cần tải từng file.`;
  } catch (_) { /* người dùng đóng hộp thoại */ }
};

// ---------------------------------------------------------------- tách
function fileName(i, ext) {
  const base = (st.prefix || '').trim().replace(/[\\/:*?"<>|]+/g, '_') || baseName();
  return `${base}_${String(i + 1).padStart(String(st.rows.length).length < 2 ? 2 : String(st.rows.length).length, '0')}.${ext}`;
}

function paintResults() {
  $('#results').hidden = !results.length;
  $('#rlist').innerHTML = results.map((r) => `<div class="res ${r.err ? 'err' : ''}">
    <div class="n">${esc(r.name)}<small>${r.err ? esc(r.err) : `${fmt(r.dur)} · ${fmtSize(r.size)}${r.saved ? ' · đã lưu vào thư mục' : ''}`}</small></div>
    ${r.url ? `<a href="${r.url}" download="${esc(r.name)}">Tải</a>` : ''}</div>`).join('');
  const withBlob = results.filter((r) => r.blob);
  $('#zip').hidden = withBlob.length < 2;
  $('#zipnote').textContent = withBlob.length >= 2 ? `ZIP gồm ${withBlob.length} file, không nén lại nên tạo rất nhanh.` : '';
}

async function run() {
  if (running || !file) return;
  const L = layout().filter((l) => l.valid && st.rows[l.i].on !== false);
  if (!L.length) return;
  running = true; handle = { cancelled: false };
  results.forEach((r) => r.url && URL.revokeObjectURL(r.url));
  results = [];
  $('#go').disabled = true; $('#prog').hidden = false; $('#results').hidden = false;
  const t0 = performance.now();
  for (let k = 0; k < L.length && !handle.cancelled; k++) {
    const l = L[k];
    const name0 = fileName(l.i, outFormatFor(file).ext);
    $('#ptext').textContent = `Đoạn ${l.i + 1} (${k + 1}/${L.length}) · ${fmt(l.start)} → ${fmt(l.end)}`;
    const upd = (p) => { $('#pbar').style.width = (((k + p) / L.length) * 100).toFixed(1) + '%'; };
    upd(0);
    try {
      const r = await cutSegment(file, l.start, l.end, { mode: st.mode, onProgress: upd, handle });
      const name = fileName(l.i, r.ext);
      const item = { name, blob: r.blob, size: r.blob.size, dur: l.end - l.start, url: null, saved: false };
      if (dirHandle) {
        try {
          const fh = await dirHandle.getFileHandle(name, { create: true });
          const w = await fh.createWritable(); await w.write(r.blob); await w.close();
          item.saved = true; item.blob = null; // đã ghi ra đĩa, giải phóng bộ nhớ
        } catch (e) { item.url = URL.createObjectURL(r.blob); toast('Không ghi được vào thư mục, đã chuyển sang tải thường: ' + e.message, true); }
      } else item.url = URL.createObjectURL(r.blob);
      results.push(item);
    } catch (e) {
      if (handle.cancelled) break;
      results.push({ name: name0, blob: null, size: 0, dur: 0, err: e && e.message ? e.message : String(e) });
    }
    paintResults();
  }
  $('#pbar').style.width = handle.cancelled ? $('#pbar').style.width : '100%';
  running = false; $('#prog').hidden = true; refresh();
  paintResults();
  const ok = results.filter((r) => !r.err).length;
  toast(handle.cancelled ? `Đã huỷ (xong ${ok} đoạn)` : `Xong ${ok}/${L.length} đoạn trong ${((performance.now() - t0) / 1000).toFixed(1)} giây`, ok < L.length && !handle.cancelled);
}
$('#go').onclick = run;
$('#cancel').onclick = () => { handle.cancelled = true; try { handle.cancel && handle.cancel(); } catch (_) { /* đã xong */ } };
$('#zip').onclick = async () => {
  const files = results.filter((r) => r.blob).map((r) => ({ name: r.name, blob: r.blob }));
  if (!files.length) return;
  $('#zip').disabled = true;
  try {
    const z = await makeZip(files);
    const a = document.createElement('a'); a.href = URL.createObjectURL(z); a.download = `${baseName()}_cac_doan.zip`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  } catch (e) { toast(e.message, true); } finally { $('#zip').disabled = false; }
};

renderList();
window.VS = { st, layout, openFile, run, get results() { return results; }, get dur() { return dur; }, makeEach, makeParts };
