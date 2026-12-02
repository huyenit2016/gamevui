"use client";
import { useEffect, useRef, useState } from "react";
import { fmtTime, url } from "@/lib/api";
import type { Img, Timeline } from "@/lib/types";
import { coverRect, drawEffect, lightingAt, type Rect } from "./fx";

const imgCache = new Map<string, HTMLImageElement>();
function loadImg(src: string, onload: () => void) {
  let im = imgCache.get(src);
  if (!im) { im = new Image(); im.crossOrigin = "anonymous"; im.src = src; imgCache.set(src, im); }
  if (!im.complete) im.addEventListener("load", onload, { once: true });
  return im;
}

const POS: Record<string, [number, number, string, string]> = {
  top_left: [0, 0, "left", "top"], top_center: [0.5, 0, "center", "top"], top_right: [1, 0, "right", "top"], center: [0.5, 0.5, "center", "middle"],
  bottom_left: [0, 1, "left", "bottom"], bottom_center: [0.5, 1, "center", "bottom"], bottom_right: [1, 1, "right", "bottom"],
};
const FONTS: Record<string, string> = { sans: "Inter, system-ui, sans-serif", display: "Inter, system-ui, sans-serif", mono: "'JetBrains Mono', ui-monospace, monospace", serif: "Georgia, serif" };

function anchor(pos: string, x: number | undefined, y: number | undefined, W: number, H: number, m = 0.04) {
  const p = POS[pos];
  if (!p) return { x: (x ?? 0.5) * W, y: (y ?? 0.5) * H, align: "center" as CanvasTextAlign, base: "middle" as CanvasTextBaseline };
  const mm = H * m;
  return { x: p[0] === 0 ? mm : p[0] === 1 ? W - mm : W / 2, y: p[1] === 0 ? mm : p[1] === 1 ? H - mm : H / 2, align: p[2] as CanvasTextAlign, base: p[3] as CanvasTextBaseline };
}

function glowText(ctx: CanvasRenderingContext2D, txt: string, x: number, y: number, size: number, color: string, glow: number, alpha: number, font: string, box = 0) {
  ctx.save();
  ctx.font = `700 ${size}px ${font}`;
  if (box > 0) {
    const w = ctx.measureText(txt).width, pad = size / 3;
    const bx = ctx.textAlign === "right" ? x - w : ctx.textAlign === "center" ? x - w / 2 : x;
    const by = ctx.textBaseline === "bottom" ? y - size : ctx.textBaseline === "middle" ? y - size / 2 : y;
    ctx.fillStyle = `rgba(0,0,0,${box})`;
    ctx.beginPath(); ctx.roundRect(bx - pad, by - pad * 0.6, w + pad * 2, size + pad * 1.2, pad * 0.6); ctx.fill();
  }
  ctx.globalAlpha = alpha;
  if (glow > 0) { ctx.shadowColor = color; ctx.shadowBlur = size * 0.45 * glow; }
  ctx.fillStyle = color;
  ctx.fillText(txt, x, y);
  if (glow > 0) { ctx.shadowBlur = size * 0.15 * glow; ctx.fillText(txt, x, y); }
  ctx.restore();
}

export function countdownText(remaining: number, format: string) {
  const r = Math.max(0, Math.floor(remaining));
  if (format === "MM:SS") return `${String(Math.floor(r / 60)).padStart(2, "0")}:${String(r % 60).padStart(2, "0")}`;
  return fmtTime(r, true);
}

type Props = {
  tl: Timeline; images: Record<string, Img>; t: number; aspect: number; className?: string;
  /** Bật chế độ vẽ vùng hiệu ứng: kéo chuột trên khung → trả vùng theo toạ độ ẢNH nền (0..1) */
  onRegion?: (r: Rect) => void;
  regionPreview?: Rect | null;
};

