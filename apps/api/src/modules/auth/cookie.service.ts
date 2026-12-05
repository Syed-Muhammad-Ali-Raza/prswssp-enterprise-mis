import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { CookieOptions, Response } from "express";

import { randomOpaqueToken } from "../../common/crypto";
import type { AppConfig } from "../../config/env";

export const ACCESS_COOKIE = "prswssp_at";
export const REFRESH_COOKIE = "prswssp_rt";
export const CSRF_COOKIE = "prswssp_csrf";

export interface SessionCookiePayload {
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
}

@Injectable()
export class CookieService {
  private readonly config: AppConfig;

  constructor(configService: ConfigService) {
    const config = configService.get<AppConfig>("app");
    if (!config) {
      throw new Error("Application configuration was not loaded.");
    }
    this.config = config;
  }

  createCsrfToken(): string {
    return randomOpaqueToken(32);
  }

  issueCsrfCookie(response: Response, token: string): void {
    response.cookie(CSRF_COOKIE, token, this.csrfCookieOptions());
  }

  setSessionCookies(response: Response, payload: SessionCookiePayload): void {
    response.cookie(ACCESS_COOKIE, payload.accessToken, {
      ...this.baseOptions(),
      httpOnly: true,
      maxAge: this.config.authAccessTokenTtlSeconds * 1000,
    });

    response.cookie(REFRESH_COOKIE, payload.refreshToken, {
      ...this.baseOptions(),
      httpOnly: true,
      path: "/api/v1/auth",
      maxAge: this.config.authRefreshAbsoluteTtlSeconds * 1000,
    });

    this.issueCsrfCookie(response, payload.csrfToken);
  }

  setAccessCookie(response: Response, accessToken: string): void {
    response.cookie(ACCESS_COOKIE, accessToken, {
      ...this.baseOptions(),
      httpOnly: true,
      maxAge: this.config.authAccessTokenTtlSeconds * 1000,
    });
  }

  setRefreshCookie(response: Response, refreshToken: string): void {
    response.cookie(REFRESH_COOKIE, refreshToken, {
      ...this.baseOptions(),
      httpOnly: true,
      path: "/api/v1/auth",
      maxAge: this.config.authRefreshAbsoluteTtlSeconds * 1000,
    });
  }

  clearSessionCookies(response: Response): void {
    response.clearCookie(ACCESS_COOKIE, { ...this.baseOptions(), httpOnly: true, path: "/" });
    response.clearCookie(REFRESH_COOKIE, {
      ...this.baseOptions(),
      httpOnly: true,
      path: "/api/v1/auth",
    });
    response.clearCookie(CSRF_COOKIE, {
      ...this.baseOptions(),
      httpOnly: false,
      path: "/",
    });
  }

  private baseOptions(): CookieOptions {
    return {
      secure: this.config.isProduction,
      sameSite: "lax",
      domain: this.config.authCookieDomain ?? undefined,
      path: "/",
    };
  }

  private csrfCookieOptions(): CookieOptions {
    return {
      ...this.baseOptions(),
      // Readable by the browser so the SPA can echo it in X-CSRF-Token.
      httpOnly: false,
      maxAge: this.config.authRefreshAbsoluteTtlSeconds * 1000,
    };
  }
}
