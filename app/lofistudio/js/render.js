// Vẽ một khung hình hoàn chỉnh tại thời điểm t. Dùng chung cho xem trước (trang chính) và xuất (Worker).
import { EFFECTS, LIGHTS, coverRect, drawEffect, lightAt, pomoPhase } from './fx.js';

export function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

const POS = {
  top_left: [0, 0], top_center: [0.5, 0], top_right: [1, 0], center: [0.5, 0.5],
  bottom_left: [0, 1], bottom_center: [0.5, 1], bottom_right: [1, 1],
};
export const FONT_UI = "'Baloo 2', 'Roboto', system-ui, sans-serif";
export const FONT_NUM = "'Roboto', system-ui, sans-serif";

/** Vẽ chữ có quầng sáng neon lên một canvas vừa khít, trả canvas (để vẽ lại nhiều lần không tốn). */
function textSprite(lines, color, glow, opacity, bg) {
  const pad = Math.ceil(Math.max(...lines.map((l) => l.size)) * (0.5 + glow * 0.4));
  const m = makeCanvas(4, 4).getContext('2d');
  let w = 0, h = 0;
  for (const l of lines) {
    m.font = `${l.weight || 700} ${l.size}px ${l.font}`;
    l.w = m.measureText(l.text).width;
    w = Math.max(w, l.w);
    h += l.size * (l.lh || 1.25);
  }
  const c = makeCanvas(Math.ceil(w + pad * 2), Math.ceil(h + pad * 2));
  const ctx = c.getContext('2d');
  if (bg > 0) {
    ctx.fillStyle = `rgba(0,0,0,${bg})`;
    const r = pad * 0.6;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(pad * 0.35, pad * 0.35, c.width - pad * 0.7, c.height - pad * 0.7, r);
    else ctx.rect(pad * 0.35, pad * 0.35, c.width - pad * 0.7, c.height - pad * 0.7);
    ctx.fill();
  }
  let y = pad;
  ctx.textBaseline = 'top';
  for (const l of lines) {
    ctx.font = `${l.weight || 700} ${l.size}px ${l.font}`;
    ctx.globalAlpha = opacity * (l.alpha ?? 1);
    ctx.fillStyle = l.color || color;
    const x = l.align === 'center' ? (c.width - l.w) / 2 : l.align === 'right' ? c.width - pad - l.w : pad;
    if (glow > 0) {
      ctx.shadowColor = l.color || color;
      ctx.shadowBlur = l.size * 0.5 * glow;
      ctx.fillText(l.text, x, y);
      ctx.shadowBlur = l.size * 0.18 * glow;
    }
    ctx.fillText(l.text, x, y);
    ctx.shadowBlur = 0;
    y += l.size * (l.lh || 1.25);
  }
  return { c, pad };
}

function place(sprite, pos, x, y, W, H, margin = 0.035) {
  const [ax, ay] = POS[pos] || [x ?? 0.5, y ?? 0.5];
  const mm = Math.round(H * margin) - sprite.pad * 0.6;
  const cx = POS[pos] ? (ax === 0 ? mm : ax === 1 ? W - sprite.c.width - mm : (W - sprite.c.width) / 2) : ax * W - sprite.c.width / 2;
  const cy = POS[pos] ? (ay === 0 ? mm : ay === 1 ? H - sprite.c.height - mm : (H - sprite.c.height) / 2) : ay * H - sprite.c.height / 2;
  return [Math.round(cx), Math.round(cy)];
}

export function countdownText(remaining, format) {
  const r = Math.max(0, Math.floor(remaining));
  const p = (n) => String(n).padStart(2, '0');
  if (format === 'MM:SS') return `${p(Math.floor(r / 60))}:${p(r % 60)}`;
  return `${p(Math.floor(r / 3600))}:${p(Math.floor((r % 3600) / 60))}:${p(r % 60)}`;
}

/**
 * Tạo bộ vẽ cho kích thước W×H.
 * @param bg ảnh nền (ImageBitmap / HTMLImageElement / canvas) hoặc null
 * @param st trạng thái dự án (xem main.js DEFAULT)
 */
