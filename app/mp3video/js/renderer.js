// Vẽ khung hình. Hàm renderFrame(ctx, t, data) là HÀM THUẦN THEO THỜI GIAN:
// kết quả chỉ phụ thuộc vào t và data, không đọc trạng thái nhạc đang phát.
// Nhờ vậy cùng một hàm dùng cho xem trước (theo audio.currentTime) và xuất file (theo chỉ số frame).
// File này KHÔNG dùng DOM, nên chạy được cả trong Web Worker (OffscreenCanvas).
import { bandsAt, frameIndex } from './analyzer.js';
import { lyricAt } from './lyrics.js';

export const EFFECTS = {
  bars: 'Thanh phổ dưới đáy',
  circular: 'Phổ tròn quanh ảnh bìa',
  wave: 'Đường sóng',
  bounce: 'Ảnh bìa nảy theo bass',
};

export const FONTS = {
  sans: { label: 'Không chân (hệ thống)', css: 'system-ui, "Segoe UI", Arial, sans-serif' },
  serif: { label: 'Có chân', css: 'Georgia, "Times New Roman", serif' },
  display: { label: 'Đậm nổi bật', css: 'Impact, "Arial Black", sans-serif' },
  mono: { label: 'Đơn cách', css: '"Courier New", Consolas, monospace' },
};

/** Tạo canvas: OffscreenCanvas trong Worker, canvas thường trên trang chính. */
export function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** Kích thước khung hình theo tỉ lệ và độ phân giải (cạnh ngắn). Luôn là số chẵn cho H.264. */
export function sizeFor(aspect, shortSide) {
  const [ar, br] = { '16:9': [16, 9], '9:16': [9, 16], '1:1': [1, 1] }[aspect] || [16, 9];
  let w, h;
  if (ar >= br) { h = shortSide; w = Math.round((shortSide * ar) / br); }
  else { w = shortSide; h = Math.round((shortSide * br) / ar); }
  const even = v => v + (v % 2);
  return { w: even(w), h: even(h) };
}

