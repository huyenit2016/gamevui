"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Bot, Clapperboard, Film, FolderKanban, ImagePlus, LayoutDashboard, LayoutTemplate, Music2, Settings, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useApp } from "@/lib/store";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/images", label: "Image Studio", icon: ImagePlus },
  { href: "/music", label: "Music Studio", icon: Music2 },
  { href: "/studio", label: "Video Studio", icon: Clapperboard },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/templates", label: "Templates", icon: LayoutTemplate },
  { href: "/providers", label: "AI Providers", icon: Bot },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Brand({ small }: { small?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative grid size-9 place-items-center rounded-xl bg-gradient-to-br from-primary/30 to-secondary/20 ring-1 ring-primary/40">
        <Film className="size-4 text-primary" />
      </div>
      {!small && (
        <div className="leading-tight">
          <div className="neon text-lg font-bold lowercase tracking-tight text-[#C9A8FF]">huyenit</div>
          <div className="text-[10px] font-medium uppercase tracking-[.18em] text-muted">Chill Lofi Studio</div>
        </div>
      )}
    </div>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { toasts, drop, loadMeta } = useApp();
  const [online, setOnline] = useState<boolean | null>(null);
  useEffect(() => {
    loadMeta();
    const ping = () => api.get("/api/health").then(() => setOnline(true)).catch(() => setOnline(false));
    ping();
    const t = setInterval(ping, 15000);
    return () => clearInterval(t);
  }, [loadMeta]);
  const active = (h: string) => (h === "/" ? path === "/" : path.startsWith(h));
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-line bg-surface/50 px-3 py-4 backdrop-blur lg:flex">
        <div className="px-2"><Brand /></div>
        <nav className="mt-7 flex flex-col gap-0.5" aria-label="Điều hướng chính">
          {NAV.map(({ href, label, icon: I }) => (
            <Link key={href} href={href}
              className={cn("group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition",
                active(href) ? "bg-primary-soft text-fg" : "text-muted hover:bg-surface-2 hover:text-fg")}>
              {active(href) && <motion.span layoutId="nav" className="absolute inset-y-1 left-0 w-0.5 rounded-full bg-primary" />}
              <I className={cn("size-4", active(href) ? "text-primary" : "")} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto rounded-xl border border-line bg-bg/40 p-3 text-xs">
          <div className="flex items-center gap-2">
            <span className={cn("size-2 rounded-full", online ? "bg-ok shadow-[0_0_8px] shadow-ok" : online === false ? "bg-bad" : "bg-muted")} />
            <span className="text-muted">{online ? "API đang chạy" : online === false ? "Mất kết nối API" : "Đang kiểm tra…"}</span>
          </div>
          <p className="mt-2 font-mono text-[10px] uppercase tracking-[.2em] text-muted/70">code • create • inspire</p>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-2 overflow-x-auto border-b border-line bg-bg/80 px-3 py-2 backdrop-blur lg:hidden">
          <Brand small />
          {NAV.map(({ href, label, icon: I }) => (
            <Link key={href} href={href} aria-label={label} title={label}
              className={cn("grid size-9 shrink-0 place-items-center rounded-lg", active(href) ? "bg-primary-soft text-primary" : "text-muted")}>
              <I className="size-4" />
            </Link>
          ))}
        </header>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
      <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div key={t.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 30 }}
              className={cn("pointer-events-auto flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm shadow-card backdrop-blur",
                t.kind === "err" ? "border-bad/40 bg-[#2a1220]/95" : t.kind === "ok" ? "border-ok/30 bg-[#0f2420]/95" : "border-line bg-surface/95")}>
              <span className="flex-1">{t.text}</span>
              <button onClick={() => drop(t.id)} aria-label="Đóng" className="text-muted hover:text-fg"><X className="size-4" /></button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

export function PageHead({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 px-4 pb-4 pt-6 sm:px-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </div>
  );
}
