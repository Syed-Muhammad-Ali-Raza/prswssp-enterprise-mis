import type { ExecutionContext } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";

import { AppException } from "../app-exception";
import type { AuthContext } from "./auth-context";
import { IS_PUBLIC_KEY, REQUIRED_PERMISSIONS_KEY } from "./decorators";
import { PermissionsGuard } from "./permissions.guard";

const REQUIRED = ["app.water.access", "water.scheme.read"];

function createReflector(options: {
  isPublic?: boolean;
  required?: string[] | undefined;
}): Reflector {
  return {
    getAllAndOverride: (key: string) => {
      if (key === IS_PUBLIC_KEY) return options.isPublic ?? false;
      if (key === REQUIRED_PERMISSIONS_KEY) return options.required;
      return undefined;
    },
  } as unknown as Reflector;
}

function contextFor(auth?: AuthContext): ExecutionContext {
  return {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({
      getRequest: () => ({ auth }),
    }),
  } as unknown as ExecutionContext;
}

function authWith(permissions: string[]): AuthContext {
  return {
    sessionId: "session-1",
    user: {
      id: "user-1",
      email: "user@example.pk",
      firstName: "Test",
      lastName: "User",
      status: "ACTIVE",
      mustChangePassword: false,
    },
    permissions: new Set(permissions),
    assignments: [],
    applications: [],
  };
}

function errorCode(fn: () => unknown): unknown {
  try {
    fn();
    return undefined;
  } catch (error) {
    return (error as AppException).getResponse();
  }
}

describe("PermissionsGuard", () => {
  it("allows public routes", () => {
    const guard = new PermissionsGuard(createReflector({ isPublic: true }));
    expect(guard.canActivate(contextFor())).toBe(true);
  });

  it("rejects unauthenticated requests", () => {
    const guard = new PermissionsGuard(createReflector({ required: REQUIRED }));
    expect(errorCode(() => guard.canActivate(contextFor()))).toMatchObject({
      code: "AUTHENTICATION_REQUIRED",
    });
  });

  it("allows routes without a permission declaration", () => {
    const guard = new PermissionsGuard(createReflector({ required: undefined }));
    expect(guard.canActivate(contextFor(authWith([])))).toBe(true);
  });

  it("allows a request with every required permission", () => {
    const guard = new PermissionsGuard(createReflector({ required: REQUIRED }));
    expect(guard.canActivate(contextFor(authWith(REQUIRED)))).toBe(true);
  });

  it("rejects a missing domain permission", () => {
    const guard = new PermissionsGuard(createReflector({ required: REQUIRED }));
    expect(errorCode(() => guard.canActivate(contextFor(authWith(["app.water.access"]))))).toMatchObject(
      { code: "PERMISSION_DENIED" },
    );
  });

  it("reports application access denials distinctly", () => {
    const guard = new PermissionsGuard(createReflector({ required: REQUIRED }));
    expect(errorCode(() => guard.canActivate(contextFor(authWith(["water.scheme.read"]))))).toMatchObject(
      { code: "APPLICATION_ACCESS_DENIED" },
    );
  });
});
