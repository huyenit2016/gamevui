// Gọi API FastAPI. Mặc định dùng đường dẫn tương đối /api (Next rewrite sang backend);
// đặt NEXT_PUBLIC_API_URL nếu chạy frontend tĩnh ở nơi khác.
const BASE = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");

export const url = (p: string) => (p.startsWith("http") ? p : BASE + p);

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

async function req<T>(method: string, path: string, body?: unknown): Promise<T> {
  const init: RequestInit = { method, headers: {} };
  if (body instanceof FormData) init.body = body;
  else if (body !== undefined) { init.body = JSON.stringify(body); (init.headers as Record<string, string>)["Content-Type"] = "application/json"; }
  let r: Response;
  try { r = await fetch(url(path), init); }
  catch { throw new ApiError(0, "Không kết nối được máy chủ API (backend đã chạy chưa? cổng 8000)"); }
  if (!r.ok) {
    let msg = r.statusText;
    try { const j = await r.json(); msg = typeof j.detail === "string" ? j.detail : JSON.stringify(j.detail ?? j); } catch {}
    throw new ApiError(r.status, msg);
  }
  return r.json() as Promise<T>;
}

export const api = {
  get: <T>(p: string) => req<T>("GET", p),
  post: <T>(p: string, b?: unknown) => req<T>("POST", p, b ?? {}),
  put: <T>(p: string, b: unknown) => req<T>("PUT", p, b),
  patch: <T>(p: string, b: unknown) => req<T>("PATCH", p, b),
  del: <T>(p: string) => req<T>("DELETE", p),
  upload: <T>(p: string, form: FormData) => req<T>("POST", p, form),
};

export const fmtTime = (s: number, forceH = false) => {
  s = Math.max(0, Math.floor(s));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return h || forceH ? `${p(h)}:${p(m)}:${p(x)}` : `${p(m)}:${p(x)}`;
};
export const fmtDur = (s: number) => (s >= 3600 ? `${+(s / 3600).toFixed(2)} giờ` : s >= 60 ? `${+(s / 60).toFixed(1)} phút` : `${Math.round(s)} giây`);
export const fmtSize = (b: number) => (b > 1e9 ? `${(b / 1e9).toFixed(2)} GB` : `${(b / 1e6).toFixed(1)} MB`);
