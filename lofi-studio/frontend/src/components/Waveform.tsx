"use client";
import { useEffect, useRef } from "react";

/** Vẽ dạng sóng từ mảng đỉnh 0..1. progress/selStart/selEnd tính theo tỉ lệ 0..1. */
export function Waveform({ peaks, progress = 0, selStart, selEnd, height = 120, color = "#9B72FF", played = "#40C9FF", className, onSeek }: {
  peaks: number[]; progress?: number; selStart?: number; selEnd?: number; height?: number; color?: string; played?: string; className?: string; onSeek?: (f: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cv.clientWidth || 600;
    cv.width = w * dpr; cv.height = height * dpr;
    const ctx = cv.getContext("2d")!;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, height);
    if (selStart !== undefined && selEnd !== undefined) {
      ctx.fillStyle = "rgba(155,114,255,0.10)";
      ctx.fillRect(selStart * w, 0, (selEnd - selStart) * w, height);
    }
    const n = peaks.length || 1, bw = w / n, mid = height / 2;
    for (let i = 0; i < peaks.length; i++) {
      const x = i * bw, f = i / n;
      const h = Math.max(1, peaks[i] * (height * 0.46));
      const inSel = selStart === undefined || (f >= selStart && f <= (selEnd ?? 1));
      ctx.fillStyle = f <= progress ? played : color;
      ctx.globalAlpha = inSel ? 0.95 : 0.25;
      ctx.fillRect(x, mid - h, Math.max(1, bw * 0.7), h * 2);
    }
    ctx.globalAlpha = 1;
    if (progress > 0) { ctx.fillStyle = "#fff"; ctx.fillRect(progress * w - 1, 0, 2, height); }
  }, [peaks, progress, selStart, selEnd, height, color, played]);
  return (
    <canvas ref={ref} className={className} style={{ width: "100%", height }} aria-label="Dạng sóng âm thanh"
      onClick={onSeek ? (e) => { const b = (e.target as HTMLElement).getBoundingClientRect(); onSeek((e.clientX - b.left) / b.width); } : undefined} />
  );
}
