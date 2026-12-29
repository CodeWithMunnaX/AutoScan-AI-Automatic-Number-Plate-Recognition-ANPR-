import type { DetectionResponse, Health, HistoryRecord, Stats } from "@/types";

// Empty string = same origin (requests go through the Next.js /api rewrite).
const BASE = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit & { timeoutMs?: number }): Promise<T> {
  const controller = new AbortController();
  // Free instances sleep after 15 minutes idle and take up to a minute to wake.
  const timer = setTimeout(() => controller.abort(), init?.timeoutMs ?? 90_000);
  try {
    const res = await fetch(`${BASE}${path}`, { ...init, signal: controller.signal, cache: "no-store", credentials: "include" });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const detail = typeof body?.detail === "string" ? body.detail : body?.detail?.[0]?.msg;
      throw new ApiError(detail || `Request failed (${res.status})`, res.status);
    }
    return body as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if ((err as Error).name === "AbortError") throw new ApiError("The API took too long to answer. It may still be waking up, try again.", 0);
    throw new ApiError("Could not reach the API. If it was idle it needs up to a minute to wake up.", 0);
  } finally {
    clearTimeout(timer);
  }
}

export function detect(file: File, opts: { save?: boolean; describe?: boolean } = {}) {
  const form = new FormData();
  form.append("file", file);
  const qs = new URLSearchParams({ save: String(opts.save ?? true), describe: String(opts.describe ?? false) });
  return request<DetectionResponse>(`/api/detect-plate?${qs}`, { method: "POST", body: form });
}

export function getHistory(params: { limit?: number; offset?: number; q?: string; state?: string; verified?: boolean } = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v !== undefined && v !== "" && qs.set(k, String(v)));
  return request<{ total: number; records: HistoryRecord[] }>(`/api/history?${qs}`);
}

export const getStats = () => request<Stats>("/api/stats");
export const getHealth = () => request<Health>("/api/health", { timeoutMs: 75_000 });

export function updatePlate(id: number, plate_number: string) {
  return request<{ success: boolean; record: HistoryRecord }>(`/api/plates/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ plate_number }),
  });
}

export const deletePlate = (id: number) => request<{ success: boolean }>(`/api/plates/${id}`, { method: "DELETE" });

export const API_DOCS_URL = `${BASE}/docs`;
export const API_BASE = BASE;
