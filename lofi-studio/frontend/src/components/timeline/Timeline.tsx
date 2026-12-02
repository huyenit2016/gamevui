"use client";
import { CloudLightning, CloudRain, Eye, EyeOff, Image as ImageIcon, Music2, Sparkles, Timer, Type, Volume2, VolumeX, Waves, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api, fmtTime, url } from "@/lib/api";
import { useEditor } from "@/lib/store";
import type { Clip, TrackKind } from "@/lib/types";
import { cn } from "@/lib/utils";

const META: Record<TrackKind, { icon: React.ElementType; color: string; audio?: boolean }> = {
  background: { icon: ImageIcon, color: "from-[#3b2a6e] to-[#25204a]" },
  rain: { icon: CloudRain, color: "from-[#1d4f7a] to-[#173456]" },
  environment: { icon: Sparkles, color: "from-[#1f5d58] to-[#163c3a]" },
  lighting: { icon: CloudLightning, color: "from-[#6b5a1d] to-[#3e3413]" },
  text: { icon: Type, color: "from-[#5a2d6b] to-[#371c42]" },
  countdown: { icon: Timer, color: "from-[#6b2d5a] to-[#421c37]" },
  music: { icon: Music2, color: "from-[#4c2fa3] to-[#2b1d63]", audio: true },
  rain_sound: { icon: Waves, color: "from-[#1d5f86] to-[#143a52]", audio: true },
  thunder_sound: { icon: CloudLightning, color: "from-[#4a4f63] to-[#2b2e3b]", audio: true },
};

const peaksCache = new Map<string, number[]>();
function usePeaks(id: string | null | undefined) {
  const [p, setP] = useState<number[] | null>(id ? peaksCache.get(id) ?? null : null);
  useEffect(() => {
    if (!id || peaksCache.has(id)) return;
    api.get<{ peaks: number[] }>(`/api/music/${id}/waveform`).then((r) => { peaksCache.set(id, r.peaks); setP(r.peaks); }).catch(() => {});
  }, [id]);
  return p;
}

function MiniWave({ id, clip, pxPerSec }: { id: string; clip: Clip; pxPerSec: number }) {
  const peaks = usePeaks(id);
  const src = useEditor((s) => s.music[id]);
  if (!peaks || !src) return null;
  const len = Math.max(1, (clip.settings.out_point ?? src.duration) - clip.in_point);
  const bars = Math.min(300, Math.floor((clip.duration * pxPerSec) / 3));
  const out = [];
  for (let i = 0; i < bars; i++) {
    const tt = clip.in_point + ((i / bars) * clip.duration) % len;
    out.push(peaks[Math.min(peaks.length - 1, Math.floor((tt / src.duration) * peaks.length))] ?? 0);
  }
  return (
    <div className="pointer-events-none absolute inset-x-1 bottom-1 top-4 flex items-center gap-px opacity-70">
      {out.map((v, i) => <span key={i} className="flex-1 rounded-sm bg-white/70" style={{ height: `${Math.max(6, v * 100)}%` }} />)}
    </div>
  );
}

function clipLabel(kind: TrackKind, c: Clip, names: { img?: string; music?: string; sfx?: string }) {
  if (kind === "background") return names.img || "Ảnh nền";
  if (kind === "rain" || kind === "environment" || kind === "lighting") return `${c.settings.kind} · ${Math.round((c.settings.intensity ?? c.settings.strength ?? 0.6) * 100)}%`;
  if (kind === "text") return c.settings.text || "Chữ";
  if (kind === "countdown") return `Đếm ngược ${fmtTime(c.settings.seconds ?? c.duration, true)}`;
  if (kind === "music") return names.music || "Nhạc";
  return names.sfx || c.settings.kind || "Âm thanh";
}

/** Xếp clip chồng thời gian vào các hàng con để clip nào cũng bấm/kéo được. */
function rows(clips: Clip[]) {
  const ends: number[] = [];
  const out = clips.map((c) => {
    let r = ends.findIndex((e) => e <= c.start + 0.01);
    if (r < 0) { r = ends.length; ends.push(0); }
    ends[r] = c.start + c.duration;
    return r;
  });
  return { row: out, n: Math.max(1, ends.length) };
}

