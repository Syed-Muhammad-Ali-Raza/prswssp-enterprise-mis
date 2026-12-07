import { createAuthMiddleware } from "@prswssp/auth/middleware";

export const proxy = createAuthMiddleware({ appKey: "sanitation" });

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
