"use client";
import { CloudLightning, CloudRain, LayoutTemplate, Save, Sparkles, Timer, Waves } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageHead } from "@/components/shell/Shell";
import { Button } from "@/components/ui/button";
import { Badge, Card, Select } from "@/components/ui/controls";
import { api, fmtDur } from "@/lib/api";
import { toast, useApp } from "@/lib/store";
import type { Project, Template } from "@/lib/types";

export default function Templates() {
  const meta = useApp((s) => s.meta);
  const router = useRouter();
  const [list, setList] = useState<Template[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [src, setSrc] = useState("");
  const [name, setName] = useState("");
  const load = () => api.get<Template[]>("/api/templates").then(setList).catch((e) => toast(e.message, "err"));
  useEffect(() => { load(); api.get<Project[]>("/api/projects").then((p) => { setProjects(p); if (p[0]) setSrc(p[0].id); }).catch(() => {}); }, []);
  const use = async (t: Template) => {
    try {
      const p = await api.post<Project>("/api/projects", { name: t.name, duration: t.duration, template_id: t.id });
      toast("Đã tạo dự án. Tạo ảnh nền cho nó nhé!", "ok");
      router.push(`/images?for=${p.id}`);
    } catch (e) { toast((e as Error).message, "err"); }
  };
  return (
    <div className="pb-10">
      <PageHead title="Templates" sub="Mẫu gồm hiệu ứng, ánh sáng, âm thanh môi trường và đồng hồ. Ảnh và nhạc do bạn chọn." />
      <div className="grid gap-4 px-4 sm:grid-cols-2 sm:px-6 xl:grid-cols-3">
        {list.map((t) => {
          const s = t.settings || {};
          return (
            <Card key={t.id} className="flex flex-col p-4">
              <div className="mb-2 flex items-center gap-2"><LayoutTemplate className="size-4 text-primary" /><h3 className="font-semibold">{t.name}</h3></div>
              <p className="flex-1 text-sm text-muted">{t.description}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Badge>{meta?.scenes.find((x) => x.key === t.scene)?.label ?? t.scene}</Badge>
                <Badge tone="cyan">{fmtDur(t.duration)}</Badge>
                {(s.effects || []).map((e: any, i: number) => <Badge key={i} tone="ok"><CloudRain className="size-3" />{e.kind}</Badge>)}
                {(s.lighting || []).map((e: any, i: number) => <Badge key={"l" + i} tone="warn"><CloudLightning className="size-3" />{e.kind}</Badge>)}
                {(s.sounds || []).map((e: any, i: number) => <Badge key={"s" + i} tone="cyan"><Waves className="size-3" />{e.kind}</Badge>)}
                {s.countdown && <Badge><Timer className="size-3" />{s.countdown.format}</Badge>}
              </div>
              <Button variant="primary" className="mt-4" onClick={() => use(t)}><Sparkles /> Dùng mẫu này</Button>
            </Card>
          );
        })}
      </div>
      <div className="mt-8 px-4 sm:px-6">
        <Card className="grid items-end gap-3 p-4 sm:grid-cols-[1fr_1fr_auto]">
          <Select label="Lưu cấu hình của dự án" value={src} onChange={setSrc} options={projects.map((p) => ({ key: p.id, label: p.name }))} />
          <label><div className="label mb-1">Tên mẫu</div><input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="vd. Mưa đêm của tôi" maxLength={200} /></label>
          <Button disabled={!src || !name.trim()} onClick={async () => { await api.post("/api/templates", { project_id: src, name }); setName(""); toast("Đã lưu mẫu", "ok"); load(); }}><Save /> Lưu mẫu</Button>
        </Card>
      </div>
    </div>
  );
}
