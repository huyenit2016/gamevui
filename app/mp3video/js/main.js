// Điểm vào của ứng dụng: gắn giao diện, giữ trạng thái và điều phối các module.
// Mọi file người dùng chọn chỉ được đọc trong trình duyệt (không có lệnh tải lên nào).
import { createAudioContext, loadAudio } from './audio-loader.js';
import { analyze } from './analyzer.js';
import { parseLyrics } from './lyrics.js';
import { Preview } from './preview.js';
import { sizeFor, fmtTime } from './renderer.js';
import { pickWebCodecs, startWebCodecsExport } from './exporter-webcodecs.js';
import { startMediaRecorderExport } from './exporter-mediarecorder.js';

const $ = id => document.getElementById(id);
const FPS = 30;

/** Trạng thái ứng dụng. */
const S = {
  channels: null, sampleRate: 44100, numberOfChannels: 2, duration: 0,
  analysis: null,        // kết quả analyze()
  coverBitmap: null,     // ảnh bìa đã giải mã (ImageBitmap)
  coverFile: null,
  lyrics: null,          // mảng dòng lời đã parse
  downloadUrl: '',
  exporting: null,       // handle đang xuất (có cancel)
};

const audioCtx = { ctx: null, get() { return this.ctx || (this.ctx = createAudioContext()); } };

// ---- Cài đặt đọc từ giao diện ----
function readSettings() {
  return {
    effect: $('effect').value,
    color: $('color').value,
    blur: +$('blur').value,
    dim: +$('dim').value,
    font: $('font').value,
    showProgress: $('showProgress').checked,
    showTimer: $('showTimer').checked,
  };
}
function aspect() { return document.querySelector('#aspectSeg button.on').dataset.v; }
function outputSize() { return sizeFor(aspect(), +$('quality').value); }

/** Dữ liệu cho renderFrame: kích thước đầy đủ (xem trước sẽ tự thu nhỏ). */
function buildData(w, h) {
  return {
    w, h,
    settings: readSettings(),
    analysis: S.analysis,
    cover: S.coverBitmap,
    title: $('title').value.trim(),
    artist: $('artist').value.trim(),
    duration: S.duration,
    lyrics: S.lyrics,
  };
}

function setStatus(msg, isErr = false) {
  const el = $('status');
  el.textContent = msg;
  el.style.color = isErr ? 'var(--pink)' : '';
}

/** Vẽ lại xem trước sau khi đổi bất kỳ thiết lập nào. */
function refreshPreview() {
  if (!S.analysis) return;
  const { w, h } = outputSize();
  const frame = $('frame');
  frame.classList.toggle('v', aspect() === '9:16');
  frame.classList.toggle('s', aspect() === '1:1');
  frame.classList.add('has');
  preview.setData(buildData(w, h));
}

// ---- Đọc file ----

/** Tách "Nghệ sĩ - Tên bài" từ tên file; nếu không có dấu " - " thì coi cả tên là tiêu đề. */
function guessMeta(fileName) {
  const base = fileName.replace(/\.[^.]+$/, '').trim();
  const m = base.split(/\s[-–]\s/);
  if (m.length >= 2) return { artist: m[0].trim(), title: m.slice(1).join(' - ').trim() };
  return { artist: '', title: base };
}

async function onAudioFile(file) {
  if (!file) return;
  setStatus('Đang giải mã và phân tích âm thanh…');
  $('btnExport').disabled = true;
  $('audioName').textContent = file.name;
  $('dropAudio').classList.add('ok');
  try {
    // Nhường một nhịp để trình duyệt vẽ dòng trạng thái trước khi tính toán nặng
    await new Promise(r => setTimeout(r, 30));
    const dec = await loadAudio(file, audioCtx.get());
    S.channels = dec.channels;
    S.sampleRate = dec.sampleRate;
    S.numberOfChannels = dec.numberOfChannels;
    S.duration = dec.duration;
    S.analysis = analyze(dec.channels, dec.sampleRate, { fps: FPS });
    // Đường dẫn audio cho xem trước
    if (preview.url) URL.revokeObjectURL(preview.url);
    preview.url = URL.createObjectURL(file);
    $('audio').src = preview.url;
    const meta = guessMeta(file.name);
    if (!$('title').value.trim() || $('title').dataset.auto === '1') { $('title').value = meta.title; $('title').dataset.auto = '1'; }
    if (!$('artist').value.trim() || $('artist').dataset.auto === '1') { $('artist').value = meta.artist; $('artist').dataset.auto = '1'; }
    $('autoHint').textContent = meta.artist ? `Đoán từ tên file: "${meta.artist}" – "${meta.title}". Bạn có thể sửa.` : 'Không đoán được nghệ sĩ từ tên file. Bạn có thể nhập tay.';
    $('seek').max = S.duration.toFixed(2);
    $('seek').disabled = false;
    $('btnPlay').disabled = false;
    $('btnExport').disabled = false;
    $('empty').hidden = true;
    refreshPreview();
    setStatus(`Đã sẵn sàng: ${fmtTime(S.duration)} · ${dec.numberOfChannels} kênh · ${dec.sampleRate} Hz`);
  } catch (err) {
    console.error(err);
    setStatus('Không đọc được file âm thanh này. Hãy thử file MP3 hoặc WAV khác.', true);
  }
}

