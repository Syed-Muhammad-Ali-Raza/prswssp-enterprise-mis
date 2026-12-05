import type { ExecutionContext } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AppException } from "../app-exception";
import type { AppConfig } from "../../config/env";
import { CSRF_COOKIE, CSRF_HEADER, CsrfGuard } from "./csrf.guard";

const ALLOWED_ORIGIN = "http://localhost:3000";

function createGuard(): CsrfGuard {
  const config = { corsAllowedOrigins: [ALLOWED_ORIGIN] } as unknown as AppConfig;
  return new CsrfGuard(new ConfigService({ app: config }));
}

function contextFor(request: unknown): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
}

function errorCode(fn: () => unknown): unknown {
  try {
    fn();
    return undefined;
  } catch (error) {
    return (error as AppException).getResponse();
  }
}

describe("CsrfGuard", () => {
  const guard = createGuard();

  it("allows safe methods without a token", () => {
    expect(guard.canActivate(contextFor({ method: "GET" }))).toBe(true);
    expect(guard.canActivate(contextFor({ method: "HEAD" }))).toBe(true);
    expect(guard.canActivate(contextFor({ method: "OPTIONS" }))).toBe(true);
  });

  it("rejects a mutation without a CSRF token", () => {
    const request = {
      method: "POST",
      cookies: {},
      header: () => undefined,
    };

    expect(() => guard.canActivate(contextFor(request))).toThrow(AppException);
    expect(errorCode(() => guard.canActivate(contextFor(request)))).toMatchObject({
      code: "CSRF_TOKEN_INVALID",
    });
  });

  it("rejects mismatched cookie and header tokens", () => {
    const request = {
      method: "POST",
      cookies: { [CSRF_COOKIE]: "cookie-token" },
      header: (name: string) => (name === CSRF_HEADER ? "different-token" : undefined),
    };

    expect(errorCode(() => guard.canActivate(contextFor(request)))).toMatchObject({
      code: "CSRF_TOKEN_INVALID",
    });
  });

  it("accepts matching tokens from an allowed origin", () => {
    const request = {
      method: "POST",
      cookies: { [CSRF_COOKIE]: "shared-token" },
      header: (name: string) => {
        if (name === CSRF_HEADER) return "shared-token";
        if (name === "origin") return ALLOWED_ORIGIN;
        return undefined;
      },
    };

    expect(guard.canActivate(contextFor(request))).toBe(true);
  });

  it("rejects an allowed token from a disallowed origin", () => {
    const request = {
      method: "POST",
      cookies: { [CSRF_COOKIE]: "shared-token" },
      header: (name: string) => {
        if (name === CSRF_HEADER) return "shared-token";
        if (name === "origin") return "https://evil.example";
        return undefined;
      },
    };

    expect(errorCode(() => guard.canActivate(contextFor(request)))).toMatchObject({
      code: "CSRF_TOKEN_INVALID",
    });
  });

  it("uses the referer origin when Origin is absent", () => {
    const request = {
      method: "POST",
      cookies: { [CSRF_COOKIE]: "shared-token" },
      header: (name: string) => {
        if (name === CSRF_HEADER) return "shared-token";
        if (name === "referer") return `${ALLOWED_ORIGIN}/login`;
        return undefined;
      },
    };

    expect(guard.canActivate(contextFor(request))).toBe(true);
  });
});
