// Vẽ một khung hình hoàn chỉnh (dùng chung cho xem trước và xuất): nền mờ + hình, phụ đề, text.
export const FONTS = [['Baloo 2', 'Baloo 2 (đậm, tròn)'], ['Roboto', 'Roboto'], ['Patrick Hand', 'Patrick Hand (viết tay)']];
const tiny = typeof document !== 'undefined' ? document.createElement('canvas') : null;
if (tiny) { tiny.width = 48; tiny.height = 48; }

export function drawFrame(ctx, W, H, src, sw, sh, o) {
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  if (src && sw > 0 && sh > 0) {
    const cover = Math.max(W / sw, H / sh), contain = Math.min(W / sw, H / sh);
    if (o.fit === 'fill') {
      ctx.drawImage(src, (W - sw * cover) / 2, (H - sh * cover) / 2, sw * cover, sh * cover);
    } else {
      if (o.fit === 'blur' && tiny) {
        const g = tiny.getContext('2d'), tw = tiny.width, th = Math.max(8, Math.round(tw * H / W));
        tiny.height = th; g.drawImage(src, (tw - sw * Math.max(tw / sw, th / sh)) / 2, (th - sh * Math.max(tw / sw, th / sh)) / 2, sw * Math.max(tw / sw, th / sh), sh * Math.max(tw / sw, th / sh));
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(tiny, 0, 0, tw, th, 0, 0, W, H);
        ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 0, W, H);
      }
      ctx.drawImage(src, (W - sw * contain) / 2, (H - sh * contain) / 2, sw * contain, sh * contain);
    }
  }
  if (o.caption && o.caption.text) drawCaption(ctx, W, H, o.caption.text, o.style);
  for (const t of o.texts || []) drawHook(ctx, W, H, t);
}

function words(text) {
  const out = []; let em = false;
  for (const raw of text.split(/\s+/)) {
    let w = '', any = false;
    for (const ch of raw) { if (ch === '*') { em = !em; continue; } w += ch; if (em) any = true; }
    if (w) out.push({ w, em: any });
  }
  return out;
}

function drawCaption(ctx, W, H, text, st) {
  const size = Math.round(W * st.size), fam = (e) => `${e ? 'italic ' : ''}${st.weight} ${size * (e ? st.emScale : 1)}px '${e ? st.font2 : st.font}', sans-serif`;
  const ws = words(text), maxW = W * 0.86, lines = [[]]; let lw = 0;
  for (const x of ws) {
    ctx.font = fam(x.em); const w = ctx.measureText(x.w + ' ').width;
    if (lw + w > maxW && lines[lines.length - 1].length) { lines.push([]); lw = 0; }
    lines[lines.length - 1].push({ ...x, wd: w }); lw += w;
  }
  const lh = size * 1.28, total = lines.length * lh;
  let y = H * st.y - total / 2 + lh / 2;
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.lineJoin = 'round';
  for (const ln of lines) {
    const w = ln.reduce((a, x) => a + x.wd, 0); let x = (W - w) / 2;
    for (const t of ln) {
      ctx.font = fam(t.em);
      if (st.strokeW > 0) { ctx.strokeStyle = st.stroke; ctx.lineWidth = size * st.strokeW; ctx.strokeText(t.w, x, y); }
      ctx.fillStyle = t.em ? st.color2 : st.color; ctx.fillText(t.w, x, y);
      x += t.wd;
    }
    y += lh;
  }
}

function drawHook(ctx, W, H, t) {
  const size = Math.round(W * t.size), lines = t.text.split('\n').slice(0, 4);
  ctx.font = `800 ${size}px '${t.font || 'Baloo 2'}', sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const lh = size * 1.18; let y = H * t.y - (lines.length * lh) / 2 + lh / 2;
  for (const ln of lines) {
    ctx.strokeStyle = t.stroke || '#000'; ctx.lineWidth = size * 0.14; ctx.strokeText(ln, W * t.x, y);
    ctx.fillStyle = t.color; ctx.fillText(ln, W * t.x, y); y += lh;
  }
  ctx.textAlign = 'left';
}
