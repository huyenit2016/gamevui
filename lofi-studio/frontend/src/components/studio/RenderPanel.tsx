"use client";
import { Ban, Download, Film, Play, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api, fmtDur, fmtTime, url } from "@/lib/api";
import { toast, useEditor } from "@/lib/store";
import type { Job } from "@/lib/types";
import { Badge, Progress } from "@/components/ui/controls";
import { Button } from "@/components/ui/button";

const TONE = { queued: "default", running: "cyan", done: "ok", failed: "bad", cancelled: "warn" } as const;
const LABEL = { queued: "Đang chờ", running: "Đang render", done: "Xong", failed: "Lỗi", cancelled: "Đã huỷ" };

export function JobRow({ j, onChange }: { j: Job; onChange: () => void }) {
  const [open, setOpen] = useState(false);
  const elapsed = j.started_at ? ((j.finished_at ? Date.parse(j.finished_at) : Date.now()) - Date.parse(j.started_at)) / 1000 : 0;
  const eta = j.status === "running" && j.progress > 0.02 ? elapsed / j.progress - elapsed : 0;
  return (
    <div className="rounded-xl border border-line bg-bg/40 p-3 text-xs" data-testid="job">
      <div className="flex items-center gap-2">
        <Badge tone={TONE[j.status]}>{LABEL[j.status]}</Badge>
        <span className="text-muted">{j.preset} · {j.width}×{j.height} · {fmtDur(j.duration)}</span>
        <span className="ml-auto font-mono">{Math.round(j.progress * 100)}%</span>
      </div>
      {(j.status === "running" || j.status === "queued") && <Progress value={j.progress} className="mt-2" />}
      {j.status === "running" && <div className="mt-1 text-muted">Đã chạy {fmtTime(elapsed, true)}{eta ? ` · còn ~${fmtTime(eta, true)}` : ""}</div>}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {(j.status === "running" || j.status === "queued") && (
          <Button size="sm" variant="danger" onClick={async () => { await api.post(`/api/jobs/${j.id}/cancel`); onChange(); }}><Ban /> Huỷ</Button>
        )}
        {j.status === "done" && j.output && (
          <>
            <a href={url(j.output) + "?download=1"} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-secondary/90 px-3 font-medium text-bg hover:bg-secondary"><Download className="size-3.5" /> Tải MP4</a>
            <a href={url(j.output)} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-3 hover:border-primary/60"><Play className="size-3.5" /> Xem</a>
          </>
        )}
        {j.status !== "running" && j.status !== "queued" && (
          <Button size="sm" variant="ghost" onClick={async () => { await api.post(`/api/jobs/${j.id}/rerender`); toast("Đã xếp hàng render lại", "ok"); onChange(); }}><RotateCcw /> Render lại</Button>
        )}
        {j.status === "failed" && <Button size="sm" variant="ghost" onClick={() => setOpen(!open)}>{open ? "Ẩn log" : "Xem log lỗi"}</Button>}
      </div>
      {open && <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-black/50 p-2 font-mono text-[10px] text-bad/90">{j.error}</pre>}
      {j.status === "done" && j.error && <p className="mt-1 text-warn">{j.error}</p>}
    </div>
  );
}

export function RenderPanel() {
  const { project, tl, save, dirty } = useEditor();
  const [jobs, setJobs] = useState<Job[]>([]);
  const refresh = useCallback(async () => {
    if (!project) return;
    try { setJobs(await api.get<Job[]>(`/api/jobs?project_id=${project.id}`)); } catch {}
  }, [project]);
  useEffect(() => { refresh(); }, [refresh]);
  const active = jobs.some((j) => j.status === "running" || j.status === "queued");
  useEffect(() => {
    if (!active) return;
    const t = setInterval(refresh, 1500);
    return () => clearInterval(t);
  }, [active, refresh]);
  if (!project || !tl) return null;
  const go = async (preview: boolean) => {
    if (dirty) await save();
    try {
      if (preview) await api.post(`/api/projects/${project.id}/preview?seconds=10&vertical=${tl.settings.preset.includes("shorts") || tl.settings.preset === "tiktok" || tl.settings.preset === "reels"}`);
      else await api.post(`/api/projects/${project.id}/render`, { preset: tl.settings.preset });
      toast(preview ? "Đang dựng bản xem thử 10 giây…" : "Đã đưa vào hàng đợi render", "ok");
      refresh();
    } catch (e) { toast((e as Error).message, "err"); }
  };
  return (
    <div className="space-y-3" data-testid="render-panel">
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={() => go(true)} data-testid="btn-preview"><Play /> Xem thử 10s</Button>
        <Button variant="primary" onClick={() => go(false)} data-testid="btn-render"><Film /> Render</Button>
      </div>
      <p className="text-[11px] text-muted">Xem thử = render thật bằng FFmpeg ở 640×360, giống bản cuối (khác với khung canvas phía trên chỉ là mô phỏng).</p>
      {jobs.slice(0, 6).map((j) => <JobRow key={j.id} j={j} onChange={refresh} />)}
    </div>
  );
}
