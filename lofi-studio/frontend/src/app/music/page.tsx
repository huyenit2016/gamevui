"use client";
import { Heart, Loader2, Music2, Pause, Play, Repeat, Search, Sparkles, Trash2, Upload, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { PageHead } from "@/components/shell/Shell";
import { Waveform } from "@/components/Waveform";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardHead, Empty, Segmented, Select, Slider, Switch } from "@/components/ui/controls";
import { api, fmtTime, url } from "@/lib/api";
import { toast, useApp } from "@/lib/store";
import type { Music, Project } from "@/lib/types";
import { cn } from "@/lib/utils";

type Chain = { ctx: AudioContext; low: BiquadFilterNode; mid: BiquadFilterNode; high: BiquadFilterNode; comp: DynamicsCompressorNode; wet: GainNode; dry: GainNode; out: GainNode };

function impulse(ctx: AudioContext, sec = 2.4) {
  const len = ctx.sampleRate * sec, b = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
  return b;
}

export default function MusicStudio() {
  const meta = useApp((s) => s.meta);
  const [list, setList] = useState<Music[]>([]);
  const [cat, setCat] = useState<string>("");
  const [q, setQ] = useState("");
  const [cur, setCur] = useState<Music | null>(null);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [vol, setVol] = useState(0.8);
  const [loopSel, setLoopSel] = useState(false);
  const [inP, setIn] = useState(0);
  const [outP, setOut] = useState(0);
  const [fadeIn, setFadeIn] = useState(2);
  const [fadeOut, setFadeOut] = useState(3);
  const [xf, setXf] = useState(2);
  const [tab, setTab] = useState<"track" | "mix" | "master">("track");
  const [eq, setEq] = useState({ low: 0, mid: 0, high: 0 });
  const [reverb, setReverb] = useState(0);
  const [comp, setComp] = useState(true);
  const [busy, setBusy] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const audio = useRef<HTMLAudioElement | null>(null);
  const chain = useRef<Chain | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = () => api.get<Music[]>(`/api/music?${cat ? `category=${cat}&` : ""}q=${encodeURIComponent(q)}`).then(setList).catch((e) => toast(e.message, "err"));
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [cat, q]);
  useEffect(() => { api.get<Project[]>("/api/projects").then(setProjects).catch(() => {}); }, []);

  const pick = (m: Music) => {
    audio.current?.pause();
    setPlaying(false); setT(0); setCur(m);
    setIn(m.loop_info.suggest_in ?? 0); setOut(m.loop_info.suggest_out ?? m.duration); setXf(m.loop_info.crossfade ?? 2);
    api.get<{ peaks: number[] }>(`/api/music/${m.id}/waveform`).then((r) => setPeaks(r.peaks)).catch(() => setPeaks([]));
    const a = new Audio(url(m.url));
    a.crossOrigin = "anonymous";
    a.volume = vol;
    a.ontimeupdate = () => setT(a.currentTime);
    a.onended = () => setPlaying(false);
    audio.current = a;
    chain.current = null;
  };

  // chuỗi Web Audio để nghe thử EQ / reverb / compressor (không ghi vào file; khi render, FFmpeg áp dụng thông số Master của dự án)
  const ensureChain = () => {
    if (chain.current || !audio.current) return;
    const ctx = new AudioContext();
    const src = ctx.createMediaElementSource(audio.current);
    const low = ctx.createBiquadFilter(); low.type = "lowshelf"; low.frequency.value = 110;
    const mid = ctx.createBiquadFilter(); mid.type = "peaking"; mid.frequency.value = 1000; mid.Q.value = 0.9;
    const high = ctx.createBiquadFilter(); high.type = "highshelf"; high.frequency.value = 6000;
    const cmp = ctx.createDynamicsCompressor(); cmp.threshold.value = -18; cmp.ratio.value = 3;
    const conv = ctx.createConvolver(); conv.buffer = impulse(ctx);
    const wet = ctx.createGain(), dry = ctx.createGain(), out = ctx.createGain();
    src.connect(low).connect(mid).connect(high);
    high.connect(cmp);
    cmp.connect(dry).connect(out);
    cmp.connect(conv).connect(wet).connect(out);
    out.connect(ctx.destination);
    chain.current = { ctx, low, mid, high, comp: cmp, wet, dry, out };
  };
  useEffect(() => {
    const c = chain.current;
    if (!c) return;
    c.low.gain.value = eq.low; c.mid.gain.value = eq.mid; c.high.gain.value = eq.high;
    c.wet.gain.value = reverb * 0.6; c.dry.gain.value = 1;
    c.comp.ratio.value = comp ? 3 : 1;
  }, [eq, reverb, comp, playing]);
  useEffect(() => { if (audio.current) audio.current.volume = vol; }, [vol]);
  // lặp vùng chọn để nghe chỗ nối
  useEffect(() => {
    const a = audio.current;
    if (!a || !loopSel) return;
    const id = setInterval(() => { if (a.currentTime >= outP - 0.05 || a.currentTime < inP) a.currentTime = inP; }, 50);
    return () => clearInterval(id);
  }, [loopSel, inP, outP]);
  useEffect(() => () => { audio.current?.pause(); chain.current?.ctx.close(); }, []);

  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    ensureChain();
    chain.current?.ctx.resume();
    if (a.paused) { a.play(); setPlaying(true); } else { a.pause(); setPlaying(false); }
  };

  const upload = async (f: File) => {
    const fd = new FormData();
    fd.append("file", f); fd.append("category", cat || "chill_lofi");
    setBusy(true);
    try { const m = await api.upload<Music>("/api/music/upload", fd); toast(`Đã tải lên “${m.title}”`, "ok"); await load(); pick(m); }
    catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  };
  const synth = async (mood: string) => {
    setBusy(true);
    try { const m = await api.post<Music>("/api/music/synth", { mood, bpm: mood === "sleep" ? 60 : mood === "study" ? 80 : 72 }); await load(); pick(m); toast("Đã tạo vòng nhạc demo (thuật toán, không bản quyền)", "ok"); }
    catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  };
  const patch = async (p: Partial<Music>) => {
    if (!cur) return;
    try { const m = await api.patch<Music>(`/api/music/${cur.id}`, p); setCur(m); setList((l) => l.map((x) => (x.id === m.id ? m : x))); } catch (e) { toast((e as Error).message, "err"); }
  };
  const applyTo = async (pid: string) => {
    if (!cur) return;
    try {
      const p = await api.get<Project>(`/api/projects/${pid}`);
      const tl = p.timeline!;
      const tracks = tl.tracks.map((tr) => tr.kind !== "music" ? tr : {
        ...tr, clips: [...tr.clips, { asset_kind: "music", asset_id: cur.id, start: tr.clips.length ? Math.max(0, tr.clips.reduce((a, c) => Math.max(a, c.start + c.duration), 0) - xf) : 0,
          duration: tr.clips.length ? Math.min(outP - inP, tl.duration) : tl.duration, in_point: inP, opacity: 1, volume: vol, loop: true, crossfade: 0,
          settings: { out_point: outP, fade_in: fadeIn, fade_out: fadeOut, crossfade_loop: xf } }],
      });
      await api.put(`/api/projects/${pid}/timeline`, { tracks, settings: { ...tl.settings, master: { ...tl.settings.master, eq_low: eq.low, eq_mid: eq.mid, eq_high: eq.high, reverb, compressor: comp } } });
      toast(`Đã thêm vào timeline “${p.name}” (kèm EQ/Reverb vào Master)`, "ok");
    } catch (e) { toast((e as Error).message, "err"); }
  };

  const D = cur?.duration || 1;
  const db = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)} dB`;
  return (
    <div className="pb-10">
      <PageHead title="Music Studio" sub="Nhạc của bạn hoặc nhạc có giấy phép. Cắt, fade, kiểm tra chỗ nối vòng lặp, EQ & hiệu ứng." right={
        <>
          <Button onClick={() => fileRef.current?.click()} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Upload />} Tải nhạc (MP3/WAV/FLAC)</Button>
          <input ref={fileRef} type="file" hidden accept=".mp3,.wav,.flac,.m4a,.ogg,audio/*" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} data-testid="music-file" />
        </>
      } />
      <div className="grid gap-4 px-4 sm:px-6 xl:grid-cols-[340px_minmax(0,1fr)_300px]">
        <Card className="flex max-h-[760px] flex-col">
          <CardHead title="Thư viện" sub={`${list.length} bài`} icon={<Music2 className="size-4" />} />
          <div className="space-y-2 p-3">
            <div className="relative"><Search className="absolute left-2.5 top-2.5 size-4 text-muted" />
              <input className="field pl-8" placeholder="Tìm tên, nghệ sĩ" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm nhạc" /></div>
            <div className="flex flex-wrap gap-1.5">
              <button className={cn("chip", !cat && "chip-on")} onClick={() => setCat("")}>Tất cả</button>
              {meta?.music_categories.map((c) => <button key={c.key} className={cn("chip", cat === c.key && "chip-on")} onClick={() => setCat(c.key)}>{c.label}</button>)}
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
            {!list.length && <div className="p-2"><Empty icon={<Music2 />} title="Chưa có nhạc" sub="Tải nhạc của bạn lên, hoặc tạo vòng nhạc demo bằng thuật toán để thử." /></div>}
            {list.map((m) => (
              <button key={m.id} onClick={() => pick(m)} className={cn("flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm transition", cur?.id === m.id ? "bg-primary-soft" : "hover:bg-surface-2")}>
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-primary/40 to-secondary/30">{cur?.id === m.id && playing ? <Volume2 className="size-4" /> : <Music2 className="size-4" />}</span>
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{m.title}</span><span className="block truncate text-xs text-muted">{m.artist || "—"} · {meta?.music_categories.find((c) => c.key === m.category)?.label}</span></span>
                {m.favorite && <Heart className="size-3.5 fill-accent text-accent" />}
                <span className="font-mono text-xs text-muted">{fmtTime(m.duration)}</span>
              </button>
            ))}
          </div>
          <div className="border-t border-line p-3">
            <div className="label mb-2">Tạo vòng nhạc demo (không bản quyền)</div>
            <div className="flex gap-1.5">{["chill", "study", "sleep"].map((m) => <Button key={m} size="sm" onClick={() => synth(m)} disabled={busy}><Sparkles /> {m}</Button>)}</div>
          </div>
        </Card>

        <div className="min-w-0 space-y-4">
          <Card>
            {!cur ? <div className="p-6"><Empty icon={<Music2 />} title="Chọn một bài trong thư viện" /></div> : (
              <div className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-semibold">{cur.title}</h2>
                    <p className="text-sm text-muted">{cur.artist || "Không rõ nghệ sĩ"} · {cur.sample_rate / 1000} kHz · {cur.channels === 1 ? "mono" : "stereo"} · {fmtTime(cur.duration)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={cur.loop_info.loopable ? "ok" : "warn"}>{cur.loop_info.loopable ? "lặp được" : "quá ngắn để lặp"}</Badge>
                    <Badge tone="cyan">{cur.license}</Badge>
                  </div>
                </div>
                <div className="mt-4 rounded-xl border border-line bg-bg/50 p-3">
                  <Waveform peaks={peaks} progress={t / D} selStart={inP / D} selEnd={outP / D} height={140}
                    onSeek={(f) => { if (audio.current) audio.current.currentTime = f * D; setT(f * D); }} />
                  <div className="mt-1 flex justify-between font-mono text-[10px] text-muted"><span>{fmtTime(0)}</span><span>{fmtTime(D / 2)}</span><span>{fmtTime(D)}</span></div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <Button size="icon" variant="primary" onClick={toggle} aria-label={playing ? "Tạm dừng" : "Phát"} data-testid="music-play">{playing ? <Pause /> : <Play />}</Button>
                  <span className="font-mono text-sm">{fmtTime(t)} / {fmtTime(D)}</span>
                  <Button size="sm" variant={loopSel ? "cyan" : "ghost"} onClick={() => { setLoopSel(!loopSel); if (audio.current) audio.current.currentTime = Math.max(inP, outP - 6); }}><Repeat /> Nghe chỗ nối</Button>
                  <div className="ml-auto flex w-44 items-center gap-2"><Volume2 className="size-4 text-muted" /><input type="range" min={0} max={1} step={0.01} value={vol} onChange={(e) => setVol(+e.target.value)} className="flex-1" aria-label="Âm lượng" /></div>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Slider label="Điểm vào (in)" value={inP} min={0} max={Math.max(0, outP - 1)} step={0.05} onChange={setIn} fmt={(v) => fmtTime(v) + `.${Math.round((v % 1) * 10)}`} />
                  <Slider label="Điểm ra (out)" value={outP} min={inP + 1} max={D} step={0.05} onChange={setOut} fmt={(v) => fmtTime(v) + `.${Math.round((v % 1) * 10)}`} />
                </div>
                <p className="mt-2 text-xs text-muted">
                  Phát hiện tự động: im lặng đầu {cur.loop_info.lead_silence ?? 0}s, cuối {cur.loop_info.tail_silence ?? 0}s → gợi ý {fmtTime(cur.loop_info.suggest_in ?? 0)}–{fmtTime(cur.loop_info.suggest_out ?? D)}.
                  Khi render, đoạn đuôi được trộn (crossfade) vào đầu để vòng lặp liền mạch.
                </p>
              </div>
            )}
          </Card>
          {cur && (
            <Card>
              <CardHead title="Thông tin bài" right={<div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => patch({ favorite: !cur.favorite })}><Heart className={cur.favorite ? "fill-accent text-accent" : ""} /> Yêu thích</Button>
                <Button size="sm" variant="danger" onClick={async () => { await api.del(`/api/music/${cur.id}`); audio.current?.pause(); setCur(null); load(); }}><Trash2 /> Xoá</Button>
              </div>} />
              <div className="grid gap-3 p-4 sm:grid-cols-2">
                <label><div className="label mb-1">Tên bài</div><input className="field" defaultValue={cur.title} key={cur.id + "t"} onBlur={(e) => patch({ title: e.target.value })} /></label>
                <label><div className="label mb-1">Nghệ sĩ</div><input className="field" defaultValue={cur.artist} key={cur.id + "a"} onBlur={(e) => patch({ artist: e.target.value })} /></label>
                <Select label="Thể loại" value={cur.category} onChange={(v) => patch({ category: v })} options={meta?.music_categories ?? []} />
                <label><div className="label mb-1">Giấy phép / nguồn</div><input className="field" defaultValue={cur.license} key={cur.id + "l"} onBlur={(e) => patch({ license: e.target.value })} placeholder="user-owned, CC-BY 4.0 …" /></label>
              </div>
              <p className="px-4 pb-4 text-xs text-muted">Chỉ dùng nhạc bạn sở hữu, nhạc miễn phí bản quyền hoặc có giấy phép phù hợp cho YouTube/TikTok.</p>
            </Card>
          )}
        </div>

        <Card className="h-fit">
          <div className="border-b border-line p-2.5">
            <Segmented value={tab} onChange={setTab} className="w-full [&>button]:flex-1" options={[{ key: "track", label: "Track" }, { key: "mix", label: "Mix" }, { key: "master", label: "Master" }]} />
          </div>
          <div className="space-y-3 p-4">
            {tab === "track" && (
              <>
                <Slider label="Fade in" value={fadeIn} min={0} max={30} step={0.5} onChange={setFadeIn} fmt={(v) => `${v}s`} />
                <Slider label="Fade out" value={fadeOut} min={0} max={30} step={0.5} onChange={setFadeOut} fmt={(v) => `${v}s`} />
                <Slider label="Crossfade vòng lặp / giữa các bài" value={xf} min={0} max={8} step={0.5} onChange={setXf} fmt={(v) => `${v}s`} />
                <Slider label="Âm lượng" value={vol} min={0} max={1} onChange={setVol} fmt={(v) => `${Math.round(v * 100)}%`} />
              </>
            )}
            {tab === "mix" && (
              <>
                <div className="label">EQ (nghe thử trực tiếp)</div>
                <Slider label="Low" value={eq.low} min={-12} max={12} step={0.5} onChange={(v) => setEq({ ...eq, low: v })} fmt={db} />
                <Slider label="Mid" value={eq.mid} min={-12} max={12} step={0.5} onChange={(v) => setEq({ ...eq, mid: v })} fmt={db} />
                <Slider label="High" value={eq.high} min={-12} max={12} step={0.5} onChange={(v) => setEq({ ...eq, high: v })} fmt={db} />
                <div className="label pt-2">Chuỗi hiệu ứng</div>
                <Slider label="Reverb" value={reverb} min={0} max={1} onChange={setReverb} fmt={(v) => `${Math.round(v * 100)}%`} />
                <Switch label="Compressor" checked={comp} onChange={setComp} />
              </>
            )}
            {tab === "master" && (
              <p className="text-sm text-muted">Khi render, âm thanh tổng được nén nhẹ và chuẩn hoá về -14 LUFS (mức YouTube). Chỉnh chi tiết trong Video Studio → Dự án → Master mix.</p>
            )}
            <div className="border-t border-line pt-3">
              <div className="label mb-1">Áp dụng vào timeline</div>
              <select className="field" defaultValue="" disabled={!cur} onChange={(e) => { if (e.target.value) { applyTo(e.target.value); e.target.value = ""; } }} aria-label="Chọn dự án">
                <option value="" disabled>Chọn dự án…</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <p className="mt-1 text-[11px] text-muted">Thêm bài (với in/out, fade, crossfade) vào track Music; EQ/Reverb/Compressor ghi vào Master của dự án.</p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
