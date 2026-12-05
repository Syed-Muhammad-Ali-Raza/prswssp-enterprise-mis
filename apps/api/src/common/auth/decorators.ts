import { createParamDecorator, SetMetadata, type ExecutionContext } from "@nestjs/common";

import type { AuthContext } from "./auth-context";

export const IS_PUBLIC_KEY = "auth:public";
export const REQUIRED_PERMISSIONS_KEY = "auth:permissions";

/** Marks a route as accessible without an authenticated session. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/**
 * Declares every permission required by a route. Application access is a
 * permission too (`app.<key>.access`), so it is listed explicitly.
 */
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);

/** Injects the validated authentication context into a controller method. */
export const CurrentAuth = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthContext => {
    const request = context.switchToHttp().getRequest<{ auth?: AuthContext }>();
    if (!request.auth) {
      throw new Error("CurrentAuth used on a route without an authenticated session.");
    }
    return request.auth;
  },
);
