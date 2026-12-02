"use client";
import { Crop, Trash2 } from "lucide-react";
import { fmtTime } from "@/lib/api";
import { useApp, useEditor } from "@/lib/store";
import type { Clip, Img, TrackKind } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Select, Slider, Switch } from "@/components/ui/controls";

const POS_LABEL: Record<string, string> = { top_left: "Trên trái", top_center: "Trên giữa", top_right: "Trên phải", center: "Giữa", bottom_left: "Dưới trái", bottom_center: "Dưới giữa", bottom_right: "Dưới phải", custom: "Tuỳ chỉnh (x,y)" };
const pct = (v: number) => `${Math.round(v * 100)}%`;
const sec = (v: number) => `${v.toFixed(1)}s`;

export function TimeInput({ label, value, onChange, max }: { label: string; value: number; onChange: (v: number) => void; max?: number }) {
  return (
    <label className="block">
      <div className="label mb-1">{label}</div>
      <input className="field font-mono" defaultValue={fmtTime(value, true)} key={value}
        onBlur={(e) => {
          const p = e.target.value.trim().split(":").map(Number);
          if (p.some(isNaN)) { e.target.value = fmtTime(value, true); return; }
          let s = p.reduce((a, b) => a * 60 + b, 0);
          if (max !== undefined) s = Math.min(max, s);
          onChange(Math.max(0, s));
        }} aria-label={label} />
    </label>
  );
}

function RegionPicker({ kind, idx, c }: { kind: TrackKind; idx: number; c: Clip }) {
  const { updateClip, setDrawTarget, drawTarget } = useEditor();
  const reg = c.settings.region || "full";
  const drawing = drawTarget?.type === "clip" && drawTarget.track === kind && drawTarget.idx === idx;
  return (
    <div className="space-y-2">
      <Select label="Vùng áp dụng" value={reg} onChange={(v) => updateClip(kind, idx, { settings: { region: v } })}
        options={[{ key: "window", label: "Trong cửa sổ (theo ảnh)" }, { key: "custom", label: "Vùng tự vẽ" }, { key: "full", label: "Toàn khung" }]} />
      {reg === "custom" && (
        <Button size="sm" variant={drawing ? "cyan" : "outline"} className="w-full"
          onClick={() => setDrawTarget(drawing ? null : { type: "clip", track: kind, idx })}>
          <Crop /> {drawing ? "Kéo chuột trên khung xem trước…" : c.settings.rects?.length ? "Vẽ lại vùng" : "Vẽ vùng trên khung xem trước"}
        </Button>
      )}
      {reg === "full" && (kind === "rain") && <p className="text-xs text-warn">Mưa phủ toàn khung sẽ đè lên cả phòng. Nên chọn “trong cửa sổ”.</p>}
    </div>
  );
}