async function onCoverFile(file) {
  if (!file) return;
  try {
    S.coverFile = file;
    S.coverBitmap = await createImageBitmap(file);
    $('coverName').textContent = file.name;
    $('dropCover').classList.add('ok');
    refreshPreview();
  } catch (err) {
    console.error(err);
    setStatus('Không đọc được ảnh nền.', true);
  }
}

async function onLyricsFile(file) {
  if (!file) return;
  try {
    S.lyrics = parseLyrics(await file.text());
    $('lyricsName').textContent = `${file.name} (${S.lyrics.length} dòng)`;
    $('dropLyrics').classList.add('ok');
    refreshPreview();
  } catch (err) {
    console.error(err);
    setStatus('Không đọc được file lời.', true);
  }
}

/** Kéo-thả: gắn cho một khung. */
function bindDrop(id, input, handler) {
  const box = $(id);
  box.addEventListener('click', () => input.click());
  box.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  input.addEventListener('change', () => handler(input.files[0]));
  box.addEventListener('dragover', e => { e.preventDefault(); box.classList.add('over'); });
  box.addEventListener('dragleave', () => box.classList.remove('over'));
  box.addEventListener('drop', e => {
    e.preventDefault();
    box.classList.remove('over');
    const f = e.dataTransfer.files[0];
    if (f) handler(f);
  });
}

// ---- Xem trước ----
const preview = new Preview($('preview'), $('audio'), t => {
  $('timeTxt').textContent = `${fmtTime(t)} / ${fmtTime(S.duration)}`;
  if (!$('seek').matches(':active')) $('seek').value = t;
});
preview.url = '';

$('btnPlay').addEventListener('click', () => {
  const a = $('audio');
  if (a.paused) a.play().catch(() => setStatus('Trình duyệt chặn phát âm thanh. Bấm lại để phát.', true));
  else a.pause();
});
$('audio').addEventListener('play', () => { $('btnPlay').textContent = '❚❚'; });
$('audio').addEventListener('pause', () => { $('btnPlay').textContent = '▶'; });
$('audio').addEventListener('ended', () => { $('btnPlay').textContent = '▶'; });
$('seek').addEventListener('input', e => {
  $('audio').currentTime = +e.target.value;
  preview.draw();
});

// ---- Điều khiển giao diện ----
bindDrop('dropAudio', $('fAudio'), onAudioFile);
bindDrop('dropCover', $('fCover'), onCoverFile);
bindDrop('dropLyrics', $('fLyrics'), onLyricsFile);

for (const b of document.querySelectorAll('#aspectSeg button')) {
  b.addEventListener('click', () => {
    document.querySelectorAll('#aspectSeg button').forEach(x => x.classList.toggle('on', x === b));
    refreshPreview();
  });
}
for (const id of ['effect', 'color', 'blur', 'dim', 'font', 'showProgress', 'showTimer', 'quality', 'title', 'artist']) {
  const el = $(id);
  el.addEventListener('input', () => {
    if (id === 'blur') $('blurV').textContent = el.value;
    if (id === 'dim') $('dimV').textContent = el.value;
    if (id === 'title' || id === 'artist') el.dataset.auto = '0';
    refreshPreview();
  });
  el.addEventListener('change', () => refreshPreview());
}

// ---- Xuất video ----

/** Cập nhật thanh tiến độ và thời gian còn lại. */
function showProgress(done, total, startedAt) {
  const pct = Math.min(100, Math.round((done / total) * 100));
  $('progBar').style.width = pct + '%';
  $('progText').textContent = `${pct}% · ${done}/${total} khung`;
  const elapsed = (performance.now() - startedAt) / 1000;
  if (done > 0 && done < total) {
    const eta = (elapsed / done) * (total - done);
    $('progEta').textContent = `còn khoảng ${fmtTime(eta)}`;
  } else {
    $('progEta').textContent = '';
  }
}

function setExporting(on) {
  $('btnExport').disabled = on || !S.analysis;
  $('progBox').hidden = !on;
  $('btnCancel').hidden = !on;
  if (on) { $('progBar').style.width = '0%'; $('progText').textContent = '0%'; $('progEta').textContent = ''; }
  window.onbeforeunload = on ? () => 'Video đang được xuất, bạn có chắc muốn rời trang?' : null;
}