/** Vẽ ảnh kiểu "object-fit: cover" (cắt giữa) vào vùng (x, y, w, h). */
function drawCover(g, img, x, y, w, h) {
  const iw = img.width, ih = img.height;
  const s = Math.max(w / iw, h / ih);
  const dw = iw * s, dh = ih * s;
  g.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

/**
 * Chuẩn bị nền ĐÃ LÀM MỜ + PHỦ TỐI, vẽ một lần cho mỗi kích thước.
 * Làm mờ bằng cách thu nhỏ rồi phóng to (không cần ctx.filter, chạy được cả Safari cũ).
 * Trả về canvas để renderFrame dùng lại mỗi frame.
 */
export function prepareBackground(data) {
  const { w, h, settings: s, cover } = data;
  const c = makeCanvas(w, h), g = c.getContext('2d');
  g.fillStyle = '#05060a';
  g.fillRect(0, 0, w, h);
  if (cover) {
    const factor = Math.max(1, Math.round((s.blur / 100) * 24));
    if (factor > 1) {
      const small = makeCanvas(Math.max(1, Math.round(w / factor)), Math.max(1, Math.round(h / factor)));
      const sg = small.getContext('2d');
      drawCover(sg, cover, 0, 0, small.width, small.height);
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      g.drawImage(small, 0, 0, w, h);
    } else {
      drawCover(g, cover, 0, 0, w, h);
    }
  }
  // Lớp tối phủ nền để chữ và hình nổi rõ hơn
  g.fillStyle = `rgba(0,0,0,${(s.dim / 100) * 0.8})`;
  g.fillRect(0, 0, w, h);
  return c;
}

/** Màu chính dạng hex -> [r,g,b]. */
function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  const v = m ? parseInt(m[1], 16) : 0xff2e63;
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

/** Trung bình các dải thấp = năng lượng bass (0..1). */
function bassLevel(bands) {
  let s = 0;
  const n = Math.min(6, bands.length);
  for (let i = 0; i < n; i++) s += bands[i];
  return s / n;
}

// ---- Các kiểu hiệu ứng: mỗi kiểu là một hàm riêng ----

/** Thanh phổ dưới đáy: một thanh cho mỗi dải tần, đối xứng từ giữa ra. */
function drawBars(g, data, t, u) {
  const { w, h, settings: s } = data;
  const bands = bandsAt(data.analysis, t);
  const B = bands.length;
  const x0 = w * 0.06, span = w * 0.88, baseY = h * 0.76, maxH = h * 0.2;
  const gap = span / B;
  const bw = gap * 0.62;
  const [r, gg, b] = hexToRgb(s.color);
  for (let i = 0; i < B; i++) {
    const v = bands[i];
    const bh = Math.max(3 * u, v * maxH);
    g.fillStyle = `rgba(${r},${gg},${b},${0.45 + 0.55 * v})`;
    g.fillRect(x0 + i * gap, baseY - bh, bw, bh);
  }
}

/** Phổ tròn: các vạch toả ra quanh ảnh bìa hình tròn. */
function drawCircular(g, data, t, u) {
  const { w, h, settings: s, cover } = data;
  const bands = bandsAt(data.analysis, t);
  const B = bands.length;
  const cx = w / 2, cy = h * 0.38;
  const R = Math.min(w, h) * 0.16;
  const [r, gg, b] = hexToRgb(s.color);
  // Ảnh bìa tròn ở giữa
  if (cover) {
    g.save();
    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.clip();
    drawCover(g, cover, cx - R, cy - R, R * 2, R * 2);
    g.restore();
  }
  for (let i = 0; i < B; i++) {
    const ang = (i / B) * Math.PI * 2 - Math.PI / 2;
    const v = bands[i];
    const len = Math.max(4 * u, v * R * 0.85);
    const r0 = R + 14 * u, r1 = r0 + len;
    g.strokeStyle = `rgba(${r},${gg},${b},${0.5 + 0.5 * v})`;
    g.lineWidth = Math.max(2, (2 * Math.PI * R) / B * 0.55);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
    g.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
    g.stroke();
  }
}

/** Đường sóng: dạng sóng RMS quanh thời điểm hiện tại (±1,5 giây), vẽ đối xứng qua trục giữa. */
function drawWave(g, data, t, u) {
  const { w, h, settings: s, analysis: an } = data;
  const cy = h * 0.6, amp = h * 0.13;
  const f = frameIndex(an, t);
  const half = Math.round(an.fps * 1.5);
  const N = 160;
  const [r, gg, b] = hexToRgb(s.color);
  const pts = [];
  for (let k = 0; k < N; k++) {
    const idx = Math.min(an.frames - 1, Math.max(0, f + Math.round(((k / (N - 1)) - 0.5) * 2 * half)));
    pts.push(an.wave[idx]);
  }
  for (const sign of [1, -1]) {
    g.beginPath();
    for (let k = 0; k < N; k++) {
      const x = w * 0.04 + (k / (N - 1)) * w * 0.92;
      const y = cy + sign * pts[k] * amp;
      if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.strokeStyle = `rgba(${r},${gg},${b},${sign > 0 ? 1 : 0.5})`;
    g.lineWidth = Math.max(2, 4 * u);
    g.lineJoin = 'round';
    g.stroke();
  }
  // Vạch hiện tại
  g.fillStyle = 'rgba(255,255,255,0.8)';
  g.fillRect(w * 0.5 - 1 * u, cy - amp * 1.3, 2 * u, amp * 2.6);
}

/** Ảnh bìa nảy theo bass: phóng to nhẹ theo mức năng lượng dải thấp. */
function drawBounce(g, data, t, u) {
  const { w, h, settings: s, cover } = data;
  const bass = bassLevel(bandsAt(data.analysis, t));
  const [r, gg, b] = hexToRgb(s.color);
  const cx = w / 2, cy = h * 0.38;
  const S = Math.min(w, h) * 0.34 * (1 + bass * 0.12);
  const rad = 28 * u;
  g.save();
  g.shadowColor = `rgba(${r},${gg},${b},${0.5 + 0.5 * bass})`;
  g.shadowBlur = (30 + 60 * bass) * u;
  g.beginPath();
  g.roundRect ? g.roundRect(cx - S / 2, cy - S / 2, S, S, rad) : g.rect(cx - S / 2, cy - S / 2, S, S);
  g.clip();
  if (cover) drawCover(g, cover, cx - S / 2, cy - S / 2, S, S);
  g.restore();
}

/** Lớp chữ: tiêu đề, nghệ sĩ, lời bài hát, thanh tiến độ và đồng hồ. */
function drawOverlay(g, data, t, u) {
  const { w, h, settings: s } = data;
  const font = (FONTS[s.font] || FONTS.sans).css;
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.7)';
  g.shadowBlur = 12 * u;
  g.textBaseline = 'alphabetic';
  // Lời bài hát: một dòng ở phía trên, căn giữa
  const line = lyricAt(data.lyrics, t);
  if (line) {
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.font = `700 ${Math.round(46 * u)}px ${font}`;
    g.fillText(fit(g, line, w * 0.86), w / 2, h * 0.1);
  }
  // Tiêu đề và nghệ sĩ
  g.textAlign = 'left';
  g.fillStyle = '#ffffff';
  g.font = `800 ${Math.round(58 * u)}px ${font}`;
  g.fillText(fit(g, data.title || 'Không tên', w * 0.88), w * 0.06, h * 0.84);
  if (data.artist) {
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.font = `500 ${Math.round(34 * u)}px ${font}`;
    g.fillText(fit(g, data.artist, w * 0.88), w * 0.06, h * 0.84 + 44 * u);
  }
  // Thanh tiến độ và đồng hồ
  const ratio = data.duration > 0 ? Math.min(1, t / data.duration) : 0;
  if (s.showProgress) {
    const bx = w * 0.06, by = h * 0.93, bw = w * 0.88, bh = Math.max(4, 6 * u);
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.fillRect(bx, by, bw, bh);
    g.fillStyle = s.color;
    g.fillRect(bx, by, bw * ratio, bh);
  }
  if (s.showTimer) {
    g.textAlign = 'right';
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.font = `600 ${Math.round(28 * u)}px ${font}`;
    g.fillText(`${fmtTime(t)} / ${fmtTime(data.duration)}`, w * 0.94, h * 0.97);
  }
  g.restore();
}

/** Mm:ss cho đồng hồ. */
export function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Cắt chuỗi cho vừa chiều rộng maxW (thêm …). */
function fit(g, text, maxW) {
  if (g.measureText(text).width <= maxW) return text;
  let s = text;
  while (s.length > 1 && g.measureText(s + '…').width > maxW) s = s.slice(0, -1);
  return s + '…';
}

/**
 * Hàm vẽ chính. data gồm:
 *  w, h            kích thước khung
 *  settings        {effect, color, blur, dim, font, showProgress, showTimer}
 *  analysis        kết quả analyze() (bands, wave, fps, frames, bandCount)
 *  cover           ImageBitmap/ảnh bìa (hoặc null)
 *  bg              canvas nền đã chuẩn bị bằng prepareBackground (hoặc null)
 *  title, artist, duration, lyrics (từ parseLyrics)
 */
export function renderFrame(ctx, t, data) {
  const { w, h, settings: s } = data;
  const u = Math.min(w, h) / 1080; // đơn vị chuẩn: mọi cỡ chữ/nét tỉ lệ theo đây
  ctx.save();
  if (data.bg) ctx.drawImage(data.bg, 0, 0, w, h);
  else { ctx.fillStyle = '#05060a'; ctx.fillRect(0, 0, w, h); }
  switch (s.effect) {
    case 'circular': drawCircular(ctx, data, t, u); break;
    case 'wave': drawWave(ctx, data, t, u); break;
    case 'bounce': drawBounce(ctx, data, t, u); break;
    case 'bars':
    default: drawBars(ctx, data, t, u); break;
  }
  drawOverlay(ctx, data, t, u);
  ctx.restore();
}
