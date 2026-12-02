export type Opt = { key: string; label: string };
export type Preset = { key: string; label: string; width: number; height: number; fps: number; quality: string };
export type Meta = {
  styles: Opt[]; scenes: Opt[]; presets: Preset[]; tracks: { kind: TrackKind; name: string }[];
  effects: Opt[]; lighting: Opt[]; ambience: Opt[]; music_categories: Opt[]; fonts: string[]; positions: string[]; durations: number[];
};
export type TrackKind = "background" | "rain" | "environment" | "lighting" | "text" | "countdown" | "music" | "rain_sound" | "thunder_sound";

export type Img = {
  id: string; provider: string; prompt: string; seed: number; width: number; height: number; favorite: boolean;
  meta: { window_rect?: [number, number, number, number]; scene?: string; style?: string; aspect?: string; [k: string]: unknown };
  created_at: string; url: string; thumb: string;
};
export type Music = {
  id: string; title: string; artist: string; category: string; license: string; duration: number; sample_rate: number;
  channels: number; favorite: boolean; created_at: string; url: string;
  loop_info: { suggest_in?: number; suggest_out?: number; lead_silence?: number; tail_silence?: number; loopable?: boolean; crossfade?: number };
};
export type Sfx = { id: string; name: string; category: string; source: string; settings: { kind?: string; duration?: number }; url: string };

export type Clip = {
  id?: string; asset_kind: string; asset_id: string | null; start: number; duration: number; in_point: number;
  opacity: number; volume: number; loop: boolean; crossfade: number; settings: Record<string, any>;
};
export type Track = { id?: string; kind: TrackKind; name: string; position: number; muted: boolean; volume: number; settings: Record<string, any>; clips: Clip[] };
export type Logo = { enabled: boolean; text: string; tagline: string; show_tagline: boolean; color: string; size: number; position: string; opacity: number; glow: number; image: string | null; image_url?: string; image_width?: number };
export type Master = { volume: number; eq_low: number; eq_mid: number; eq_high: number; reverb: number; compressor: boolean; normalize: boolean; fade_in: number; fade_out: number };
export type TimelineSettings = { logo: Logo; master: Master; video_fade: { in: number; out: number }; preset: string; quality: string; [k: string]: any };
export type Timeline = { id: string; duration: number; settings: TimelineSettings; tracks: Track[] };

export type Render = { id: string; project_id: string; job_id: string; width: number; height: number; duration: number; size_bytes: number; preset: string; name: string; created_at: string; url: string; thumb: string; project_name?: string };
export type Project = {
  id: string; name: string; scene: string; style: string; duration: number; status: string; settings: Record<string, any>;
  created_at: string; updated_at: string; thumb: string | null; renders: Render[]; timeline?: Timeline;
};
export type Job = {
  id: string; project_id: string; status: "queued" | "running" | "done" | "failed" | "cancelled"; progress: number; preset: string;
  error: string; output: string | null; duration: number; width: number; height: number; created_at: string; started_at: string | null; finished_at: string | null;
};
export type Template = { id: string; name: string; description: string; scene: string; style: string; duration: number; settings: any };
export type Provider = { key: string; label: string; kind: string; offline?: boolean; available: boolean; configured: boolean; message: string; enabled: boolean };
export type PromptItem = { id?: string; index: number; prompt: string; negative: string; camera: string; moment: string };
