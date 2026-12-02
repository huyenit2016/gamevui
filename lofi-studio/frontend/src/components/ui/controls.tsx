"use client";
import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("panel", className)} {...p} />;
}

export function CardHead({ title, sub, right, icon }: { title: string; sub?: string; right?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 border-b border-line px-4 py-3">
      {icon && <div className="grid size-8 place-items-center rounded-lg bg-primary-soft text-primary">{icon}</div>}
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-sm font-semibold">{title}</h3>
        {sub && <p className="truncate text-xs text-muted">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function Slider({ label, value, min, max, step = 0.01, onChange, fmt, className }: {
  label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; fmt?: (v: number) => string; className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-muted">{label}</span>
        <span className="font-mono text-fg/90">{fmt ? fmt(value) : value}</span>
      </div>
      <input type="range" className="w-full" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))} aria-label={label} />
    </label>
  );
}

export function Select({ label, value, onChange, options, className }: {
  label?: string; value: string; onChange: (v: string) => void; options: { key: string; label: string }[]; className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      {label && <div className="label mb-1">{label}</div>}
      <select className="field cursor-pointer" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
        {options.map((o) => <option key={o.key} value={o.key} className="bg-surface">{o.label}</option>)}
      </select>
    </label>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
      {label && <span className="text-muted">{label}</span>}
      <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
        className={cn("relative h-5 w-9 rounded-full border border-line transition", checked ? "bg-primary" : "bg-surface-3")}>
        <span className={cn("absolute top-0.5 size-3.5 rounded-full bg-white transition", checked ? "left-[18px]" : "left-0.5")} />
      </button>
    </label>
  );
}

export function Progress({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cn("h-1.5 overflow-hidden rounded-full bg-surface-3", className)}>
      <div className="h-full rounded-full bg-gradient-to-r from-primary via-accent to-secondary transition-[width] duration-500" style={{ width: `${Math.round(value * 100)}%` }} />
    </div>
  );
}

export function Badge({ children, tone = "default", className }: { children: React.ReactNode; tone?: "default" | "ok" | "warn" | "bad" | "cyan"; className?: string }) {
  const t = { default: "bg-primary-soft text-primary border-primary/30", ok: "bg-ok/10 text-ok border-ok/30", warn: "bg-warn/10 text-warn border-warn/30",
    bad: "bg-bad/10 text-bad border-bad/30", cyan: "bg-secondary-soft text-secondary border-secondary/30" }[tone];
  return <span className={cn("inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide", t, className)}>{children}</span>;
}

export function Segmented<T extends string>({ value, onChange, options, className }: {
  value: T; onChange: (v: T) => void; options: { key: T; label: React.ReactNode }[]; className?: string;
}) {
  return (
    <div className={cn("inline-flex rounded-lg border border-line bg-bg/60 p-0.5", className)} role="tablist">
      {options.map((o) => (
        <button key={o.key} type="button" role="tab" aria-selected={value === o.key} onClick={() => onChange(o.key)}
          className={cn("rounded-md px-3 py-1 text-xs transition", value === o.key ? "bg-primary text-white shadow" : "text-muted hover:text-fg")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Empty({ icon, title, sub, action }: { icon: React.ReactNode; title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line px-6 py-12 text-center">
      <div className="grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary">{icon}</div>
      <p className="font-medium">{title}</p>
      {sub && <p className="max-w-sm text-sm text-muted">{sub}</p>}
      {action}
    </div>
  );
}