export function createRenderer({ W, H, bg, st, duration }) {
  const iw = bg ? bg.width : W, ih = bg ? bg.height : H;
  const breathe = st.scene.motion === 'breathe', zoomIn = st.scene.motion === 'zoom';
  // nền co giãn MỘT lần (phóng 4% nếu có trôi nhẹ, 5% nếu zoom chậm)
  const z = breathe ? 1.04 : zoomIn ? 1.05 : 1;
  const bw = Math.round(W * z), bh = Math.round(H * z);
  const bgc = makeCanvas(bw, bh);
  {
    const g = bgc.getContext('2d');
    g.fillStyle = '#0b0d1a'; g.fillRect(0, 0, bw, bh);
    if (bg) {
      const k = Math.max(bw / iw, bh / ih);
      g.imageSmoothingQuality = 'high';
      g.drawImage(bg, (bw - iw * k) / 2, (bh - ih * k) / 2, iw * k, ih * k);
    }
  }
  // vùng (theo khung) + mặt nạ viền mềm, cache theo khoá
  const winRect = st.scene.window ? coverRect(st.scene.window, iw, ih, W, H) : [0, 0, 1, 0.55];
  const regionOf = (it, def) => {
    const r = it.region || def;
    if (r === 'full') return null;
    if (r === 'custom' && it.rect) return coverRect(it.rect, iw, ih, W, H);
    return winRect;
  };
  const masks = new Map();
  const maskFor = (r) => {
    const key = r.map((v) => v.toFixed(4)).join(',');
    let m = masks.get(key);
    if (m) return m;
    m = makeCanvas(W, H);
    const g = m.getContext('2d');
    const f = Math.max(2, Math.round(Math.max(W, H) * 0.012));
    try { g.filter = `blur(${f}px)`; } catch (_) { /* Safari: không có filter → viền cứng */ }
    g.fillStyle = '#fff';
    g.fillRect(r[0] * W, r[1] * H, r[2] * W, r[3] * H);
    g.filter = 'none';
    masks.set(key, m);
    return m;
  };
  const layer = makeCanvas(W, H);
  const lc = layer.getContext('2d');

  // nhóm hiệu ứng theo vùng để mỗi vùng chỉ trộn một lần
  const groups = new Map();
  st.effects.filter((e) => e.on && EFFECTS[e.kind]).forEach((e, i) => {
    const r = regionOf(e, EFFECTS[e.kind].region);
    const key = r ? r.join(',') : 'full';
    if (!groups.has(key)) groups.set(key, { r, list: [] });
    groups.get(key).list.push({ ...e, seed: e.seed ?? i + 1 });
  });
  const lights = st.lights.filter((l) => l.on && LIGHTS[l.kind]).map((l) => ({ ...l, r: regionOf(l, LIGHTS[l.kind].region) }));

  // chữ tĩnh: logo
  const lg = st.logo;
  const logo = lg.on ? textSprite([
    { text: lg.text || 'huyenit', size: Math.round(H * lg.size), font: FONT_UI, weight: 800 },
    ...(lg.tagOn && lg.tag ? [{ text: lg.tag.split('').join(' '), size: Math.max(9, Math.round(H * lg.size * 0.34)), font: FONT_NUM, weight: 600, alpha: 0.78, color: '#d4c6ff', lh: 1.4 }] : []),
  ], lg.color, lg.glow, lg.opacity, 0) : null;
  let cdKey = '', cdSprite = null;
  let titleSprite = null;
  const ti = st.title;
  if (ti.on && ti.text.trim()) {
    titleSprite = textSprite(ti.text.split('\n').slice(0, 3).map((t) => ({ text: t, size: Math.round(H * ti.size), font: FONT_UI, weight: 800, align: 'center' })), ti.color, ti.glow, 1, 0);
  }

  /** opts.fade=false: bỏ mờ vào/ra (xem trước khi đang dừng, để không thấy khung đen ở giây 0). */
  return function renderFrame(ctx, t, opts) {
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    // nền
    if (breathe) {
      const P = 24;
      ctx.drawImage(bgc, -((bw - W) / 2) * (1 + 0.7 * Math.sin((2 * Math.PI * t) / P)), -((bh - H) / 2) * (1 + 0.7 * Math.cos((2 * Math.PI * t) / P)));
    } else if (zoomIn) {
      // zoom chậm vào giữa ảnh trong suốt video (Ken Burns), mượt dần vào/ra
      const u = Math.max(0, Math.min(1, t / Math.max(1, duration))), e = u * u * (3 - 2 * u), zf = 1 + 0.05 * e;
      const sw = bw / z / zf, sh = bh / z / zf;
      ctx.drawImage(bgc, (bw - sw) / 2, (bh - sh) / 2, sw, sh, 0, 0, W, H);
    } else ctx.drawImage(bgc, 0, 0);

    // ánh sáng
    for (const l of lights) {
      const v = lightAt(l.kind, t, l.strength, l.seed || 1);
      if (Math.abs(v) < 0.002) continue;
      const pos = v > 0;
      const col = pos ? `rgba(215,222,255,${Math.min(1, v)})` : `rgba(0,0,0,${Math.min(1, -v)})`;
      if (l.kind === 'lightning') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(215,222,255,${Math.min(1, v * 0.35)})`;
        ctx.fillRect(0, 0, W, H);
      }
      if (l.kind === 'fire') {
        // ánh lửa ấm
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255,150,60,${Math.min(1, Math.max(0, v))})`;
      } else {
        ctx.globalCompositeOperation = pos ? 'lighter' : 'source-over';
        ctx.fillStyle = col;
      }
      if (l.r) {
        lc.globalCompositeOperation = 'source-over';
        lc.clearRect(0, 0, W, H);
        lc.fillStyle = ctx.fillStyle;
        lc.fillRect(0, 0, W, H);
        lc.globalCompositeOperation = 'destination-in';
        lc.drawImage(maskFor(l.r), 0, 0);
        ctx.drawImage(layer, 0, 0);
      } else ctx.fillRect(0, 0, W, H);
    }

    // hạt
    for (const g of groups.values()) {
      lc.globalCompositeOperation = 'source-over';
      lc.globalAlpha = 1;
      lc.clearRect(0, 0, W, H);
      for (const e of g.list) {
        lc.globalAlpha = e.opacity;
        drawEffect(lc, e.kind, t, W, H, e.intensity, e.seed);
      }
      lc.globalAlpha = 1;
      if (g.r) { lc.globalCompositeOperation = 'destination-in'; lc.drawImage(maskFor(g.r), 0, 0); }
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(layer, 0, 0);
    }
    ctx.globalCompositeOperation = 'source-over';

    // tiêu đề (mờ vào/ra 0,8 s)
    if (titleSprite) {
      const a = Math.max(0, Math.min(1, (t - ti.start) / 0.8, (ti.start + ti.dur - t) / 0.8));
      if (a > 0) {
        const [x, y] = place(titleSprite, ti.pos, ti.x, ti.y, W, H);
        ctx.globalAlpha = a; ctx.drawImage(titleSprite.c, x, y); ctx.globalAlpha = 1;
      }
    }
    if (logo) { const [x, y] = place(logo, lg.pos, null, null, W, H); ctx.drawImage(logo.c, x, y); }
    // đồng hồ: tính theo từng khung, chỉ vẽ lại sprite khi chữ đổi
    const cd = st.countdown;
    if (cd.on) {
      let txt, label = '', brk = false;
      if (cd.mode === 'pomodoro') {
        const ph = pomoPhase(t, cd.work * 60, cd.brk * 60);
        txt = countdownText(ph.rem, ph.rem >= 3600 ? 'HH:MM:SS' : 'MM:SS'); brk = ph.kind === 'break';
        label = brk ? 'NGHỈ GIẢI LAO' : 'TẬP TRUNG · VÒNG ' + ph.n;
      } else txt = countdownText((cd.seconds || duration) - t, cd.format);
      const key = label + '|' + txt;
      if (key !== cdKey) {
        cdKey = key;
        const size = Math.round(H * cd.size);
        const lines = [];
        if (label) lines.push({ text: label, size: Math.round(size * 0.4), font: FONT_UI, weight: 800, align: 'center', lh: 1.15, color: brk ? '#8CF5D2' : cd.color, alpha: 0.9 });
        lines.push({ text: txt, size, font: FONT_NUM, weight: 700, align: label ? 'center' : undefined, color: brk ? '#8CF5D2' : undefined });
        cdSprite = textSprite(lines, cd.color, cd.glow, cd.opacity, cd.bg);
      }
      const [x, y] = place(cdSprite, cd.pos, null, null, W, H);
      ctx.drawImage(cdSprite.c, x, y);
    }
    // mờ vào/ra toàn video
    const useFade = !opts || opts.fade !== false;
    const fi = useFade ? st.fade.in : 0, fo = useFade ? st.fade.out : 0;
    let dark = 0;
    if (fi > 0 && t < fi) dark = 1 - t / fi;
    if (fo > 0 && t > duration - fo) dark = Math.max(dark, (t - (duration - fo)) / fo);
    if (dark > 0) { ctx.fillStyle = `rgba(0,0,0,${Math.min(1, dark)})`; ctx.fillRect(0, 0, W, H); }
  };
}

