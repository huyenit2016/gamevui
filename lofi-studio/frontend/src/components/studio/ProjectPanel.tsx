"use client";
import { Upload } from "lucide-react";
import { useRef } from "react";
import { api, fmtDur, url } from "@/lib/api";
import { toast, useApp, useEditor } from "@/lib/store";
import { Select, Slider, Switch } from "@/components/ui/controls";
import { TimeInput } from "./Inspector";

const pct = (v: number) => `${Math.round(v * 100)}%`;
const db = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)} dB`;
const POS = [["top_left", "Trên trái"], ["top_right", "Trên phải"], ["bottom_left", "Dưới trái"], ["bottom_right", "Dưới phải"], ["top_center", "Trên giữa"], ["bottom_center", "Dưới giữa"]].map(([key, label]) => ({ key, label }));

export function ProjectPanel() {
  const { tl, setDuration, setSettings } = useEditor();
  const meta = useApp((s) => s.meta);
  const logoRef = useRef<HTMLInputElement>(null);
  if (!tl) return null;
  const st = tl.settings, lg = st.logo, ms = st.master;
  const durations = meta?.durations ?? [60, 300, 900, 1800, 3600, 7200, 10800];
  return (
    <div className="space-y-5" data-testid="project-panel">
      <section className="space-y-2">
        <div className="label">Thời lượng</div>
        <div className="flex flex-wrap gap-1.5">
          {durations.map((d) => (
            <button key={d} className={`chip ${Math.abs(tl.duration - d) < 0.5 ? "chip-on" : ""}`} onClick={() => setDuration(d)}>{fmtDur(d)}</button>
          ))}
        </div>
        <TimeInput label="Tuỳ chỉnh (HH:MM:SS)" value={tl.duration} max={36000} onChange={(v) => setDuration(Math.max(10, v))} />
      </section>
      <section className="space-y-2">
        <Select label="Xuất video" value={st.preset} onChange={(v) => setSettings({ preset: v })}
          options={(meta?.presets ?? []).filter((p) => p.key !== "preview").map((p) => ({ key: p.key, label: `${p.label} · ${p.width}×${p.height}` }))} />
        <Select label="Chất lượng mã hoá" value={st.quality || "fast"} onChange={(v) => setSettings({ quality: v })}
          options={[{ key: "fast", label: "Nhanh (veryfast)" }, { key: "balanced", label: "Cân bằng" }, { key: "high", label: "Đẹp nhất (chậm)" }]} />
      </section>
      <section className="space-y-2.5 rounded-xl border border-line bg-bg/30 p-3">
        <Switch label="Logo huyenit" checked={lg.enabled} onChange={(v) => setSettings({ logo: { ...lg, enabled: v } })} />
        {lg.enabled && (
          <>
            <label className="block"><div className="label mb-1">Chữ logo</div>
              <input className="field lowercase" maxLength={40} value={lg.text} onChange={(e) => setSettings({ logo: { ...lg, text: e.target.value } })} /></label>
            <Switch label="Dòng phụ (tagline)" checked={lg.show_tagline} onChange={(v) => setSettings({ logo: { ...lg, show_tagline: v } })} />
            {lg.show_tagline && <input className="field" maxLength={60} value={lg.tagline} onChange={(e) => setSettings({ logo: { ...lg, tagline: e.target.value } })} aria-label="Tagline" />}
            <Select label="Vị trí" value={lg.position} onChange={(v) => setSettings({ logo: { ...lg, position: v } })} options={POS} />
            <Slider label="Cỡ" value={lg.size} min={0.015} max={0.08} step={0.002} onChange={(v) => setSettings({ logo: { ...lg, size: v } })} fmt={pct} />
            <Slider label="Độ đậm" value={lg.opacity} min={0.1} max={1} onChange={(v) => setSettings({ logo: { ...lg, opacity: v } })} fmt={pct} />
            <Slider label="Phát sáng neon" value={lg.glow} min={0} max={2} onChange={(v) => setSettings({ logo: { ...lg, glow: v } })} fmt={pct} />
            <label className="flex items-center justify-between text-sm"><span className="text-muted">Màu</span>
              <input type="color" value={lg.color} onChange={(e) => setSettings({ logo: { ...lg, color: e.target.value } })} className="h-8 w-14 rounded border border-line bg-transparent" aria-label="Màu logo" /></label>
            <div className="flex items-center gap-2 text-xs">
              <button className="chip" onClick={() => logoRef.current?.click()}><Upload className="size-3" /> Logo PNG riêng</button>
              {lg.image && <button className="chip" onClick={() => setSettings({ logo: { ...lg, image: null, image_url: undefined } })}>Bỏ logo ảnh</button>}
              {lg.image_url && /* eslint-disable-next-line @next/next/no-img-element */ <img src={url(lg.image_url)} alt="logo" className="h-6" />}
            </div>
            <input ref={logoRef} type="file" hidden accept="image/png,image/webp" onChange={async (e) => {
              const f = e.target.files?.[0]; if (!f) return;
              const fd = new FormData(); fd.append("file", f);
              try { const r = await api.upload<{ path: string; url: string }>("/api/logo/upload", fd); setSettings({ logo: { ...lg, image: r.path, image_url: r.url, image_width: 0.08 } }); }
              catch (err) { toast((err as Error).message, "err"); }
            }} />
            {lg.image && <Slider label="Bề rộng logo ảnh" value={lg.image_width ?? 0.08} min={0.03} max={0.3} onChange={(v) => setSettings({ logo: { ...lg, image_width: v } })} fmt={pct} />}
          </>
        )}
      </section>
      <section className="space-y-2.5 rounded-xl border border-line bg-bg/30 p-3">
        <div className="label">Master mix</div>
        <Slider label="Âm lượng tổng" value={ms.volume} min={0} max={2} onChange={(v) => setSettings({ master: { ...ms, volume: v } })} fmt={pct} />
        <Slider label="EQ trầm" value={ms.eq_low} min={-12} max={12} step={0.5} onChange={(v) => setSettings({ master: { ...ms, eq_low: v } })} fmt={db} />
        <Slider label="EQ trung" value={ms.eq_mid} min={-12} max={12} step={0.5} onChange={(v) => setSettings({ master: { ...ms, eq_mid: v } })} fmt={db} />
        <Slider label="EQ cao" value={ms.eq_high} min={-12} max={12} step={0.5} onChange={(v) => setSettings({ master: { ...ms, eq_high: v } })} fmt={db} />
        <Slider label="Reverb" value={ms.reverb} min={0} max={1} onChange={(v) => setSettings({ master: { ...ms, reverb: v } })} fmt={pct} />
        <Switch label="Compressor" checked={ms.compressor} onChange={(v) => setSettings({ master: { ...ms, compressor: v } })} />
        <Switch label="Chuẩn hoá -14 LUFS (YouTube)" checked={ms.normalize} onChange={(v) => setSettings({ master: { ...ms, normalize: v } })} />
      </section>
      <section className="grid grid-cols-2 gap-2">
        <Slider label="Hình mờ vào" value={st.video_fade.in} min={0} max={10} step={0.5} onChange={(v) => setSettings({ video_fade: { ...st.video_fade, in: v } })} fmt={(v) => `${v}s`} />
        <Slider label="Hình mờ ra" value={st.video_fade.out} min={0} max={10} step={0.5} onChange={(v) => setSettings({ video_fade: { ...st.video_fade, out: v } })} fmt={(v) => `${v}s`} />
      </section>
    </div>
  );
}
