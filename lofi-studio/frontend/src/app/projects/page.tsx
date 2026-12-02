"use client";
import { Copy, FolderKanban, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageHead } from "@/components/shell/Shell";
import { Button } from "@/components/ui/button";
import { Badge, Card, Empty, Select } from "@/components/ui/controls";
import { api, fmtDur, fmtSize, url } from "@/lib/api";
import { toast, useApp } from "@/lib/store";
import type { Project } from "@/lib/types";

export default function Projects() {
  const meta = useApp((s) => s.meta);
  const router = useRouter();
  const [list, setList] = useState<Project[]>([]);
  const [q, setQ] = useState("");
  const [name, setName] = useState("Dự án lofi mới");
  const [scene, setScene] = useState("rainy_night_developer");
  const [dur, setDur] = useState("3600");
  const load = () => api.get<Project[]>(`/api/projects?q=${encodeURIComponent(q)}`).then(setList).catch((e) => toast(e.message, "err"));
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [q]);
  const create = async () => {
    try { const p = await api.post<Project>("/api/projects", { name, scene, duration: +dur }); router.push(`/studio?project=${p.id}`); }
    catch (e) { toast((e as Error).message, "err"); }
  };
  return (
    <div className="pb-10">
      <PageHead title="Projects" sub="Mọi dự án được lưu cùng timeline, hiệu ứng, âm thanh và lịch sử render." />
      <div className="px-4 sm:px-6">
        <Card className="mb-5 grid items-end gap-3 p-4 sm:grid-cols-[1fr_220px_160px_auto]">
          <label><div className="label mb-1">Tên dự án</div><input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} /></label>
          <Select label="Chủ đề" value={scene} onChange={setScene} options={meta?.scenes ?? []} />
          <Select label="Thời lượng" value={dur} onChange={setDur} options={(meta?.durations ?? [3600]).map((d) => ({ key: String(d), label: fmtDur(d) }))} />
          <Button variant="primary" onClick={create}><Plus /> Tạo</Button>
        </Card>
        <input className="field mb-4 max-w-sm" placeholder="Tìm dự án…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm dự án" />
        {!list.length && <Empty icon={<FolderKanban />} title="Chưa có dự án" />}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((p) => (
            <Card key={p.id} className="overflow-hidden">
              <div className="flex gap-3 p-3">
                <div className="aspect-video w-32 shrink-0 overflow-hidden rounded-lg bg-surface-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.thumb && <img src={url(p.thumb)} alt="" className="size-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <input className="w-full truncate bg-transparent font-medium outline-none focus:text-primary" defaultValue={p.name} aria-label="Đổi tên"
                    onBlur={(e) => e.target.value !== p.name && api.patch(`/api/projects/${p.id}`, { name: e.target.value }).then(load)} />
                  <div className="text-xs text-muted">{meta?.scenes.find((s) => s.key === p.scene)?.label} · {fmtDur(p.duration)}</div>
                  <div className="mt-1 text-xs text-muted">Sửa {new Date(p.updated_at).toLocaleString("vi-VN")}</div>
                  <div className="mt-1 flex flex-wrap gap-1">{p.renders.slice(0, 3).map((r) => <Badge key={r.id} tone="cyan">{r.height}p · {fmtSize(r.size_bytes)}</Badge>)}</div>
                </div>
              </div>
              <div className="flex gap-1 border-t border-line p-2">
                <Link href={`/studio?project=${p.id}`}><Button size="sm" variant="primary"><Pencil /> Mở</Button></Link>
                <Button size="sm" variant="ghost" onClick={async () => { await api.post(`/api/projects/${p.id}/duplicate`); toast("Đã nhân bản", "ok"); load(); }}><Copy /> Nhân bản</Button>
                <Button size="sm" variant="ghost" className="ml-auto" onClick={async () => { if (!confirm(`Xoá dự án “${p.name}”?`)) return; await api.del(`/api/projects/${p.id}`); load(); }}><Trash2 /> Xoá</Button>
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
