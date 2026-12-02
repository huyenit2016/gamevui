"use client";
import { create } from "zustand";
import { api } from "./api";
import type { Clip, Img, Meta, Music, Project, Sfx, Timeline, TimelineSettings, TrackKind } from "./types";

type Toast = { id: number; text: string; kind: "info" | "ok" | "err" };

type AppState = {
  meta: Meta | null;
  loadMeta: () => Promise<void>;
  toasts: Toast[];
  toast: (text: string, kind?: Toast["kind"]) => void;
  drop: (id: number) => void;
};

let tid = 0;
export const useApp = create<AppState>((set, get) => ({
  meta: null,
  loadMeta: async () => {
    if (get().meta) return;
    try { set({ meta: await api.get<Meta>("/api/meta") }); }
    catch (e) { get().toast((e as Error).message, "err"); }
  },
  toasts: [],
  toast: (text, kind = "info") => {
    const id = ++tid;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, kind }] }));
    setTimeout(() => get().drop(id), kind === "err" ? 7000 : 3500);
  },
  drop: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export const toast = (t: string, k?: Toast["kind"]) => useApp.getState().toast(t, k);

// ---------------------------------------------------------------- trình dựng video
export type Sel = { track: TrackKind; idx: number } | null;
export type DrawTarget = null | { type: "clip"; track: TrackKind; idx: number } | { type: "image"; id: string };

type EditorState = {
  project: Project | null;
  tl: Timeline | null;
  images: Record<string, Img>;
  music: Record<string, Music>;
  sfx: Record<string, Sfx>;
  dirty: boolean;
  saving: boolean;
  sel: Sel;
  playhead: number;
  playing: boolean;
  zoom: number; // px / giây
  drawTarget: DrawTarget;
  setDrawTarget: (d: DrawTarget) => void;
  load: (pid: string) => Promise<void>;
  loadAssets: () => Promise<void>;
  select: (s: Sel) => void;
  setPlayhead: (t: number) => void;
  setPlaying: (p: boolean) => void;
  setZoom: (z: number) => void;
  setDuration: (d: number) => void;
  setSettings: (patch: Partial<TimelineSettings>) => void;
  updateTrack: (kind: TrackKind, patch: { muted?: boolean; volume?: number }) => void;
  updateClip: (kind: TrackKind, idx: number, patch: Partial<Clip> & { settings?: Record<string, any> }) => void;
  addClip: (kind: TrackKind, clip: Partial<Clip>) => void;
  removeClip: (kind: TrackKind, idx: number) => void;
  save: () => Promise<void>;
};

const blankClip = (D: number): Clip => ({ asset_kind: "", asset_id: null, start: 0, duration: D, in_point: 0, opacity: 1, volume: 1, loop: true, crossfade: 0, settings: {} });

let saveTimer: ReturnType<typeof setTimeout> | null = null;

export const useEditor = create<EditorState>((set, get) => {
  const mutate = (fn: (tl: Timeline) => void) => {
    const tl = get().tl;
    if (!tl) return;
    const copy: Timeline = JSON.parse(JSON.stringify(tl));
    fn(copy);
    set({ tl: copy, dirty: true });
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => get().save(), 900); // tự lưu
  };
  return {
    project: null, tl: null, images: {}, music: {}, sfx: {}, dirty: false, saving: false, sel: null,
    playhead: 0, playing: false, zoom: 0, drawTarget: null,
    setDrawTarget: (drawTarget) => set({ drawTarget }),
    load: async (pid) => {
      const p = await api.get<Project>(`/api/projects/${pid}`);
      set({ project: p, tl: p.timeline!, dirty: false, sel: null, playhead: 0, playing: false, zoom: 0 });
      await get().loadAssets();
    },
    loadAssets: async () => {
      const [imgs, mus, sfx] = await Promise.all([api.get<Img[]>("/api/images"), api.get<Music[]>("/api/music"), api.get<Sfx[]>("/api/sfx")]);
      set({
        images: Object.fromEntries(imgs.map((i) => [i.id, i])),
        music: Object.fromEntries(mus.map((m) => [m.id, m])),
        sfx: Object.fromEntries(sfx.map((s) => [s.id, s])),
      });
    },
    select: (sel) => set({ sel }),
    setPlayhead: (t) => set({ playhead: Math.max(0, Math.min(t, get().tl?.duration ?? 0)) }),
    setPlaying: (playing) => set({ playing }),
    setZoom: (zoom) => set({ zoom }),
    setDuration: (d) => mutate((tl) => {
      const old = tl.duration;
      tl.duration = d;
      for (const t of tl.tracks) for (const c of t.clips) {
        if (c.start <= 0.01 && Math.abs(c.duration - old) < 0.5) c.duration = d;
        if (c.start >= d) c.start = Math.max(0, d - 10);
        if (c.start + c.duration > d) c.duration = Math.max(1, d - c.start);
        if (t.kind === "countdown" && Math.abs((c.settings.seconds ?? old) - old) < 0.5) c.settings.seconds = d;
      }
    }),
    setSettings: (patch) => mutate((tl) => { tl.settings = { ...tl.settings, ...patch }; }),
    updateTrack: (kind, patch) => mutate((tl) => { Object.assign(tl.tracks.find((t) => t.kind === kind)!, patch); }),
    updateClip: (kind, idx, patch) => mutate((tl) => {
      const c = tl.tracks.find((t) => t.kind === kind)!.clips[idx];
      if (!c) return;
      const { settings, ...rest } = patch;
      Object.assign(c, rest);
      if (settings) c.settings = { ...c.settings, ...settings };
    }),
    addClip: (kind, clip) => mutate((tl) => {
      const t = tl.tracks.find((x) => x.kind === kind)!;
      t.clips.push({ ...blankClip(tl.duration), ...clip, settings: { ...(clip.settings || {}) } });
      t.clips.sort((a, b) => a.start - b.start);
      set({ sel: { track: kind, idx: t.clips.findIndex((c) => c === t.clips[t.clips.length - 1]) } });
    }),
    removeClip: (kind, idx) => mutate((tl) => { tl.tracks.find((t) => t.kind === kind)!.clips.splice(idx, 1); set({ sel: null }); }),
    save: async () => {
      const { project, tl } = get();
      if (!project || !tl) return;
      set({ saving: true });
      try {
        const saved = await api.put<Timeline>(`/api/projects/${project.id}/timeline`, {
          duration: tl.duration, settings: tl.settings,
          tracks: tl.tracks.map((t) => ({ kind: t.kind, muted: t.muted, volume: t.volume, settings: t.settings, clips: t.clips })),
        });
        // giữ nguyên trạng thái đang sửa nếu người dùng đã đổi tiếp trong lúc lưu
        if (get().tl === tl) set({ tl: saved, dirty: false });
      } catch (e) {
        toast("Lưu timeline lỗi: " + (e as Error).message, "err");
      } finally { set({ saving: false }); }
    },
  };
});