export function PreviewCanvas({ tl, images, t, aspect, className, onRegion, regionPreview }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [, force] = useState(0);
  const drag = useRef<{ x: number; y: number; x2: number; y2: number } | null>(null);
  const tr = (k: string) => tl.tracks.find((x) => x.kind === k)!;

  const bgClip = tr("background").clips.filter((c) => c.start <= t && t < c.start + c.duration).at(-1) ?? tr("background").clips[0];
  const bgImg = bgClip?.asset_id ? images[bgClip.asset_id] : undefined;

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const W = cv.width, H = cv.height;
    const ctx = cv.getContext("2d")!;
    ctx.fillStyle = "#0b0d1a"; ctx.fillRect(0, 0, W, H);
    const iw = bgImg?.width ?? W, ih = bgImg?.height ?? H;
    const winRect = (r?: Rect | null): Rect | null => (r ? coverRect(r, iw, ih, W, H) : null);
    const regionOf = (c: { settings: Record<string, any> }, def: string): Rect | null => {
      const reg = c.settings.region || def;
      if (reg === "full") return null;
      if (reg === "custom" && c.settings.rects?.length) return winRect(c.settings.rects[0]);
      if (bgImg?.meta.window_rect) return winRect(bgImg.meta.window_rect as Rect);
      return [0, 0, 1, 0.55];
    };
    // nền
    if (bgImg) {
      const im = loadImg(url(bgImg.url), () => force((n) => n + 1));
      if (im.complete && im.naturalWidth) {
        const breathe = bgClip?.settings.motion === "breathe";
        const z = breathe ? 1.04 : 1;
        const s = Math.max(W / im.naturalWidth, H / im.naturalHeight) * z;
        const dw = im.naturalWidth * s, dh = im.naturalHeight * s;
        const P = 24, ox = breathe ? ((dw - W) / 2) * 0.7 * Math.sin((2 * Math.PI * t) / P) : 0, oy = breathe ? ((dh - H) / 2) * 0.7 * Math.cos((2 * Math.PI * t) / P) : 0;
        ctx.drawImage(im, (W - dw) / 2 - ox, (H - dh) / 2 - oy, dw, dh);
      }
    } else {
      ctx.fillStyle = "#7d80a8"; ctx.font = `${H * 0.04}px Inter, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("Kéo một ảnh vào track Background", W / 2, H / 2);
    }
    // ánh sáng
    for (const c of tr("lighting").muted ? [] : tr("lighting").clips) {
      const v = lightingAt(c.settings.kind, t, c.settings.strength ?? 0.6, c.settings.seed ?? 1);
      if (!v) continue;
      const r = regionOf(c, "window");
      ctx.save();
      ctx.globalCompositeOperation = v > 0 ? "lighter" : "multiply";
      ctx.fillStyle = v > 0 ? `rgba(210,220,255,${Math.min(1, v)})` : `rgba(${255 * (1 + v)},${255 * (1 + v)},${255 * (1 + v)},1)`;
      if (r) ctx.fillRect(r[0] * W, r[1] * H, r[2] * W, r[3] * H);
      if (c.settings.kind === "lightning" && v > 0) { ctx.fillStyle = `rgba(210,220,255,${Math.min(1, v * 0.35)})`; ctx.fillRect(0, 0, W, H); }
      else if (!r) ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    // hạt
    for (const k of ["rain", "environment"]) {
      const track = tr(k);
      if (track.muted) continue;
      track.clips.forEach((c, i) => {
        if (t < c.start || t >= c.start + c.duration) return;
        const r = regionOf(c, k === "rain" ? "window" : "full");
        ctx.save();
        if (r) { ctx.beginPath(); ctx.rect(r[0] * W, r[1] * H, r[2] * W, r[3] * H); ctx.clip(); }
        drawEffect(ctx, c.settings.kind, t - c.start, W, H, c.settings.intensity ?? 0.6, c.settings.seed ?? i + 1, c.opacity);
        ctx.restore();
      });
    }
    // logo
    const lg = tl.settings.logo;
    if (lg?.enabled) {
      const a = anchor(lg.position, undefined, undefined, W, H, 0.035);
      const size = H * (lg.size || 0.034);
      ctx.textAlign = a.align; ctx.textBaseline = "top";
      const y0 = a.base === "bottom" ? a.y - size * 1.7 : a.base === "middle" ? a.y - size * 0.8 : a.y;
      glowText(ctx, lg.text || "huyenit", a.x, y0, size, lg.color || "#B98CFF", lg.glow ?? 1, lg.opacity ?? 0.85, FONTS.display);
      if (lg.show_tagline) glowText(ctx, (lg.tagline || "").split("").join(" "), a.x, y0 + size * 1.25, size * 0.34, "#C9B8FF", 0.3, (lg.opacity ?? 0.85) * 0.75, FONTS.sans);
    }
    // chữ
    for (const c of tr("text").muted ? [] : tr("text").clips) {
      if (t < c.start || t >= c.start + c.duration || !c.settings.text) continue;
      const a = anchor(c.settings.position || "center", c.settings.x, c.settings.y, W, H);
      ctx.textAlign = a.align; ctx.textBaseline = a.base;
      glowText(ctx, c.settings.text, a.x, a.y, H * (c.settings.size ?? 0.05), c.settings.color || "#F4F4FF", c.settings.glow ?? 0.5, c.opacity, FONTS[c.settings.font] || FONTS.sans);
    }
    // đếm ngược
    const cd = tr("countdown").muted ? undefined : tr("countdown").clips[0];
    if (cd) {
      const s = cd.settings;
      const a = anchor(s.position || "bottom_right", s.x, s.y, W, H);
      ctx.textAlign = a.align; ctx.textBaseline = a.base;
      glowText(ctx, countdownText((s.seconds ?? tl.duration) - t, s.format || "HH:MM:SS"), a.x, a.y, H * (s.size ?? 0.05), s.color || "#E9DDFF",
        s.glow ?? 1, s.opacity ?? 0.95, FONTS[s.font] || FONTS.mono, s.bg_opacity ?? 0);
    }
    // vùng đang vẽ / đang chọn
    const showRect = (r: Rect, dash: boolean) => {
      ctx.save(); ctx.strokeStyle = "#40C9FF"; ctx.lineWidth = 2; if (dash) ctx.setLineDash([8, 6]);
      ctx.strokeRect(r[0] * W, r[1] * H, r[2] * W, r[3] * H); ctx.restore();
    };
    if (regionPreview) { const r = winRect(regionPreview); if (r) showRect(r, true); }
    if (drag.current) {
      const d = drag.current;
      showRect([Math.min(d.x, d.x2), Math.min(d.y, d.y2), Math.abs(d.x2 - d.x), Math.abs(d.y2 - d.y)], false);
    }
  });

  // toạ độ khung (0..1) → toạ độ ảnh (0..1), nghịch đảo của cover
  const toImage = (r: Rect): Rect => {
    const cv = ref.current!;
    const W = cv.width, H = cv.height, iw = bgImg?.width ?? W, ih = bgImg?.height ?? H;
    const s = Math.max(W / iw, H / ih), sw = iw * s, sh = ih * s, ox = (sw - W) / 2, oy = (sh - H) / 2;
    const x = (r[0] * W + ox) / sw, y = (r[1] * H + oy) / sh;
    return [x, y, (r[2] * W) / sw, (r[3] * H) / sh].map((v) => Math.round(Math.max(0, Math.min(1, v)) * 1000) / 1000) as Rect;
  };
  const pos = (e: React.PointerEvent) => {
    const b = ref.current!.getBoundingClientRect();
    return [Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)), Math.max(0, Math.min(1, (e.clientY - b.top) / b.height))];
  };

  const W = 1280, H = Math.round(W / aspect);
  return (
    <canvas ref={ref} width={W} height={H} data-testid="preview"
      className={className} style={{ aspectRatio: `${W}/${H}`, cursor: onRegion ? "crosshair" : undefined, touchAction: onRegion ? "none" : undefined }}
      onPointerDown={onRegion ? (e) => { const [x, y] = pos(e); drag.current = { x, y, x2: x, y2: y }; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); force((n) => n + 1); } : undefined}
      onPointerMove={onRegion ? (e) => { if (!drag.current) return; const [x, y] = pos(e); drag.current.x2 = x; drag.current.y2 = y; force((n) => n + 1); } : undefined}
      onPointerUp={onRegion ? () => {
        const d = drag.current; drag.current = null;
        if (d && Math.abs(d.x2 - d.x) > 0.02 && Math.abs(d.y2 - d.y) > 0.02) onRegion(toImage([Math.min(d.x, d.x2), Math.min(d.y, d.y2), Math.abs(d.x2 - d.x), Math.abs(d.y2 - d.y)]));
        force((n) => n + 1);
      } : undefined} />
  );
}
