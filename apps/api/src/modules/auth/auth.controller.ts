import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import {
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import type { Request, Response } from "express";

import type { AuthContext } from "../../common/auth/auth-context";
import { CurrentAuth, Public } from "../../common/auth/decorators";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import type { RequestContext } from "./auth.types";
import { AuthService } from "./auth.service";
import { CSRF_COOKIE, REFRESH_COOKIE, CookieService } from "./cookie.service";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  sessionParamsSchema,
  type ChangePasswordDto,
  type ForgotPasswordDto,
  type LoginDto,
  type ResetPasswordDto,
  type SessionParamsDto,
} from "./dto/auth.dto";

function requestContext(request: Request): RequestContext {
  return {
    ip: request.ip ?? null,
    userAgent: request.get("user-agent")?.slice(0, 512) ?? null,
    requestId: request.requestId,
  };
}

@ApiTags("Authentication")
@Controller("auth")
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly cookies: CookieService,
  ) {}

  @Public()
  @Get("csrf")
  @ApiOperation({ summary: "Issue or reuse the double-submit CSRF token." })
  @ApiOkResponse({ description: "CSRF token returned in the body and readable cookie." })
  csrf(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): { token: string } {
    const existing = request.cookies?.[CSRF_COOKIE];
    const token = typeof existing === "string" && existing.length > 0
      ? existing
      : this.cookies.createCsrfToken();

    this.cookies.issueCsrfCookie(response, token);
    return { token };
  }

  @Public()
  @Post("login")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Authenticate and create a cookie-based session." })
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.login(body, requestContext(request));

    this.cookies.setSessionCookies(response, {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      csrfToken: result.csrfToken,
    });

    return {
      user: result.user,
      csrfToken: result.csrfToken,
      mustChangePassword: result.mustChangePassword,
    };
  }

  @Public()
  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Rotate the refresh token and issue a new access token." })
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const refreshToken = request.cookies?.[REFRESH_COOKIE];

    try {
      const result = await this.authService.refresh(
        typeof refreshToken === "string" ? refreshToken : undefined,
        requestContext(request),
      );

      this.cookies.setAccessCookie(response, result.accessToken);
      this.cookies.setRefreshCookie(response, result.refreshToken);
      this.cookies.issueCsrfCookie(response, result.csrfToken);

      return { refreshed: true, csrfToken: result.csrfToken };
    } catch (error) {
      this.cookies.clearSessionCookies(response);
      throw error;
    }
  }

  @Post("logout")
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth("prswssp_at")
  @ApiOperation({ summary: "Revoke the current session and clear cookies." })
  async logout(
    @CurrentAuth() auth: AuthContext,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.authService.logout(auth, requestContext(request));
    this.cookies.clearSessionCookies(response);
    return { success: true };
  }

  @Post("logout-all")
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth("prswssp_at")
  @ApiOperation({ summary: "Revoke every active session for the current user." })
  async logoutAll(
    @CurrentAuth() auth: AuthContext,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.authService.logoutAll(auth, requestContext(request));
    this.cookies.clearSessionCookies(response);
    return { success: true };
  }

  @Get("me")
  @ApiCookieAuth("prswssp_at")
  @ApiOperation({ summary: "Current identity, effective permissions, and applications." })
  me(@CurrentAuth() auth: AuthContext) {
    return this.authService.toMe(auth);
  }

  @Get("sessions")
  @ApiCookieAuth("prswssp_at")
  @ApiOperation({ summary: "List the current user's active sessions." })
  async sessions(@CurrentAuth() auth: AuthContext) {
    return { sessions: await this.authService.listSessions(auth) };
  }

  @Delete("sessions/:sessionId")
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth("prswssp_at")
  @ApiOperation({ summary: "Revoke one of the current user's sessions." })
  async revokeSession(
    @CurrentAuth() auth: AuthContext,
    @Param(new ZodValidationPipe(sessionParamsSchema)) params: SessionParamsDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.authService.revokeSession(auth, params.sessionId, requestContext(request));

    if (params.sessionId === auth.sessionId) {
      this.cookies.clearSessionCookies(response);
    }

    return { success: true };
  }

  @Public()
  @Post("forgot-password")
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: "Request a password reset email. Always returns a generic result." })
  forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordSchema)) body: ForgotPasswordDto,
    @Req() request: Request,
  ) {
    return this.authService.forgotPassword(body.email, requestContext(request));
  }

  @Public()
  @Post("reset-password")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Complete a password reset with a single-use token." })
  async resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema)) body: ResetPasswordDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.resetPassword(
      body.token,
      body.newPassword,
      requestContext(request),
    );
    this.cookies.clearSessionCookies(response);
    return result;
  }

  @Post("change-password")
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth("prswssp_at")
  @ApiOperation({ summary: "Change the current user's password and rotate their session." })
  async changePassword(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(changePasswordSchema)) body: ChangePasswordDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.changePassword(
      auth,
      body.currentPassword,
      body.newPassword,
      requestContext(request),
    );
    this.cookies.setAccessCookie(response, result.accessToken);
    return { success: true };
  }
}
