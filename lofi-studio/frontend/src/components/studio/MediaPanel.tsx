"use client";
import { CloudLightning, CloudRain, ImagePlus, Music2, Plus, Sparkles, Timer, Type, Upload, Waves } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { api, fmtTime, url } from "@/lib/api";
import { toast, useApp, useEditor } from "@/lib/store";
import type { Img, Music, Sfx, TrackKind } from "@/lib/types";
import { Segmented } from "@/components/ui/controls";
import { cn } from "@/lib/utils";

type Tab = "images" | "music" | "sounds" | "effects" | "text";

function dragData(e: React.DragEvent, d: { asset_kind: string; id: string | null; track: TrackKind; settings?: any; duration?: number }) {
  e.dataTransfer.setData("application/x-lofi", JSON.stringify(d));
  e.dataTransfer.effectAllowed = "copy";
}

export function MediaPanel() {
  const [tab, setTab] = useState<Tab>("images");
  const { images, music, sfx, tl, addClip, updateClip, loadAssets, project } = useEditor();
  const meta = useApp((s) => s.meta);
  const fileRef = useRef<HTMLInputElement>(null);
  if (!tl) return null;
  const D = tl.duration;
  const bg = tl.tracks.find((t) => t.kind === "background")!;

  const setBg = (im: Img) => {
    if (bg.clips.length === 1) updateClip("background", 0, { asset_id: im.id, asset_kind: "image" });
    else if (bg.clips.length === 0) addClip("background", { asset_kind: "image", asset_id: im.id, start: 0, duration: D, settings: { motion: "none" } });
    else addClip("background", { asset_kind: "image", asset_id: im.id, start: Math.max(0, D - 60), duration: 60, crossfade: 2, settings: { motion: "none" } });
    toast("Đã đặt ảnh nền", "ok");
  };
  const addMusic = (m: Music) => {
    const tr = tl.tracks.find((t) => t.kind === "music")!;
    const end = tr.clips.reduce((a, c) => Math.max(a, c.start + c.duration), 0);
    const start = tr.clips.length ? Math.max(0, end - 3) : 0; // chồng 3 s để crossfade
    addClip("music", { asset_kind: "music", asset_id: m.id, start, duration: tr.clips.length ? Math.min(m.duration, D - start) : D, in_point: m.loop_info.suggest_in ?? 0, loop: true, volume: 0.8,
      settings: { out_point: m.loop_info.suggest_out ?? m.duration, fade_in: 3, fade_out: 3, crossfade_loop: m.loop_info.crossfade ?? 2 } });
  };
  const addSfx = (s: Sfx) => {
    const track: TrackKind = s.settings.kind === "thunder" || s.category === "thunder" ? "thunder_sound" : "rain_sound";
    addClip(track, { asset_kind: "sfx", asset_id: s.id, start: 0, duration: D, volume: track === "thunder_sound" ? 0.8 : 0.5, settings: { kind: s.settings.kind } });
  };
  const upload = async (f: File) => {
    const fd = new FormData();
    fd.append("file", f);
    if (project) fd.append("project_id", project.id);
    try {
      if (f.type.startsWith("image/")) { const im = await api.upload<Img>("/api/images/upload", fd); await loadAssets(); setBg(im); }
      else { await api.upload<Music>("/api/music/upload", fd); await loadAssets(); setTab("music"); toast("Đã tải nhạc lên", "ok"); }
    } catch (e) { toast((e as Error).message, "err"); }
  };

  const imgs = Object.values(images);
  return (
    <div className="panel flex h-full min-h-0 flex-col" data-testid="media-panel">
      <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2.5">
        <span className="text-sm font-semibold">Media</span>
        <button className="chip" onClick={() => fileRef.current?.click()}><Upload className="size-3" /> Tải lên</button>
        <input ref={fileRef} type="file" hidden accept="image/png,image/jpeg,image/webp,audio/*,.flac" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      </div>
      <div className="px-3 pt-2.5">
        <Segmented value={tab} onChange={setTab} className="w-full [&>button]:flex-1 [&>button]:px-1"
          options={[{ key: "images", label: "Ảnh" }, { key: "music", label: "Nhạc" }, { key: "sounds", label: "Âm" }, { key: "effects", label: "Hiệu ứng" }, { key: "text", label: "Chữ" }]} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {tab === "images" && (
          imgs.length ? (
            <div className="grid grid-cols-2 gap-2">
              {imgs.map((im) => (
                <button key={im.id} draggable onDragStart={(e) => dragData(e, { asset_kind: "image", id: im.id, track: "background" })}
                  onClick={() => setBg(im)} title="Bấm để đặt làm nền, hoặc kéo vào track Background"
                  className={cn("group relative aspect-video overflow-hidden rounded-lg border border-line transition hover:border-primary",
                    bg.clips.some((c) => c.asset_id === im.id) && "ring-2 ring-secondary")}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url(im.thumb)} alt={im.prompt.slice(0, 60)} className="size-full object-cover" draggable={false} />
                  <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1 text-[9px] uppercase text-white/80">{im.provider}</span>
                </button>
              ))}
            </div>
          ) : <p className="text-sm text-muted">Chưa có ảnh. <Link className="text-primary underline" href="/images">Mở Image Studio</Link> hoặc tải ảnh lên.</p>
        )}
        {tab === "music" && (
          <div className="flex flex-col gap-1.5">
            {Object.values(music).map((m) => (
              <button key={m.id} draggable onDragStart={(e) => dragData(e, { asset_kind: "music", id: m.id, track: "music", duration: m.duration })} onClick={() => addMusic(m)}
                className="flex items-center gap-2 rounded-lg border border-line bg-surface-2/60 px-2.5 py-2 text-left text-xs hover:border-primary/60">
                <Music2 className="size-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1"><span className="block truncate font-medium text-fg">{m.title}</span><span className="text-muted">{m.artist || m.category}</span></span>
                <span className="font-mono text-muted">{fmtTime(m.duration)}</span>
                <Plus className="size-3.5 text-muted" />
              </button>
            ))}
            {!Object.keys(music).length && <p className="text-sm text-muted">Chưa có nhạc. <Link className="text-primary underline" href="/music">Mở Music Studio</Link>.</p>}
          </div>
        )}
        {tab === "sounds" && (
          <div className="flex flex-col gap-1.5">
            {Object.values(sfx).map((s) => (
              <button key={s.id} draggable onClick={() => addSfx(s)}
                onDragStart={(e) => dragData(e, { asset_kind: "sfx", id: s.id, track: s.settings.kind === "thunder" ? "thunder_sound" : "rain_sound", settings: { kind: s.settings.kind } })}
                className="flex items-center gap-2 rounded-lg border border-line bg-surface-2/60 px-2.5 py-2 text-left text-xs hover:border-primary/60">
                {s.settings.kind === "thunder" ? <CloudLightning className="size-4 text-warn" /> : <Waves className="size-4 text-secondary" />}
                <span className="flex-1 truncate">{s.name}</span>
                <span className="text-[10px] uppercase text-muted">{s.source === "procedural" ? "tổng hợp" : "tải lên"}</span>
              </button>
            ))}
          </div>
        )}
        {tab === "effects" && meta && (
          <div className="space-y-3">
            <div className="label">Hạt (mưa, tuyết, bụi…)</div>
            <div className="grid grid-cols-2 gap-1.5">
              {meta.effects.map((e) => {
                const track: TrackKind = e.key === "rain" || e.key === "droplets" ? "rain" : "environment";
                const settings = { kind: e.key, intensity: 0.6, region: track === "rain" ? "window" : "full", seed: Math.floor(Math.random() * 999) };
                return (
                  <button key={e.key} draggable onDragStart={(ev) => dragData(ev, { asset_kind: "effect", id: null, track, settings })}
                    onClick={() => addClip(track, { asset_kind: "effect", start: 0, duration: D, opacity: 0.8, settings })}
                    className="flex items-center gap-1.5 rounded-lg border border-line bg-surface-2/60 px-2 py-2 text-left text-xs hover:border-primary/60">
                    {track === "rain" ? <CloudRain className="size-3.5 text-secondary" /> : <Sparkles className="size-3.5 text-accent" />}{e.label}
                  </button>
                );
              })}
            </div>
            <div className="label">Ánh sáng</div>
            <div className="grid grid-cols-2 gap-1.5">
              {meta.lighting.map((l) => (
                <button key={l.key} onClick={() => addClip("lighting", { asset_kind: "effect", start: 0, duration: D, settings: { kind: l.key, strength: 0.6, region: l.key === "lightning" ? "window" : "full", seed: Math.floor(Math.random() * 999) } })}
                  className="flex items-center gap-1.5 rounded-lg border border-line bg-surface-2/60 px-2 py-2 text-left text-xs hover:border-primary/60">
                  <CloudLightning className="size-3.5 text-warn" />{l.label}
                </button>
              ))}
            </div>
          </div>
        )}
        {tab === "text" && (
          <div className="flex flex-col gap-2">
            <button className="flex items-center gap-2 rounded-lg border border-line bg-surface-2/60 px-3 py-2.5 text-sm hover:border-primary/60"
              onClick={() => addClip("text", { asset_kind: "text", start: 0, duration: Math.min(10, D), settings: { text: "Rainy Night • Study With Me", position: "center", size: 0.06, color: "#F4F4FF", font: "display", glow: 0.6 } })}>
              <Type className="size-4 text-primary" /> Thêm chữ tiêu đề
            </button>
            <button className="flex items-center gap-2 rounded-lg border border-line bg-surface-2/60 px-3 py-2.5 text-sm hover:border-primary/60 disabled:opacity-40"
              disabled={tl.tracks.find((t) => t.kind === "countdown")!.clips.length > 0}
              onClick={() => addClip("countdown", { asset_kind: "text", start: 0, duration: D, settings: { seconds: D, format: "HH:MM:SS", position: "bottom_right", size: 0.05, color: "#E9DDFF", font: "mono", glow: 1, bg_opacity: 0.2 } })}>
              <Timer className="size-4 text-primary" /> Thêm đồng hồ đếm ngược
            </button>
            <p className="text-xs text-muted">Đồng hồ được vẽ theo từng khung hình khi render (không phải chữ tĩnh).</p>
          </div>
        )}
      </div>
      <div className="border-t border-line px-3 py-2 text-[11px] text-muted"><ImagePlus className="mr-1 inline size-3" />Kéo thả vào timeline hoặc bấm để thêm.</div>
    </div>
  );
}
