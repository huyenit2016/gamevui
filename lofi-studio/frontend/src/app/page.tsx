"use client";
import { motion } from "framer-motion";
import { Clapperboard, Clock, Download, Film, ImagePlus, Music2, Play, Plus, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageHead } from "@/components/shell/Shell";
import { JobRow } from "@/components/studio/RenderPanel";
import { Button } from "@/components/ui/button";
import { Badge, Card, Empty } from "@/components/ui/controls";
import { api, fmtDur, fmtSize, url } from "@/lib/api";
import { toast } from "@/lib/store";
import type { Img, Job, Project, Render, Template } from "@/lib/types";

function Stat({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string; tone: string }) {
  return (
    <Card className="flex items-center gap-3 p-4">
      <div className={`grid size-10 place-items-center rounded-xl ${tone}`}>{icon}</div>
      <div><div className="text-xl font-semibold">{value}</div><div className="text-xs text-muted">{label}</div></div>
    </Card>
  );
}

export default function Dashboard() {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [renders, setRenders] = useState<Render[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [images, setImages] = useState<Img[]>([]);
  const [tpls, setTpls] = useState<Template[]>([]);
  const [playing, setPlaying] = useState<string | null>(null);
  const load = () => Promise.all([
    api.get<Project[]>("/api/projects").then(setProjects), api.get<Render[]>("/api/renders").then(setRenders),
    api.get<Job[]>("/api/jobs").then(setJobs), api.get<Img[]>("/api/images").then(setImages), api.get<Template[]>("/api/templates").then(setTpls),
  ]).catch((e) => toast(e.message, "err"));
  useEffect(() => { load(); }, []);
  const active = jobs.filter((j) => j.status === "running" || j.status === "queued");
  useEffect(() => {
    if (!active.length) return;
    const t = setInterval(() => { api.get<Job[]>("/api/jobs").then(setJobs).catch(() => {}); api.get<Render[]>("/api/renders").then(setRenders).catch(() => {}); }, 2000);
    return () => clearInterval(t);
  }, [active.length]);

  const quick = async () => {
    const t = tpls.find((x) => x.scene === "rainy_night_developer");
    try {
      const p = await api.post<Project>("/api/projects", { name: "Rainy Night Developer · 1 giờ", duration: 3600, template_id: t?.id });
      router.push(`/images?for=${p.id}`);
      toast("Đã tạo dự án từ mẫu. Bước tiếp: tạo 4 ảnh và chọn ảnh nền.", "ok");
    } catch (e) { toast((e as Error).message, "err"); }
  };
  const hours = renders.reduce((a, r) => a + r.duration, 0) / 3600;

  return (
    <div className="pb-10">
      <PageHead title="Dashboard" sub="Thư viện video lofi của bạn" right={
        <>
          <Link href="/templates"><Button><Sparkles /> Mẫu</Button></Link>
          <Button variant="primary" onClick={quick} data-testid="quickstart"><Plus /> Video mưa đêm 1 giờ</Button>
        </>
      } />
      <div className="grid gap-3 px-4 sm:grid-cols-2 sm:px-6 xl:grid-cols-4">
        <Stat icon={<Clapperboard className="size-5" />} label="Dự án" value={String(projects.length)} tone="bg-primary-soft text-primary" />
        <Stat icon={<Film className="size-5" />} label="Video đã render" value={String(renders.length)} tone="bg-secondary-soft text-secondary" />
        <Stat icon={<Clock className="size-5" />} label="Tổng thời lượng" value={`${hours.toFixed(1)} giờ`} tone="bg-accent/15 text-accent" />
        <Stat icon={<ImagePlus className="size-5" />} label="Ảnh trong thư viện" value={String(images.length)} tone="bg-ok/10 text-ok" />
      </div>

      {active.length > 0 && (
        <div className="mt-6 px-4 sm:px-6">
          <h2 className="mb-3 text-lg font-semibold">Đang render</h2>
          <div className="grid gap-3 lg:grid-cols-2">{active.map((j) => <JobRow key={j.id} j={j} onChange={load} />)}</div>
        </div>
      )}

      <div className="mt-8 px-4 sm:px-6">
        <h2 className="mb-3 text-lg font-semibold">Video gần đây</h2>
        {!renders.length ? (
          <Empty icon={<Film />} title="Chưa có video nào" sub="Quy trình: tạo dự án → tạo ảnh → thêm nhạc + mưa → xem thử → render." action={<Button variant="primary" onClick={quick}><Plus /> Bắt đầu</Button>} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {renders.slice(0, 9).map((r, i) => (
              <motion.div key={r.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
                <Card className="overflow-hidden">
                  <div className="relative aspect-video bg-black">
                    {playing === r.id
                      ? <video src={url(r.url)} controls autoPlay className="size-full" />
                      : <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={url(r.thumb)} alt={r.name} className="size-full object-cover" onError={(e) => ((e.target as HTMLImageElement).style.opacity = "0")} />
                          <button onClick={() => setPlaying(r.id)} aria-label="Phát" className="absolute inset-0 grid place-items-center bg-black/20 opacity-0 transition hover:opacity-100">
                            <span className="grid size-12 place-items-center rounded-full bg-primary/90 shadow-glow"><Play className="size-5" /></span>
                          </button>
                        </>}
                    <Badge tone="cyan" className="absolute left-2 top-2">{r.width}×{r.height}</Badge>
                  </div>
                  {/* dải phim kiểu timeline */}
                  <div className="flex h-6 gap-px overflow-hidden bg-bg/80 px-2 py-1">
                    {Array.from({ length: 14 }, (_, k) => <span key={k} className="flex-1 rounded-sm bg-gradient-to-b from-primary/40 to-secondary/20" style={{ opacity: 0.4 + ((k * 37) % 10) / 20 }} />)}
                  </div>
                  <div className="flex items-center gap-2 p-3">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{r.project_name || r.name}</div>
                      <div className="truncate text-xs text-muted">{fmtDur(r.duration)} · {fmtSize(r.size_bytes)} · {r.preset}</div>
                    </div>
                    <a href={url(r.url) + "?download=1"} aria-label="Tải về" className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg"><Download className="size-4" /></a>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-8 px-4 sm:px-6">
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-semibold">Dự án</h2><Link href="/projects" className="text-sm text-primary">Tất cả →</Link></div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {projects.slice(0, 8).map((p) => (
            <Link key={p.id} href={`/studio?project=${p.id}`} className="panel group flex items-center gap-3 p-3 hover:border-primary/60">
              <div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-surface-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.thumb ? <img src={url(p.thumb)} alt="" className="size-full object-cover" /> : <Music2 className="size-5 text-muted" />}
              </div>
              <div className="min-w-0"><div className="truncate text-sm font-medium group-hover:text-primary">{p.name}</div><div className="text-xs text-muted">{fmtDur(p.duration)} · {p.renders.length} video</div></div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
