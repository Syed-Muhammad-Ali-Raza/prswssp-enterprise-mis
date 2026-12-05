import { CanActivate, type ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import type { Request } from "express";

import { AppException } from "../app-exception";
import { IS_PUBLIC_KEY } from "./decorators";
import type { AuthContext, JwtPayload } from "./auth-context";
import { AuthService } from "../../modules/auth/auth.service";

export const ACCESS_TOKEN_COOKIE = "prswssp_at";

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request & { auth?: AuthContext }>();
    const token = request.cookies?.[ACCESS_TOKEN_COOKIE];

    if (typeof token !== "string" || token.length === 0) {
      throw AppException.unauthorized();
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(token);
    } catch (error) {
      if (error instanceof Error && error.name === "TokenExpiredError") {
        throw AppException.unauthorized("TOKEN_EXPIRED", "The access token has expired.");
      }
      throw AppException.unauthorized();
    }

    request.auth = await this.authService.buildContext(payload);
    return true;
  }
}
