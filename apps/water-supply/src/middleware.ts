import { createAuthMiddleware } from "@prswssp/auth/middleware";

export const middleware = createAuthMiddleware({ appKey: "water" });

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
