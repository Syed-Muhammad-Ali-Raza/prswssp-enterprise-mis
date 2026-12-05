import { createAuthMiddleware } from "@prswssp/auth/middleware";

export const middleware = createAuthMiddleware({ appKey: "admin" });

export const config = {
  matcher: ["/((?!login|api|_next/static|_next/image|favicon.ico).*)"],
};
