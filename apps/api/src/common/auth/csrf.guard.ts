import { CanActivate, type ExecutionContext, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Request } from "express";

import { AppException } from "../app-exception";
import { safeEqual } from "../crypto";
import type { AppConfig } from "../../config/env";

export const CSRF_COOKIE = "prswssp_csrf";
export const CSRF_HEADER = "x-csrf-token";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Double-submit CSRF protection plus Origin/Referer allowlist validation for
 * every state-changing request. Applied globally before authentication.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  private readonly allowedOrigins: Set<string>;

  constructor(configService: ConfigService) {
    const config = configService.get<AppConfig>("app");
    if (!config) {
      throw new Error("Application configuration was not loaded.");
    }
    this.allowedOrigins = new Set(config.corsAllowedOrigins);
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();

    if (SAFE_METHODS.has(request.method.toUpperCase())) {
      return true;
    }

    this.assertTrustedOrigin(request);

    const cookieToken = request.cookies?.[CSRF_COOKIE];
    const headerToken = request.header(CSRF_HEADER);

    if (
      typeof cookieToken !== "string" ||
      cookieToken.length === 0 ||
      typeof headerToken !== "string" ||
      headerToken.length === 0 ||
      !safeEqual(cookieToken, headerToken)
    ) {
      throw AppException.forbidden("CSRF_TOKEN_INVALID", "The CSRF token is missing or invalid.");
    }

    return true;
  }

  private assertTrustedOrigin(request: Request): void {
    const origin = request.header("origin");
    const referer = request.header("referer");
    const candidate = origin ?? (referer ? this.toOrigin(referer) : undefined);

    // Non-browser clients may omit both headers. When either is present it must
    // exactly match the configured allowlist.
    if (candidate && !this.allowedOrigins.has(candidate)) {
      throw AppException.forbidden("CSRF_TOKEN_INVALID", "The request origin is not allowed.");
    }
  }

  private toOrigin(value: string): string | undefined {
    try {
      return new URL(value).origin;
    } catch {
      return undefined;
    }
  }
}
