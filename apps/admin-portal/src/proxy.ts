import { createAuthMiddleware } from "@prswssp/auth/middleware";

export const proxy = createAuthMiddleware({ appKey: "admin" });

export const config = {
  matcher: [
    "/((?!login|forgot-password|reset-password|api|_next/static|_next/image|favicon.ico).*)",
  ],
};
