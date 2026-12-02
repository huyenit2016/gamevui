import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
export const cn = (...a: ClassValue[]) => twMerge(clsx(a));
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