function filenameFor(ext) {
  const base = ($('title').value.trim() || 'video').replace(/[\\/:*?"<>|\x00-\x1f]+/g, '').slice(0, 80).trim() || 'video';
  return `${base}.${ext}`;
}

/** Chép dữ liệu cần thiết sang Worker (chuyển quyền sở hữu bộ nhớ để không sao chép lớn). */
async function buildPayload(w, h, cfg) {
  const coverBitmap = S.coverFile ? await createImageBitmap(S.coverFile) : null;
  return {
    w, h, fps: FPS, duration: S.duration, cfg,
    sampleRate: S.sampleRate, numberOfChannels: S.numberOfChannels,
    channels: S.channels.map(c => c.slice()),
    settings: readSettings(),
    analysis: {
      fps: S.analysis.fps, frames: S.analysis.frames, bandCount: S.analysis.bandCount, duration: S.analysis.duration,
      bands: S.analysis.bands.slice(), wave: S.analysis.wave.slice(),
    },
    cover: coverBitmap,
    title: $('title').value.trim(),
    artist: $('artist').value.trim(),
    lyrics: S.lyrics,
  };
}

function finishWithBlob(blob, ext) {
  if (S.downloadUrl) URL.revokeObjectURL(S.downloadUrl);
  S.downloadUrl = URL.createObjectURL(blob);
  const a = $('btnDownload');
  a.href = S.downloadUrl;
  a.download = filenameFor(ext);
  a.hidden = false;
  a.textContent = `Tải ${a.download} (${(blob.size / 1048576).toFixed(1)} MB)`;
}

/** Xuất bằng MediaRecorder (dự phòng): chạy theo thời gian thực. */
async function exportWithRecorder(w, h) {
  $('fallbackWarn').hidden = false;
  $('fallbackWarn').textContent = 'Trình duyệt này không hỗ trợ bộ mã hoá WebCodecs. Đang dùng MediaRecorder: video sẽ chạy bằng thời gian thực và BẠN PHẢI GIỮ TAB MỞ cho đến khi xong.';
  const started = performance.now();
  const handle = startMediaRecorderExport({
    w, h, fps: FPS, duration: S.duration,
    channels: S.channels, sampleRate: S.sampleRate,
    data: buildData(w, h),
    onProgress: (done, total) => showProgress(done, total, started),
  });
  S.exporting = handle;
  const res = await handle.promise;
  return res;
}

async function onExport() {
  if (!S.analysis || S.exporting) return;
  const { w, h } = outputSize();
  setExporting(true);
  $('btnDownload').hidden = true;
  $('fallbackWarn').hidden = true;
  setStatus(`Đang xuất ${w}×${h}…`);
  const total = Math.max(1, Math.round(S.duration * FPS));
  let result = null;
  try {
    const cfg = await pickWebCodecs(w, h, S.sampleRate, S.numberOfChannels);
    if (cfg) {
      const started = performance.now();
      const payload = await buildPayload(w, h, cfg);
      const handle = startWebCodecsExport(payload, {
        onProgress: (done, tot) => showProgress(done, tot || total, started),
      });
      S.exporting = handle;
      try {
        result = await handle.promise;
      } catch (err) {
        if (err && err.cancelled) throw err;
        // Lỗi trong quá trình mã hoá: thử lại bằng MediaRecorder
        console.warn('WebCodecs lỗi, chuyển sang MediaRecorder:', err);
        result = await exportWithRecorder(w, h);
      }
    } else {
      result = await exportWithRecorder(w, h);
    }
    finishWithBlob(result.blob, result.ext);
    setStatus(`Xong: ${result.mode === 'webcodecs' ? 'xuất nhanh bằng WebCodecs' : 'xuất bằng MediaRecorder'}. Bấm nút tải về bên dưới.`);
  } catch (err) {
    if (err && err.cancelled) setStatus('Đã hủy xuất video.');
    else { console.error(err); setStatus('Xuất video thất bại: ' + (err && err.message ? err.message : err), true); }
  } finally {
    S.exporting = null;
    setExporting(false);
  }
}

$('btnExport').addEventListener('click', onExport);
$('btnCancel').addEventListener('click', () => {
  if (S.exporting && S.exporting.cancel) S.exporting.cancel();
});

// Tự kiểm tra hỗ trợ khi tải trang để báo sớm cho người dùng
(async () => {
  const cfg = await pickWebCodecs(1280, 720, 48000, 2).catch(() => null);
  if (!cfg) {
    $('fallbackWarn').hidden = false;
    $('fallbackWarn').textContent = 'Trình duyệt này chưa hỗ trợ WebCodecs (cần Chrome/Edge mới). Xuất video sẽ dùng MediaRecorder và phải giữ tab mở.';
  }
})();
