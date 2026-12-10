import "server-only";
import { cookies } from "next/headers";
import { serverEnv } from "@/lib/server-env";

type Opts = { method?: string; body?: unknown; query?: Record<string, string | number | boolean | undefined> };

export async function adminApi<T>(path: string, opts: Opts = {}): Promise<T> {
  const cookieStore = await cookies();
  const cookie = cookieStore.getAll().map((c) => `${c.name}=${c.value}`).join("; ");
  const url = new URL(path, serverEnv.apiInternalUrl);
  for (const [k, v] of Object.entries(opts.query ?? {})) if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
  const res = await fetch(url, {
    method: opts.method ?? "GET",
    headers: { "content-type": "application/json", cookie, "x-requested-with": "XMLHttpRequest" },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    cache: "no-store",
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const msg = data?.error?.message ?? `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export async function getCsrf(): Promise<string> {
  const d = await adminApi<{ data?: { token?: string }; token?: string }>("/api/v1/auth/csrf");
  return (d as any).data?.token ?? (d as any).token ?? "";
}
