"use client";
import { Check, Loader2, Pause, Play, SkipBack } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api, fmtTime } from "@/lib/api";
import { toast, useApp, useEditor } from "@/lib/store";
import type { Project } from "@/lib/types";
import { PreviewCanvas } from "@/components/preview/PreviewCanvas";
import { Timeline } from "@/components/timeline/Timeline";
import { AudioSync } from "@/components/studio/AudioSync";
import { Inspector } from "@/components/studio/Inspector";
import { MediaPanel } from "@/components/studio/MediaPanel";
import { ProjectPanel } from "@/components/studio/ProjectPanel";
import { RenderPanel } from "@/components/studio/RenderPanel";
import { Button } from "@/components/ui/button";
import { Empty, Segmented } from "@/components/ui/controls";
import { Clapperboard } from "lucide-react";

function Studio() {
  const sp = useSearchParams();
  const router = useRouter();
  const pid = sp.get("project");
  const ed = useEditor();
  const meta = useApp((s) => s.meta);
  const [list, setList] = useState<Project[] | null>(null);
  const [right, setRight] = useState<"props" | "render">("props");

  useEffect(() => {
    if (pid) ed.load(pid).catch((e) => toast((e as Error).message, "err"));
    else api.get<Project[]>("/api/projects").then(setList).catch((e) => toast((e as Error).message, "err"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pid]);

  // phát: tăng playhead theo thời gian thực
  useEffect(() => {
    if (!ed.playing) return;
    let last = performance.now(), raf = 0;
    const step = (now: number) => {
      const s = useEditor.getState();
      const nt = s.playhead + (now - last) / 1000;
      last = now;
      if (s.tl && nt >= s.tl.duration) { s.setPlaying(false); s.setPlayhead(s.tl.duration); return; }
      s.setPlayhead(nt);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [ed.playing]);

  // phím tắt
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input,textarea,select")) return;
      const s = useEditor.getState();
      if (e.code === "Space") { e.preventDefault(); s.setPlaying(!s.playing); }
      if ((e.key === "Delete" || e.key === "Backspace") && s.sel) s.removeClip(s.sel.track, s.sel.idx);
      if (e.key === "Escape") { s.select(null); s.setDrawTarget(null); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  useEffect(() => { if (ed.sel) setRight("props"); }, [ed.sel]);

  if (!pid) {
    return (
      <div className="p-6">
        <h1 className="mb-4 text-2xl font-semibold">Video Studio</h1>
        {list && !list.length && <Empty icon={<Clapperboard />} title="Chưa có dự án" sub="Tạo dự án mới từ Dashboard hoặc Templates." action={<Link href="/templates"><Button variant="primary">Chọn mẫu</Button></Link>} />}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list?.map((p) => (
            <button key={p.id} onClick={() => router.push(`/studio?project=${p.id}`)} className="panel p-4 text-left hover:border-primary/60">
              <div className="font-medium">{p.name}</div><div className="text-xs text-muted">{fmtTime(p.duration, true)}</div>
            </button>
          ))}
        </div>
      </div>
    );
  }
  if (!ed.tl || !ed.project || ed.project.id !== pid) return <div className="grid h-[60vh] place-items-center text-muted"><Loader2 className="animate-spin" /></div>;

  const preset = meta?.presets.find((p) => p.key === ed.tl!.settings.preset);
  const aspect = preset ? preset.width / preset.height : 16 / 9;
  const dt = ed.drawTarget;
  const onRegion = dt ? async (r: [number, number, number, number]) => {
    if (dt.type === "clip") { ed.updateClip(dt.track, dt.idx, { settings: { region: "custom", rects: [r] } }); toast("Đã đặt vùng hiệu ứng", "ok"); }
    else {
      try { await api.patch(`/api/images/${dt.id}`, { window_rect: r }); await ed.loadAssets(); toast("Đã lưu vùng cửa sổ của ảnh", "ok"); }
      catch (e) { toast((e as Error).message, "err"); }
    }
    ed.setDrawTarget(null);
  } : undefined;
  const regionPreview = (() => {
    if (ed.sel && (ed.sel.track === "rain" || ed.sel.track === "environment" || ed.sel.track === "lighting")) {
      const c = ed.tl.tracks.find((t) => t.kind === ed.sel!.track)!.clips[ed.sel.idx];
      if (c?.settings.region === "custom") return c.settings.rects?.[0] ?? null;
      if (c?.settings.region === "window") {
        const bg = ed.tl.tracks[0].clips[0];
        return (bg?.asset_id && (ed.images[bg.asset_id]?.meta.window_rect as [number, number, number, number])) || null;
      }
    }
    return null;
  })();

  return (
    <div className="flex flex-col gap-3 p-3 sm:p-4">
      <AudioSync />
      <div className="flex flex-wrap items-center gap-3">
        <input className="field h-10 max-w-md bg-transparent text-lg font-semibold" value={ed.project.name} aria-label="Tên dự án"
          onChange={(e) => useEditor.setState({ project: { ...ed.project!, name: e.target.value } })}
          onBlur={(e) => api.patch(`/api/projects/${ed.project!.id}`, { name: e.target.value }).catch(() => {})} />
        <span className="flex items-center gap-1 text-xs text-muted">
          {ed.saving ? <><Loader2 className="size-3 animate-spin" /> Đang lưu…</> : ed.dirty ? "Chưa lưu" : <><Check className="size-3 text-ok" /> Đã lưu</>}
        </span>
      </div>
      <div className="grid gap-3 xl:grid-cols-[260px_minmax(0,1fr)_320px]">
        <div className="h-[540px] xl:h-[calc(56vh+90px)]"><MediaPanel /></div>
        <div className="panel flex flex-col overflow-hidden">
          <div className="relative grid flex-1 place-items-center bg-black/40 p-3">
            <PreviewCanvas tl={ed.tl} images={ed.images} t={ed.playhead} aspect={aspect} onRegion={onRegion} regionPreview={regionPreview}
              className="max-h-[56vh] w-auto max-w-full rounded-lg shadow-card" />
            {dt && <div className="absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-bg">Kéo chuột để vẽ vùng · Esc để huỷ</div>}
          </div>
          <div className="flex items-center gap-2 border-t border-line px-3 py-2">
            <Button size="iconSm" variant="ghost" aria-label="Về đầu" onClick={() => ed.setPlayhead(0)}><SkipBack /></Button>
            <Button size="icon" variant="primary" aria-label={ed.playing ? "Tạm dừng" : "Phát"} onClick={() => ed.setPlaying(!ed.playing)} data-testid="btn-play">
              {ed.playing ? <Pause /> : <Play />}
            </Button>
            <span className="font-mono text-sm">{fmtTime(ed.playhead, true)}</span>
            <input type="range" className="flex-1" min={0} max={ed.tl.duration} step={0.1} value={ed.playhead} onChange={(e) => ed.setPlayhead(+e.target.value)} aria-label="Tua" />
            <span className="font-mono text-sm text-muted">{fmtTime(ed.tl.duration, true)}</span>
            <span className="hidden text-xs text-muted md:inline">{preset ? `${preset.width}×${preset.height}` : ""}</span>
          </div>
        </div>
        <div className="panel flex h-[540px] flex-col xl:h-[calc(56vh+90px)]">
          <div className="border-b border-line p-2.5">
            <Segmented value={right} onChange={setRight} className="w-full [&>button]:flex-1" options={[{ key: "props", label: ed.sel ? "Clip" : "Dự án" }, { key: "render", label: "Xuất video" }]} />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {right === "props" ? (ed.sel ? <Inspector /> : <ProjectPanel />) : <RenderPanel />}
          </div>
        </div>
      </div>
      <Timeline />
    </div>
  );
}

export default function StudioPage() {
  return <Suspense fallback={null}><Studio /></Suspense>;
}
