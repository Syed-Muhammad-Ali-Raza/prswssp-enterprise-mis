import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { createAuthMiddleware } from "./middleware";

describe("createAuthMiddleware", () => {
  it("resolves a relative login path against the request origin", () => {
    const middleware = createAuthMiddleware({ loginUrl: "/login" });
    const request = new NextRequest("http://localhost:3101/schemes?status=active");

    const response = middleware(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3101/login?returnTo=http%3A%2F%2Flocalhost%3A3101%2Fschemes%3Fstatus%3Dactive",
    );
  });

  it("keeps an absolute central login URL", () => {
    const middleware = createAuthMiddleware({
      loginUrl: "http://localhost:3100/login",
    });
    const request = new NextRequest("http://localhost:3101/water");

    const response = middleware(request);

    expect(response.headers.get("location")).toBe(
      "http://localhost:3100/login?returnTo=http%3A%2F%2Flocalhost%3A3101%2Fwater",
    );
  });

  it("continues when the session cookie is present", () => {
    const middleware = createAuthMiddleware({ loginUrl: "/login" });
    const request = new NextRequest("http://localhost:3101/", {
      headers: { cookie: "prswssp_at=opaque-token" },
    });

    const response = middleware(request);

    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});
