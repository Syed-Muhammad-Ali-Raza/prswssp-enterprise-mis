"use client";

import type { LoginResult, SessionContext } from "@prswssp/shared-types";

import { CSRF_COOKIE_NAME } from "./index";

export class AuthRequestError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "AuthRequestError";
  }
}

function apiBaseUrl(): string {
  const configured =
    process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
  const normalized = configured.replace(/\/$/, "");
  return normalized.endsWith("/api/v1") ? normalized : `${normalized}/api/v1`;
}

function readCookie(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  const match = document.cookie.match(
    new RegExp(`(?:^|;\\s*)${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}=([^;]+)`),
  );
  return match?.[1] ? decodeURIComponent(match[1]) : undefined;
}

async function readEnvelope<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => null)) as
    | { data?: T; error?: { code?: string; message?: string } }
    | null;

  if (!response.ok || payload?.error) {
    throw new AuthRequestError(
      payload?.error?.code ?? "REQUEST_FAILED",
      payload?.error?.message ?? "The request failed.",
      response.status,
    );
  }

  return payload?.data as T;
}

async function csrfToken(): Promise<string> {
  const existing = readCookie(CSRF_COOKIE_NAME);
  if (existing) return existing;

  const response = await fetch(`${apiBaseUrl()}/auth/csrf`, {
    credentials: "include",
    headers: { accept: "application/json" },
  });
  const data = await readEnvelope<{ token: string }>(response);
  return data.token;
}

async function post(path: string, body?: unknown): Promise<Response> {
  const token = await csrfToken();
  const headers: Record<string, string> = {
    accept: "application/json",
    "x-csrf-token": token,
  };
  if (body !== undefined) headers["content-type"] = "application/json";

  return fetch(`${apiBaseUrl()}${path}`, {
    method: "POST",
    credentials: "include",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export async function login(email: string, password: string): Promise<LoginResult> {
  return readEnvelope<LoginResult>(await post("/auth/login", { email, password }));
}

export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  await readEnvelope<{ success: boolean }>(
    await post("/auth/change-password", { currentPassword, newPassword }),
  );
}

export async function requestPasswordReset(email: string): Promise<{ message: string }> {
  return readEnvelope<{ message: string }>(
    await post("/auth/forgot-password", { email }),
  );
}

export async function resetPassword(
  token: string,
  newPassword: string,
): Promise<{ message: string }> {
  return readEnvelope<{ message: string }>(
    await post("/auth/reset-password", { token, newPassword }),
  );
}

export async function refreshSession(): Promise<void> {
  await readEnvelope<{ refreshed: boolean }>(await post("/auth/refresh"));
}

export async function logout(): Promise<void> {
  try {
    await readEnvelope<{ success: boolean }>(await post("/auth/logout"));
  } catch (error) {
    if (!(error instanceof AuthRequestError) || error.status !== 401) {
      throw error;
    }
  }
}

export async function fetchMe(): Promise<SessionContext | null> {
  const response = await fetch(`${apiBaseUrl()}/auth/me`, {
    credentials: "include",
    headers: { accept: "application/json" },
    cache: "no-store",
  });

  if (response.status === 401) return null;
  if (!response.ok) {
    throw new AuthRequestError(
      "REQUEST_FAILED",
      "Unable to load the current session.",
      response.status,
    );
  }

  const payload = (await response.json()) as { data?: SessionContext };
  return payload.data ?? null;
}

/**
 * Loads the session, attempting a single refresh when the access token has
 * expired. Returns null when the session cannot be recovered.
 */
export async function fetchSessionWithRefresh(): Promise<SessionContext | null> {
  const current = await fetchMe();
  if (current) return current;

  try {
    await refreshSession();
  } catch {
    return null;
  }

  return fetchMe();
}
