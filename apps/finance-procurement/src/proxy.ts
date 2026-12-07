import { createAuthMiddleware } from "@prswssp/auth/middleware";

export const proxy = createAuthMiddleware({ appKey: "finance" });

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
