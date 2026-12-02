"use client";
import { Bot, CheckCircle2, CircleSlash, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { PageHead } from "@/components/shell/Shell";
import { Button } from "@/components/ui/button";
import { Badge, Card, Switch } from "@/components/ui/controls";
import { api } from "@/lib/api";
import { toast } from "@/lib/store";
import type { Provider } from "@/lib/types";

const ENV: Record<string, string> = {
  procedural: "Không cần cấu hình",
  comfyui: "COMFYUI_URL (mặc định http://127.0.0.1:8188), COMFYUI_CHECKPOINT",
  huggingface: "HF_TOKEN, HF_IMAGE_MODEL",
  openai: "OPENAI_API_KEY, OPENAI_IMAGE_MODEL",
  kling: "KLING_API_KEY", seedance: "SEEDANCE_API_KEY", runway: "RUNWAY_API_KEY", wan: "WAN_API_KEY",
};

export default function Providers() {
  const [list, setList] = useState<Provider[]>([]);
  const [busy, setBusy] = useState(false);
  const load = async () => { setBusy(true); try { setList(await api.get<Provider[]>("/api/providers")); } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); } };
  useEffect(() => { load(); }, []);
  const group = (k: string) => list.filter((p) => p.kind === k);
  const row = (p: Provider) => (
    <Card key={p.key} className="flex items-start gap-3 p-4" data-testid={`prov-${p.key}`}>
      <div className={`grid size-9 shrink-0 place-items-center rounded-lg ${p.available ? "bg-ok/10 text-ok" : "bg-surface-3 text-muted"}`}>
        {p.available ? <CheckCircle2 className="size-5" /> : <CircleSlash className="size-5" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2"><span className="font-medium">{p.label}</span>
          <Badge tone={p.available ? "ok" : p.configured ? "warn" : "default"}>{p.available ? "sẵn sàng" : p.configured ? "lỗi kết nối" : "chưa cấu hình"}</Badge>
          {p.offline && <Badge tone="cyan">offline</Badge>}</div>
        <p className="mt-1 text-sm text-muted">{p.message}</p>
        <p className="mt-1 font-mono text-[11px] text-muted/80">Biến môi trường: {ENV[p.key] ?? "—"}</p>
      </div>
      <Switch checked={p.enabled} onChange={async (v) => { await api.patch(`/api/providers/${p.key}`, { enabled: v }); load(); }} label="Bật" />
    </Card>
  );
  return (
    <div className="pb-10">
      <PageHead title="AI Providers" sub="Khoá API chỉ đọc từ biến môi trường của máy chủ, không lưu trong CSDL hay trình duyệt. Trạng thái là kiểm tra thật, không giả lập."
        right={<Button onClick={load} disabled={busy}><RefreshCw className={busy ? "animate-spin" : ""} /> Kiểm tra lại</Button>} />
      <div className="space-y-6 px-4 sm:px-6">
        <section><h2 className="mb-3 flex items-center gap-2 text-lg font-semibold"><Bot className="size-5 text-primary" /> Tạo ảnh</h2><div className="grid gap-3 lg:grid-cols-2">{group("image").map(row)}</div></section>
        <section><h2 className="mb-1 text-lg font-semibold">Tạo video (sắp có)</h2>
          <p className="mb-3 text-sm text-muted">Chưa tích hợp: các dịch vụ này cần hợp đồng/khoá riêng và API thay đổi thường xuyên. Video hiện được dựng từ ảnh tĩnh + hiệu ứng động bằng FFmpeg.</p>
          <div className="grid gap-3 lg:grid-cols-2">{group("video").map(row)}</div></section>
        <Card className="p-4 text-sm text-muted">
          <p className="font-medium text-fg">Chạy hoàn toàn offline</p>
          <p className="mt-1">Cài ComfyUI trên máy có GPU, tải một checkpoint SDXL vào <code className="text-secondary">models/checkpoints</code>, chạy ComfyUI ở cổng 8188 rồi bấm “Kiểm tra lại”. Không có GPU vẫn dùng được bộ vẽ Procedural (không phải AI) hoặc tải ảnh của bạn lên.</p>
        </Card>
      </div>
    </div>
  );
}