export function Timeline() {
  const { tl, sel, select, playhead, setPlayhead, zoom, setZoom, updateClip, addClip, updateTrack, images, music, sfx } = useEditor();
  const lane = useRef<HTMLDivElement>(null);
  const [laneW, setLaneW] = useState(800);
  useEffect(() => {
    const el = lane.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setLaneW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  if (!tl) return null;
  const D = tl.duration;
  const fit = Math.max(0.01, (laneW - 20) / D);
  const pps = zoom || fit; // pixel / giây
  const total = Math.max(laneW - 20, D * pps);
  const step = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600].find((s) => s * pps >= 70) ?? 3600;

  const startDrag = (e: React.PointerEvent, kind: TrackKind, idx: number, mode: "move" | "l" | "r") => {
    e.stopPropagation();
    e.preventDefault();
    select({ track: kind, idx });
    const c0 = { ...tl.tracks.find((t) => t.kind === kind)!.clips[idx] };
    const x0 = e.clientX;
    const snap = (v: number) => (Math.abs(v - playhead) * pps < 8 ? playhead : Math.round(v * 10) / 10);
    const mv = (ev: PointerEvent) => {
      const dt = (ev.clientX - x0) / pps;
      if (mode === "move") updateClip(kind, idx, { start: Math.max(0, Math.min(D - c0.duration, snap(c0.start + dt))) });
      else if (mode === "r") updateClip(kind, idx, { duration: Math.max(1, Math.min(D - c0.start, snap(c0.start + c0.duration + dt) - c0.start)) });
      else {
        const ns = Math.max(0, Math.min(c0.start + c0.duration - 1, snap(c0.start + dt)));
        updateClip(kind, idx, { start: ns, duration: c0.duration + (c0.start - ns), in_point: Math.max(0, c0.in_point + (ns - c0.start)) });
      }
    };
    const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up);
  };

  const scrub = (e: React.PointerEvent) => {
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const set = (cx: number) => setPlayhead((cx - b.left + (e.currentTarget as HTMLElement).scrollLeft) / pps);
    set(e.clientX);
    const mv = (ev: PointerEvent) => set(ev.clientX);
    const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up);
  };

  const onDrop = (kind: TrackKind, e: React.DragEvent) => {
    e.preventDefault();
    let data: { asset_kind: string; id: string; track: TrackKind; settings?: any; duration?: number };
    try { data = JSON.parse(e.dataTransfer.getData("application/x-lofi")); } catch { return; }
    if (data.track !== kind) return;
    const b = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const start = Math.max(0, Math.min(D - 1, (e.clientX - b.left) / pps));
    const existing = tl.tracks.find((t) => t.kind === kind)!.clips;
    const fill = existing.length === 0;
    addClip(kind, { asset_kind: data.asset_kind, asset_id: data.id, start: fill ? 0 : start, duration: fill ? D : Math.min(data.duration ?? D - start, D - start), settings: data.settings || {} });
  };

  return (
    <div className="panel overflow-hidden" data-testid="timeline">
      <div className="flex items-center gap-2 border-b border-line px-3 py-2 text-xs">
        <span className="font-semibold">Timeline</span>
        <span className="font-mono text-muted">{fmtTime(playhead, true)} / {fmtTime(D, true)}</span>
        <div className="ml-auto flex items-center gap-1">
          <button className="grid size-7 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-fg" aria-label="Thu nhỏ" onClick={() => setZoom(Math.max(fit, pps / 2))}><ZoomOut className="size-4" /></button>
          <button className="rounded-md px-2 py-1 text-muted hover:bg-surface-2 hover:text-fg" onClick={() => setZoom(0)}>Vừa khung</button>
          <button className="grid size-7 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-fg" aria-label="Phóng to" onClick={() => setZoom(Math.min(200, pps * 2))}><ZoomIn className="size-4" /></button>
        </div>
      </div>
      <div className="flex">
        <div className="w-44 shrink-0 border-r border-line">
          <div className="h-7 border-b border-line" />
          {tl.tracks.map((t) => {
            const I = META[t.kind].icon;
            return (
              <div key={t.kind} className="flex h-11 items-center gap-2 border-b border-line/60 px-2 text-xs">
                <I className="size-3.5 shrink-0 text-primary" />
                <span className={cn("flex-1 truncate", t.muted && "text-muted line-through")}>{t.name}</span>
                <button aria-label={t.muted ? "Bật track" : "Tắt track"} title={t.muted ? "Bật" : "Tắt"} onClick={() => updateTrack(t.kind, { muted: !t.muted })}
                  className="grid size-6 place-items-center rounded text-muted hover:bg-surface-2 hover:text-fg">
                  {META[t.kind].audio ? (t.muted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />) : t.muted ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                </button>
              </div>
            );
          })}
        </div>
        <div ref={lane} className="relative min-w-0 flex-1 overflow-x-auto" onPointerDown={(e) => { if ((e.target as HTMLElement).dataset.lane) select(null); }}>
          <div style={{ width: total + 20 }} className="relative">
            <div className="relative h-7 cursor-ew-resize border-b border-line bg-bg/40" onPointerDown={scrub} data-testid="ruler">
              {Array.from({ length: Math.floor(D / step) + 1 }, (_, i) => (
                <div key={i} className="absolute top-0 h-full border-l border-line pl-1 font-mono text-[10px] text-muted" style={{ left: i * step * pps }}>
                  {fmtTime(i * step, D >= 3600)}
                </div>
              ))}
            </div>
            {tl.tracks.map((t) => (
              <div key={t.kind} data-lane="1" className={cn("relative h-11 border-b border-line/60", t.muted && "opacity-40")}
                onDragOver={(e) => e.preventDefault()} onDrop={(e) => onDrop(t.kind, e)} data-track={t.kind}>
                {(() => { const L = rows(t.clips); return t.clips.map((c, i) => {
                  const on = sel?.track === t.kind && sel.idx === i;
                  const img = t.kind === "background" && c.asset_id ? images[c.asset_id] : undefined;
                  const names = { img: img ? `Ảnh ${img.width}×${img.height}` : undefined, music: c.asset_id ? music[c.asset_id]?.title : undefined, sfx: c.asset_id ? sfx[c.asset_id]?.name : undefined };
                  const w = Math.max(6, c.duration * pps);
                  return (
                    <div key={i} data-testid={`clip-${t.kind}-${i}`}
                      className={cn("absolute cursor-grab overflow-hidden rounded-md border bg-gradient-to-b text-[11px] active:cursor-grabbing",
                        META[t.kind].color, on ? "border-secondary shadow-[0_0_0_2px_rgba(64,201,255,.45)]" : "border-white/10")}
                      style={{ left: c.start * pps, width: w, top: 2 + (L.row[i] * 40) / L.n, height: 40 / L.n - 2 }}
                      onPointerDown={(e) => startDrag(e, t.kind, i, "move")}>
                      {img && (
                        <div className="pointer-events-none absolute inset-0 flex opacity-60">
                          {Array.from({ length: Math.min(40, Math.ceil(w / 64)) }, (_, k) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img key={k} src={url(img.thumb)} alt="" className="h-full w-16 shrink-0 object-cover" draggable={false} />
                          ))}
                        </div>
                      )}
                      {t.kind === "music" && c.asset_id && <MiniWave id={c.asset_id} clip={c} pxPerSec={pps} />}
                      <span className="pointer-events-none relative z-10 block truncate px-2 pt-0.5 font-medium text-white drop-shadow">{clipLabel(t.kind, c, names)}</span>
                      <span className="absolute inset-y-0 left-0 z-20 w-2 cursor-ew-resize hover:bg-white/30" onPointerDown={(e) => startDrag(e, t.kind, i, "l")} />
                      <span className="absolute inset-y-0 right-0 z-20 w-2 cursor-ew-resize hover:bg-white/30" onPointerDown={(e) => startDrag(e, t.kind, i, "r")} />
                    </div>
                  );
                }); })()}
              </div>
            ))}
            <div className="pointer-events-none absolute bottom-0 top-0 z-30 w-px bg-secondary shadow-[0_0_8px_#40C9FF]" style={{ left: playhead * pps }}>
              <span className="absolute -left-1.5 top-0 size-3 rotate-45 bg-secondary" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
