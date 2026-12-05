import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import type { SessionContext } from "@prswssp/shared-types";

import { SESSION_COOKIE_NAME, buildLoginUrl } from "./index";

export interface ServerAuthOptions {
  /** API origin or base path. Defaults to API_INTERNAL_URL then NEXT_PUBLIC_API_URL. */
  apiBaseUrl?: string;
  /** Central login URL. Defaults to the app-local /login route. */
  loginUrl?: string;
  /** Where to return after login. Defaults to the current app root. */
  returnTo?: string;
  /** Injectable fetch for tests. */
  fetchImpl?: typeof fetch;
}

function resolveApiBaseUrl(explicit?: string): string {
  const origin =
    explicit ??
    process.env.API_INTERNAL_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://localhost:4000";

  const normalized = origin.replace(/\/$/, "");
  return normalized.endsWith("/api/v1") ? normalized : `${normalized}/api/v1`;
}

async function readSessionCookie(): Promise<string | null> {
  const store = await cookies();
  if (!store.has(SESSION_COOKIE_NAME)) return null;
  return store.toString();
}

/**
 * Reads the current identity from the API by forwarding the browser cookies.
 * Returns null for anonymous or expired sessions; never throws for an expected
 * 401 so callers can decide whether to redirect.
 */
export async function getSession(
  options: ServerAuthOptions = {},
): Promise<SessionContext | null> {
  const cookieHeader = await readSessionCookie();
  if (!cookieHeader) return null;

  const response = await (options.fetchImpl ?? fetch)(
    `${resolveApiBaseUrl(options.apiBaseUrl)}/auth/me`,
    {
      method: "GET",
      headers: {
        accept: "application/json",
        cookie: cookieHeader,
      },
      cache: "no-store",
    },
  );

  if (response.status === 401) return null;
  if (!response.ok) return null;

  const payload = (await response.json()) as { data?: SessionContext };
  return payload.data ?? null;
}

/**
 * Server-component guard. Redirects anonymous users to the central login page
 * and returns the validated identity otherwise.
 */
export async function requireSession(
  options: ServerAuthOptions = {},
): Promise<SessionContext> {
  const session = await getSession(options);
  if (!session) {
    redirect(
      buildLoginUrl(options.returnTo ?? "/", options.loginUrl ?? "/login"),
    );
  }
  return session;
}