export function Inspector() {
  const { tl, sel, updateClip, removeClip, images, music, setDrawTarget, drawTarget } = useEditor();
  const meta = useApp((s) => s.meta);
  if (!tl || !sel) return null;
  const tr = tl.tracks.find((t) => t.kind === sel.track)!;
  const c = tr.clips[sel.idx];
  if (!c) return null;
  const k = sel.track, i = sel.idx, s = c.settings;
  const up = (p: Partial<Clip> & { settings?: Record<string, any> }) => updateClip(k, i, p);
  const D = tl.duration;
  const timing = (
    <div className="grid grid-cols-2 gap-2">
      <TimeInput label="Bắt đầu" value={c.start} max={D - 1} onChange={(v) => up({ start: v })} />
      <TimeInput label="Độ dài" value={c.duration} max={D - c.start} onChange={(v) => up({ duration: Math.max(1, v) })} />
    </div>
  );
  const posFields = (
    <>
      <Select label="Vị trí" value={s.position || "center"} onChange={(v) => up({ settings: { position: v } })} options={Object.entries(POS_LABEL).map(([key, label]) => ({ key, label }))} />
      {s.position === "custom" && (
        <div className="grid grid-cols-2 gap-2">
          <Slider label="X" value={s.x ?? 0.5} min={0} max={1} onChange={(v) => up({ settings: { x: v } })} fmt={pct} />
          <Slider label="Y" value={s.y ?? 0.5} min={0} max={1} onChange={(v) => up({ settings: { y: v } })} fmt={pct} />
        </div>
      )}
    </>
  );
  const fontSel = <Select label="Font" value={s.font || "sans"} onChange={(v) => up({ settings: { font: v } })} options={(meta?.fonts || ["sans"]).map((f) => ({ key: f, label: f }))} />;
  const color = (def: string) => (
    <label className="flex items-center justify-between text-sm"><span className="text-muted">Màu</span>
      <input type="color" value={s.color || def} onChange={(e) => up({ settings: { color: e.target.value } })} className="h-8 w-14 cursor-pointer rounded border border-line bg-transparent" aria-label="Màu" /></label>
  );
  const img: Img | undefined = k === "background" && c.asset_id ? images[c.asset_id] : undefined;
  const drawingWin = img && drawTarget?.type === "image" && drawTarget.id === img.id;

  return (
    <div className="space-y-4" data-testid="inspector">
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold">{tr.name}</div>
        <Button size="sm" variant="danger" onClick={() => removeClip(k, i)}><Trash2 /> Xoá</Button>
      </div>
      {k === "background" && (
        <>
          <Select label="Chuyển động" value={s.motion || "none"} onChange={(v) => up({ settings: { motion: v } })}
            options={[{ key: "none", label: "Tĩnh" }, { key: "breathe", label: "Trôi nhẹ (camera drift)" }]} />
          <Slider label="Chuyển cảnh (crossfade)" value={c.crossfade} min={0} max={10} step={0.5} onChange={(v) => up({ crossfade: v })} fmt={sec} />
          {timing}
          {img && (
            <div className="rounded-xl border border-line bg-bg/40 p-3 text-xs">
              <div className="mb-2 text-muted">Vùng cửa sổ của ảnh (mưa/chớp chỉ hiện trong vùng này): {img.meta.window_rect ? img.meta.window_rect.map((v) => v.toFixed(2)).join(", ") : "chưa có"}</div>
              <Button size="sm" variant={drawingWin ? "cyan" : "outline"} className="w-full" onClick={() => setDrawTarget(drawingWin ? null : { type: "image", id: img.id })}>
                <Crop /> {drawingWin ? "Kéo chuột quanh cửa sổ…" : "Vẽ vùng cửa sổ"}
              </Button>
            </div>
          )}
        </>
      )}
      {(k === "rain" || k === "environment") && (
        <>
          <Select label="Hiệu ứng" value={s.kind} onChange={(v) => up({ settings: { kind: v } })} options={meta?.effects || []} />
          <Slider label="Cường độ" value={s.intensity ?? 0.6} min={0.05} max={1} onChange={(v) => up({ settings: { intensity: v } })} fmt={pct} />
          <Slider label="Độ đậm (opacity)" value={c.opacity} min={0} max={1} onChange={(v) => up({ opacity: v })} fmt={pct} />
          <RegionPicker kind={k} idx={i} c={c} />
          {timing}
        </>
      )}
      {k === "lighting" && (
        <>
          <Select label="Ánh sáng" value={s.kind} onChange={(v) => up({ settings: { kind: v } })} options={meta?.lighting || []} />
          <Slider label="Cường độ" value={s.strength ?? 0.6} min={0} max={1.5} onChange={(v) => up({ settings: { strength: v } })} fmt={pct} />
          <RegionPicker kind={k} idx={i} c={c} />
          <Button size="sm" variant="ghost" onClick={() => up({ settings: { seed: Math.floor(Math.random() * 9999) } })}>Đổi lịch chớp ngẫu nhiên</Button>
          <p className="text-xs text-muted">Tia chớp lặp theo chu kỳ 96 giây; tiếng sấm (track Thunder Sound) khớp đúng các lần chớp, đến trễ vài giây.</p>
        </>
      )}
      {k === "text" && (
        <>
          <label className="block"><div className="label mb-1">Nội dung</div>
            <textarea className="field h-20 py-2" maxLength={300} value={s.text || ""} onChange={(e) => up({ settings: { text: e.target.value } })} /></label>
          {fontSel}
          <Slider label="Cỡ chữ" value={s.size ?? 0.05} min={0.015} max={0.2} step={0.005} onChange={(v) => up({ settings: { size: v } })} fmt={pct} />
          {color("#F4F4FF")}
          <Slider label="Phát sáng" value={s.glow ?? 0.5} min={0} max={2} onChange={(v) => up({ settings: { glow: v } })} fmt={pct} />
          <Slider label="Độ đậm" value={c.opacity} min={0} max={1} onChange={(v) => up({ opacity: v })} fmt={pct} />
          {posFields}
          {timing}
        </>
      )}
      {k === "countdown" && (
        <>
          <TimeInput label="Đếm ngược từ" value={s.seconds ?? D} onChange={(v) => up({ settings: { seconds: Math.max(1, v) } })} />
          <Select label="Định dạng" value={s.format || "HH:MM:SS"} onChange={(v) => up({ settings: { format: v } })} options={[{ key: "HH:MM:SS", label: "HH:MM:SS" }, { key: "MM:SS", label: "MM:SS" }]} />
          {fontSel}
          <Slider label="Cỡ chữ" value={s.size ?? 0.05} min={0.015} max={0.3} step={0.005} onChange={(v) => up({ settings: { size: v } })} fmt={pct} />
          {color("#E9DDFF")}
          <Slider label="Phát sáng" value={s.glow ?? 1} min={0} max={2} onChange={(v) => up({ settings: { glow: v } })} fmt={pct} />
          <Slider label="Nền mờ phía sau" value={s.bg_opacity ?? 0} min={0} max={1} onChange={(v) => up({ settings: { bg_opacity: v } })} fmt={pct} />
          <Slider label="Độ đậm chữ" value={s.opacity ?? 0.95} min={0.1} max={1} onChange={(v) => up({ settings: { opacity: v } })} fmt={pct} />
          {posFields}
          <p className="text-xs text-muted">Ẩn/hiện bằng nút mắt ở track Countdown.</p>
        </>
      )}
      {k === "music" && c.asset_id && (
        <>
          <div className="text-xs text-muted">{music[c.asset_id]?.title} · {fmtTime(music[c.asset_id]?.duration ?? 0)}</div>
          <Slider label="Âm lượng" value={c.volume} min={0} max={2} onChange={(v) => up({ volume: v })} fmt={pct} />
          <div className="grid grid-cols-2 gap-2">
            <TimeInput label="Cắt đầu (in)" value={c.in_point} onChange={(v) => up({ in_point: v })} max={music[c.asset_id]?.duration} />
            <TimeInput label="Cắt cuối (out)" value={s.out_point ?? music[c.asset_id]?.duration ?? 0} onChange={(v) => up({ settings: { out_point: v } })} max={music[c.asset_id]?.duration} />
          </div>
          <Slider label="Fade in" value={s.fade_in ?? 2} min={0} max={30} step={0.5} onChange={(v) => up({ settings: { fade_in: v } })} fmt={sec} />
          <Slider label="Fade out" value={s.fade_out ?? 3} min={0} max={30} step={0.5} onChange={(v) => up({ settings: { fade_out: v } })} fmt={sec} />
          <Switch label="Lặp lại đến hết clip" checked={c.loop} onChange={(v) => up({ loop: v })} />
          {c.loop && <Slider label="Crossfade chỗ nối vòng lặp" value={s.crossfade_loop ?? 2} min={0} max={8} step={0.5} onChange={(v) => up({ settings: { crossfade_loop: v } })} fmt={sec} />}
          {timing}
          <p className="text-xs text-muted">Nhiều bài: đặt các clip chồng lên nhau vài giây để chúng crossfade.</p>
        </>
      )}
      {(k === "rain_sound" || k === "thunder_sound") && (
        <>
          <Slider label="Âm lượng" value={c.volume} min={0} max={2} onChange={(v) => up({ volume: v })} fmt={pct} />
          {timing}
          {k === "thunder_sound" && <p className="text-xs text-muted">Sấm tổng hợp được canh theo lịch tia chớp của track Lighting.</p>}
        </>
      )}
    </div>
  );
}

