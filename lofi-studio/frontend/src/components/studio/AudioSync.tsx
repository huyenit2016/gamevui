"use client";
import { useEffect, useRef } from "react";
import { url } from "@/lib/api";
import { useEditor } from "@/lib/store";

/** Phát thử nhạc + tiếng môi trường trên trình duyệt, đồng bộ theo playhead (gần đúng; bản render mới là chuẩn). */
export function AudioSync() {
  const { tl, playing, music, sfx } = useEditor();
  const els = useRef(new Map<string, HTMLAudioElement>());
  useEffect(() => {
    const stopAll = () => els.current.forEach((a) => a.pause());
    if (!tl || !playing) { stopAll(); return; }
    const tick = () => {
      const t = useEditor.getState().playhead;
      const want = new Set<string>();
      for (const tr of tl.tracks) {
        if (tr.muted || !["music", "rain_sound", "thunder_sound"].includes(tr.kind)) continue;
        tr.clips.forEach((c, i) => {
          if (t < c.start || t >= c.start + c.duration || !c.asset_id) return;
          const src = tr.kind === "music" ? music[c.asset_id]?.url : sfx[c.asset_id]?.url;
          if (!src) return;
          const key = `${tr.kind}:${i}:${c.asset_id}`;
          want.add(key);
          let a = els.current.get(key);
          if (!a) { a = new Audio(url(src)); a.loop = true; a.preload = "auto"; els.current.set(key, a); }
          a.volume = Math.max(0, Math.min(1, c.volume * tr.volume));
          const inP = c.in_point || 0;
          const len = (tr.kind === "music" ? (c.settings.out_point ?? music[c.asset_id]?.duration) : a.duration) || a.duration || 0;
          const target = len ? inP + ((t - c.start) % Math.max(0.1, len - inP)) : t - c.start;
          if (Math.abs(a.currentTime - target) > 0.6) { try { a.currentTime = target; } catch {} }
          if (a.paused) a.play().catch(() => {});
        });
      }
      els.current.forEach((a, k) => { if (!want.has(k)) a.pause(); });
    };
    tick();
    const id = setInterval(tick, 250);
    return () => { clearInterval(id); stopAll(); };
  }, [tl, playing, music, sfx]);
  useEffect(() => () => els.current.forEach((a) => { a.pause(); a.src = ""; }), []);
  return null;
}
