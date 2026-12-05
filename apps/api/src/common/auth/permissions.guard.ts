import { CanActivate, type ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";

import { AppException } from "../app-exception";
import { IS_PUBLIC_KEY, REQUIRED_PERMISSIONS_KEY } from "./decorators";
import type { AuthContext } from "./auth-context";

/**
 * Enforces the permissions declared on a route. Authentication is handled by
 * JwtAuthGuard, which runs first.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request & { auth?: AuthContext }>();
    const auth = request.auth;

    if (!auth) {
      throw AppException.unauthorized();
    }

    const required = this.reflector.getAllAndOverride<string[]>(REQUIRED_PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!required || required.length === 0) {
      return true;
    }

    const missing = required.filter((permission) => !auth.permissions.has(permission));

    if (missing.length > 0) {
      const applicationDenied = missing.some((permission) => permission.startsWith("app."));
      throw AppException.forbidden(
        applicationDenied ? "APPLICATION_ACCESS_DENIED" : "PERMISSION_DENIED",
        applicationDenied
          ? "You do not have access to this application."
          : "You do not have permission to do that.",
      );
    }

    return true;
  }
}
