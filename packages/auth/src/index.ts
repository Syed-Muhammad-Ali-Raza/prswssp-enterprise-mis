import type { AppKey, SessionContext } from "@prswssp/shared-types";

export const SESSION_COOKIE_NAME = "prswssp_at";
export const REFRESH_COOKIE_NAME = "prswssp_rt";
export const CSRF_COOKIE_NAME = "prswssp_csrf";

export function hasPermission(session: SessionContext | null, permission: string): boolean {
  if (!session) return false;
  return session.permissions.includes(permission);
}

export function hasAnyPermission(
  session: SessionContext | null,
  permissions: string[],
): boolean {
  return permissions.some((permission) => hasPermission(session, permission));
}

export function hasApplicationAccess(
  session: SessionContext | null,
  appKey: AppKey,
): boolean {
  if (!session) return false;
  return session.applications.some((application) => application.key === appKey);
}

export function getAccessibleApplications(session: SessionContext | null) {
  return session?.applications ?? [];
}

/** Alias kept for the documented API name. */
export const getAccessibleApps = getAccessibleApplications;

export function getDisplayName(session: SessionContext | null): string {
  if (!session) return "Guest";
  return `${session.user.firstName} ${session.user.lastName}`.trim();
}

/**
 * Builds a central-login URL with a return target. The return target is only
 * carried as a query parameter; the login page must still validate it against
 * the allowed origins before redirecting.
 */
export function buildLoginUrl(
  returnTo?: string | null,
  loginUrl = "/login",
): string {
  if (!returnTo) return loginUrl;
  const separator = loginUrl.includes("?") ? "&" : "?";
  return `${loginUrl}${separator}returnTo=${encodeURIComponent(returnTo)}`;
}

/**
 * Returns a safe redirect target. Relative paths are allowed; absolute URLs
 * must use http(s) and match one of the allowed origins. Everything else falls
 * back to the supplied default so an attacker cannot turn login into an open
 * redirect.
 */
export function validateReturnTo(
  returnTo: string | null | undefined,
  allowedOrigins: string[],
  fallback = "/",
): string {
  const candidate = returnTo?.trim();
  if (!candidate) return fallback;

  // Reject protocol-relative URLs such as //evil.example.
  if (candidate.startsWith("/") && !candidate.startsWith("//")) {
    return candidate;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return fallback;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return fallback;
  }

  return allowedOrigins.includes(parsed.origin) ? parsed.href : fallback;
}

/**
 * Splits a comma-separated origin list, ignoring blank entries.
 */
export function parseOrigins(value: string | undefined | null): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}
