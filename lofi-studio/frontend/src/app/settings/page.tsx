"use client";
import { Save } from "lucide-react";
import { useEffect, useState } from "react";
import { PageHead } from "@/components/shell/Shell";
import { Button } from "@/components/ui/button";
import { Card, CardHead, Select, Slider } from "@/components/ui/controls";
import { api, fmtDur } from "@/lib/api";
import { toast, useApp } from "@/lib/store";

type S = { default_preset: string; default_duration: number; quality: string; countdown: { format: string; position: string; size: number; glow: number; bg_opacity: number }; logo: any; language: string };

export default function Settings() {
  const meta = useApp((s) => s.meta);
  const [s, setS] = useState<S | null>(null);
  const [health, setHealth] = useState<{ ffmpeg: boolean; data_dir: string } | null>(null);
  useEffect(() => { api.get<S>("/api/settings").then(setS).catch((e) => toast(e.message, "err")); api.get<any>("/api/health").then(setHealth).catch(() => {}); }, []);
  if (!s) return null;
  const save = async () => { try { setS(await api.put<S>("/api/settings", s)); toast("Đã lưu cài đặt", "ok"); } catch (e) { toast((e as Error).message, "err"); } };
  return (
    <div className="pb-10">
      <PageHead title="Settings" sub="Giá trị mặc định cho dự án mới." right={<Button variant="primary" onClick={save}><Save /> Lưu</Button>} />
      <div className="grid gap-4 px-4 sm:px-6 lg:grid-cols-2">
        <Card>
          <CardHead title="Xuất video" />
          <div className="space-y-3 p-4">
            <Select label="Preset mặc định" value={s.default_preset} onChange={(v) => setS({ ...s, default_preset: v })} options={(meta?.presets ?? []).filter((p) => p.key !== "preview").map((p) => ({ key: p.key, label: p.label }))} />
            <Select label="Thời lượng mặc định" value={String(s.default_duration)} onChange={(v) => setS({ ...s, default_duration: +v })} options={(meta?.durations ?? []).map((d) => ({ key: String(d), label: fmtDur(d) }))} />
            <Select label="Chất lượng mã hoá" value={s.quality} onChange={(v) => setS({ ...s, quality: v })} options={[{ key: "fast", label: "Nhanh" }, { key: "balanced", label: "Cân bằng" }, { key: "high", label: "Đẹp nhất" }]} />
          </div>
        </Card>
        <Card>
          <CardHead title="Đồng hồ đếm ngược" />
          <div className="space-y-3 p-4">
            <Select label="Định dạng" value={s.countdown.format} onChange={(v) => setS({ ...s, countdown: { ...s.countdown, format: v } })} options={[{ key: "HH:MM:SS", label: "HH:MM:SS" }, { key: "MM:SS", label: "MM:SS" }]} />
            <Select label="Vị trí" value={s.countdown.position} onChange={(v) => setS({ ...s, countdown: { ...s.countdown, position: v } })} options={(meta?.positions ?? []).filter((p) => p !== "custom").map((p) => ({ key: p, label: p }))} />
            <Slider label="Cỡ chữ" value={s.countdown.size} min={0.02} max={0.2} step={0.005} onChange={(v) => setS({ ...s, countdown: { ...s.countdown, size: v } })} fmt={(v) => `${Math.round(v * 100)}%`} />
            <Slider label="Phát sáng" value={s.countdown.glow} min={0} max={2} onChange={(v) => setS({ ...s, countdown: { ...s.countdown, glow: v } })} />
          </div>
        </Card>
        <Card className="lg:col-span-2">
          <CardHead title="Hệ thống" />
          <div className="space-y-1 p-4 text-sm text-muted">
            <p>FFmpeg: <span className={health?.ffmpeg ? "text-ok" : "text-bad"}>{health?.ffmpeg ? "đã cài" : "không tìm thấy"}</span></p>
            <p>Thư mục dữ liệu: <code className="text-secondary">{health?.data_dir}</code> (đổi bằng biến LOFI_DATA_DIR)</p>
            <p>CSDL: SQLite mặc định; đặt LOFI_DATABASE_URL=postgresql+psycopg://… để dùng PostgreSQL.</p>
          </div>
        </Card>
      </div>
    </div>
  );
}
