import { NextResponse, type NextRequest } from "next/server";

import type { AppKey } from "@prswssp/shared-types";

import { SESSION_COOKIE_NAME, buildLoginUrl } from "./index";

export interface AuthMiddlewareOptions {
  /**
   * The application being protected. Reserved for future per-application
   * policies; the middleware only performs a cheap cookie-presence check.
   */
  appKey?: AppKey;
  /** Central login URL. Defaults to NEXT_PUBLIC_AUTH_LOGIN_URL then /login. */
  loginUrl?: string;
}

/**
 * Creates a Next.js middleware that keeps anonymous users out of protected
 * application shells.
 *
 * This is deliberately a cookie-presence check, not authorization. The API
 * remains the security boundary; layouts still validate the session with
 * `getSession()` and every API request is authorized server-side.
 */
export function createAuthMiddleware(options: AuthMiddlewareOptions = {}) {
  const loginUrl =
    options.loginUrl ??
    process.env.NEXT_PUBLIC_AUTH_LOGIN_URL ??
    "/login";

  return function authMiddleware(request: NextRequest): NextResponse {
    if (request.cookies.has(SESSION_COOKIE_NAME)) {
      return NextResponse.next();
    }

    const target = new URL(buildLoginUrl(request.nextUrl.href, loginUrl));
    return NextResponse.redirect(target);
  };
}
