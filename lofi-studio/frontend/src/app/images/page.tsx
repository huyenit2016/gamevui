"use client";
import { motion } from "framer-motion";
import { Bot, Check, Download, FolderPlus, Heart, Loader2, Maximize2, RefreshCw, Send, Shuffle, Sparkles, Trash2, Wand2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { PageHead } from "@/components/shell/Shell";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardHead, Empty, Segmented, Select } from "@/components/ui/controls";
import { api, url } from "@/lib/api";
import { toast, useApp } from "@/lib/store";
import type { Img, Project, PromptItem, Provider } from "@/lib/types";
import { cn } from "@/lib/utils";

type Msg = { from: "me" | "bot"; text: string };

export default function ImageStudio() {
  const meta = useApp((s) => s.meta);
  const [style, setStyle] = useState("anime_lofi");
  const [scene, setScene] = useState("rainy_night_developer");
  const [count, setCount] = useState(4);
  const [aspect, setAspect] = useState<"16:9" | "9:16" | "1:1">("16:9");
  const [quality, setQuality] = useState("standard");
  const [lighting, setLighting] = useState("mixed");
  const [seed, setSeed] = useState<string>("");
  const [extra, setExtra] = useState("");
  const [provider, setProvider] = useState("procedural");
  const [providers, setProviders] = useState<Provider[]>([]);
  const [prompts, setPrompts] = useState<PromptItem[]>([]);
  const [active, setActive] = useState(0);
  const [results, setResults] = useState<Img[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [gallery, setGallery] = useState<Img[]>([]);
  const [favOnly, setFavOnly] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [chat, setChat] = useState<Msg[]>([{ from: "bot", text: "Mình gợi ý chỉnh prompt theo từ khoá (chạy cục bộ). Thử: “thêm mưa và mèo”, “ấm hơn”, “tím hơn”, “thêm tuyết”." }]);
  const [ask, setAsk] = useState("");
  const [forPid, setForPid] = useState<string | null>(null);
  useEffect(() => {
    const f = new URLSearchParams(window.location.search).get("for");
    if (!f) return;
    setForPid(f);
    api.get<Project>(`/api/projects/${f}`).then((p) => { setScene(p.scene); setStyle(p.style); }).catch(() => {});
  }, []);

  const loadGallery = () => api.get<Img[]>(`/api/images${favOnly ? "?favorite=true" : ""}`).then(setGallery).catch((e) => toast(e.message, "err"));
  useEffect(() => { loadGallery(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [favOnly]);
  useEffect(() => {
    api.get<Provider[]>("/api/providers").then((p) => setProviders(p.filter((x) => x.kind === "image"))).catch(() => {});
    api.get<Project[]>("/api/projects").then(setProjects).catch(() => {});
  }, []);

  const prov = providers.find((p) => p.key === provider);
  const genPrompts = async () => {
    setBusy("prompts");
    try {
      const items = await api.post<PromptItem[]>("/api/prompts/generate", { style, scene, count, aspect, lighting, extra, seed: seed ? +seed : null });
      setPrompts(items); setActive(0);
    } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(null); }
  };
  const genImages = async (list?: string[]) => {
    const ps = list ?? prompts.map((p) => p.prompt);
    if (!ps.length) return toast("Hãy tạo prompt trước", "err");
    setBusy("images");
    try {
      const imgs = await api.post<Img[]>("/api/images/generate", { provider, prompts: ps, prompt_ids: prompts.map((p) => p.id).filter(Boolean), aspect, quality, scene, style, seed: seed ? +seed : null });
      setResults(imgs); setPicked(imgs[0]?.id ?? null); loadGallery();
      toast(`Đã tạo ${imgs.length} ảnh bằng ${prov?.label ?? provider}`, "ok");
    } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(null); }
  };
  const act = async (im: Img, what: "upscale" | "variations" | "fav" | "delete") => {
    setBusy(what + im.id);
    try {
      if (what === "upscale") { const n = await api.post<Img>(`/api/images/${im.id}/upscale`); setResults((r) => [n, ...r]); toast("Đã phóng to 2× (Lanczos, không phải AI)", "ok"); }
      if (what === "variations") { const n = await api.post<Img[]>(`/api/images/${im.id}/variations?count=4`); setResults(n); }
      if (what === "fav") { const n = await api.patch<Img>(`/api/images/${im.id}`, { favorite: !im.favorite }); setResults((r) => r.map((x) => (x.id === n.id ? n : x))); }
      if (what === "delete") { await api.del(`/api/images/${im.id}`); setResults((r) => r.filter((x) => x.id !== im.id)); }
      loadGallery();
    } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(null); }
  };
  const toProject = async (im: Img, pid: string) => {
    try {
      let id = pid;
      if (pid === "__new") {
        const p = await api.post<Project>("/api/projects", { name: (meta?.scenes.find((s) => s.key === scene)?.label ?? "Lofi") + " · 1 giờ", scene, style, duration: 3600 });
        id = p.id;
      }
      const p = await api.get<Project>(`/api/projects/${id}`);
      const tl = p.timeline!;
      const tracks = tl.tracks.map((t) => t.kind === "background"
        ? { ...t, clips: [{ asset_kind: "image", asset_id: im.id, start: 0, duration: tl.duration, in_point: 0, opacity: 1, volume: 1, loop: true, crossfade: 0, settings: { motion: "none" } }] }
        : t);
      await api.put(`/api/projects/${id}/timeline`, { tracks });
      toast("Đã đặt làm ảnh nền của dự án", "ok");
      window.location.href = `/studio?project=${id}`;
    } catch (e) { toast((e as Error).message, "err"); }
  };
  const send = async () => {
    const q = ask.trim();
    if (!q) return;
    setAsk("");
    setChat((c) => [...c, { from: "me", text: q }]);
    const base = prompts[active]?.prompt;
    if (!base) { setChat((c) => [...c, { from: "bot", text: "Bấm “Tạo prompt” trước, mình sẽ chỉnh prompt đang chọn." }]); return; }
    try {
      const r = await api.post<{ prompt: string }>("/api/prompts/refine", { prompt: base, instruction: q });
      const changed = r.prompt !== base;
      if (changed) setPrompts((ps) => ps.map((p, i) => (i === active ? { ...p, prompt: r.prompt } : p)));
      setChat((c) => [...c, { from: "bot", text: changed ? `Đã cập nhật prompt #${active + 1}: …${r.prompt.slice(-140)}` : "Mình chưa hiểu từ khoá đó. Thử: mưa, tuyết, sấm, cam, mèo, ấm, tím, xanh, cây, lửa." }]);
    } catch (e) { setChat((c) => [...c, { from: "bot", text: (e as Error).message }]); }
  };

  const ratio = aspect === "16:9" ? "aspect-video" : aspect === "9:16" ? "aspect-[9/16]" : "aspect-square";
  const sel = useMemo(() => results.find((r) => r.id === picked) ?? null, [results, picked]);

  return (
    <div className="pb-10">
      <PageHead title="Image Studio" sub="Sinh 4–8 prompt cùng bộ nhận diện, tạo ảnh bằng nhà cung cấp bạn chọn, chọn ảnh đẹp nhất cho video." />
      <div className="grid gap-4 px-4 sm:px-6 xl:grid-cols-[320px_minmax(0,1fr)_300px]">
        <Card>
          <CardHead title="Thiết lập" icon={<Wand2 className="size-4" />} />
          <div className="space-y-3 p-4">
            <Select label="Phong cách" value={style} onChange={setStyle} options={meta?.styles ?? []} />
            <Select label="Chủ đề" value={scene} onChange={setScene} options={meta?.scenes ?? []} />
            <div>
              <div className="label mb-1">Tỉ lệ</div>
              <Segmented value={aspect} onChange={setAspect} className="w-full [&>button]:flex-1" options={[{ key: "16:9", label: "16:9" }, { key: "9:16", label: "9:16" }, { key: "1:1", label: "1:1" }]} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Select label="Số biến thể" value={String(count)} onChange={(v) => setCount(+v)} options={[4, 5, 6, 7, 8].map((n) => ({ key: String(n), label: `${n} ảnh` }))} />
              <Select label="Chất lượng" value={quality} onChange={setQuality} options={[{ key: "draft", label: "Nháp" }, { key: "standard", label: "Chuẩn" }, { key: "ultra", label: "Siêu nét 2×" }]} />
            </div>
            <Select label="Ánh sáng" value={lighting} onChange={setLighting} options={[{ key: "mixed", label: "Đèn bàn + neon" }, { key: "neon", label: "Neon tím xanh" }, { key: "warm", label: "Vàng ấm" }, { key: "moon", label: "Ánh trăng" }]} />
            <label className="block"><div className="label mb-1">Seed (để trống = ngẫu nhiên)</div>
              <div className="flex gap-2"><input className="field font-mono" value={seed} onChange={(e) => setSeed(e.target.value.replace(/\D/g, "").slice(0, 10))} placeholder="vd. 2026" />
                <Button size="icon" variant="ghost" aria-label="Seed ngẫu nhiên" onClick={() => setSeed(String(Math.floor(Math.random() * 1e6)))}><Shuffle /></Button></div></label>
            <label className="block"><div className="label mb-1">Prompt thêm (tuỳ chọn)</div>
              <textarea className="field h-16 py-2" maxLength={600} value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="vd. a vintage radio on the shelf" /></label>
            <Select label="Nhà cung cấp ảnh" value={provider} onChange={setProvider}
              options={providers.map((p) => ({ key: p.key, label: `${p.label}${p.available ? "" : " — chưa sẵn sàng"}` }))} />
            {prov && <p className={cn("text-xs", prov.available ? "text-muted" : "text-warn")}>{prov.message}</p>}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <Button onClick={genPrompts} disabled={!!busy} data-testid="btn-prompts">{busy === "prompts" ? <Loader2 className="animate-spin" /> : <Sparkles />} Tạo prompt</Button>
              <Button variant="primary" onClick={() => genImages()} disabled={!!busy || !prompts.length || !prov?.available} data-testid="btn-generate">
                {busy === "images" ? <Loader2 className="animate-spin" /> : <Wand2 />} Tạo ảnh</Button>
            </div>
          </div>
        </Card>

        <div className="min-w-0 space-y-4">
          {prompts.length > 0 && (
            <Card>
              <CardHead title={`${prompts.length} prompt`} sub="Bấm để chọn, sửa trực tiếp trong ô" right={<Badge tone="cyan">bộ nhận diện chung</Badge>} />
              <div className="flex gap-2 overflow-x-auto p-3">
                {prompts.map((p, i) => (
                  <button key={i} onClick={() => setActive(i)} className={cn("chip shrink-0", i === active && "chip-on")}>#{i + 1} · {p.camera}</button>
                ))}
              </div>
              <div className="px-3 pb-3">
                <textarea className="field h-28 py-2 font-mono text-xs leading-relaxed" value={prompts[active]?.prompt ?? ""} aria-label="Prompt đang chọn"
                  onChange={(e) => setPrompts((ps) => ps.map((p, i) => (i === active ? { ...p, prompt: e.target.value } : p)))} />
              </div>
            </Card>
          )}
          <Card>
            <CardHead title="Kết quả" sub={results.length ? `${results.length} ảnh · ${results[0].width}×${results[0].height}` : "Chưa có"}
              right={results.length ? <Button size="sm" onClick={() => genImages()} disabled={!!busy}><RefreshCw /> Tạo lại</Button> : null} />
            <div className="p-3">
              {busy === "images" && <div className="grid grid-cols-2 gap-3">{prompts.slice(0, 4).map((_, i) => <div key={i} className={cn(ratio, "animate-pulse rounded-xl bg-surface-3")} />)}</div>}
              {!busy && !results.length && <Empty icon={<Wand2 />} title="Tạo prompt rồi bấm “Tạo ảnh”" sub="Mặc định dùng bộ vẽ Procedural chạy offline (không phải AI). Cấu hình ComfyUI / Hugging Face / OpenAI ở trang AI Providers." />}
              {busy !== "images" && results.length > 0 && (
                <div className={cn("grid gap-3", aspect === "9:16" ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-1 sm:grid-cols-2")} data-testid="results">
                  {results.map((im, i) => (
                    <motion.button key={im.id} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.05 }}
                      onClick={() => setPicked(im.id)}
                      className={cn("group relative overflow-hidden rounded-xl border-2 text-left transition", picked === im.id ? "border-secondary shadow-[0_0_0_4px_rgba(64,201,255,.2)]" : "border-transparent hover:border-primary/50")}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url(im.thumb)} alt={`Ảnh ${i + 1}`} className={cn(ratio, "w-full object-cover")} />
                      {picked === im.id && <span className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-secondary text-bg"><Check className="size-4" /></span>}
                      {im.favorite && <Heart className="absolute left-2 top-2 size-4 fill-accent text-accent" />}
                      <span className="absolute bottom-2 left-2 rounded bg-black/60 px-1.5 text-[10px] text-white/80">seed {im.seed}</span>
                    </motion.button>
                  ))}
                </div>
              )}
              {sel && (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-bg/40 p-2.5">
                  <Button size="sm" onClick={() => act(sel, "variations")} disabled={!!busy}><Shuffle /> Biến thể</Button>
                  <Button size="sm" onClick={() => act(sel, "upscale")} disabled={!!busy}><Maximize2 /> Phóng to 2×</Button>
                  <Button size="sm" variant="ghost" onClick={() => act(sel, "fav")}><Heart className={sel.favorite ? "fill-accent text-accent" : ""} /> Yêu thích</Button>
                  <a className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs text-muted hover:bg-surface-2 hover:text-fg" href={url(sel.url)} download><Download className="size-4" /> PNG</a>
                  <Button size="sm" variant="ghost" onClick={() => act(sel, "delete")}><Trash2 /> Xoá</Button>
                  {forPid && <Button size="sm" variant="primary" onClick={() => toProject(sel, forPid)} data-testid="use-for-project"><Check /> Dùng ảnh này cho dự án</Button>}
                  <div className="ml-auto flex items-center gap-2">
                    <FolderPlus className="size-4 text-primary" />
                    <select className="field h-8 w-52 text-xs" defaultValue="" aria-label="Dùng cho dự án" data-testid="to-project"
                      onChange={(e) => e.target.value && toProject(sel, e.target.value)}>
                      <option value="" disabled>Dùng làm nền cho dự án…</option>
                      <option value="__new">+ Dự án mới (1 giờ)</option>
                      {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>

        <Card className="flex max-h-[720px] flex-col">
          <CardHead title="Trợ lý prompt" sub="Gợi ý theo luật, không gọi AI" icon={<Bot className="size-4" />} />
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3 text-sm">
            {chat.map((m, i) => (
              <div key={i} className={cn("max-w-[90%] rounded-xl px-3 py-2", m.from === "me" ? "ml-auto bg-primary/25" : "bg-surface-2 text-fg/90")}>{m.text}</div>
            ))}
          </div>
          <form className="flex gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <input className="field" value={ask} onChange={(e) => setAsk(e.target.value)} placeholder="vd. thêm mèo cam, ấm hơn" aria-label="Yêu cầu chỉnh prompt" />
            <Button size="icon" variant="primary" aria-label="Gửi"><Send /></Button>
          </form>
        </Card>
      </div>

      <div className="mt-8 px-4 sm:px-6">
        <div className="mb-3 flex items-center gap-3">
          <h2 className="text-lg font-semibold">Thư viện ảnh</h2>
          <Segmented value={favOnly ? "fav" : "all"} onChange={(v) => setFavOnly(v === "fav")} options={[{ key: "all", label: "Tất cả" }, { key: "fav", label: "Yêu thích" }]} />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {gallery.map((im) => (
            <button key={im.id} onClick={() => { setResults((r) => (r.some((x) => x.id === im.id) ? r : [im, ...r])); setPicked(im.id); window.scrollTo({ top: 0, behavior: "smooth" }); }}
              className="group relative overflow-hidden rounded-xl border border-line hover:border-primary/60">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url(im.thumb)} alt={im.prompt.slice(0, 60)} className="aspect-video w-full object-cover transition group-hover:scale-105" />
              <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1 text-[9px] uppercase text-white/80">{im.provider}</span>
              {im.favorite && <Heart className="absolute right-1.5 top-1.5 size-3.5 fill-accent text-accent" />}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
