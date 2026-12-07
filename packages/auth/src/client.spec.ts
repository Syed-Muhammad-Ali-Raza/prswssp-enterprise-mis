import { afterEach, describe, expect, it, vi } from "vitest";

import { requestPasswordReset, resetPassword } from "./client";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("password reset client helpers", () => {
  it("requests a reset link with a CSRF token", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ data: { token: "csrf-token" } }))
      .mockResolvedValueOnce(
        jsonResponse({ data: { message: "If an account exists, a link was sent." } }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const result = await requestPasswordReset("user@example.gov.pk");

    expect(result.message).toBe("If an account exists, a link was sent.");
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "http://localhost:4000/api/v1/auth/forgot-password",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "x-csrf-token": "csrf-token",
          "content-type": "application/json",
        }),
        body: JSON.stringify({ email: "user@example.gov.pk" }),
      }),
    );
  });

  it("submits a reset token and the new password", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ data: { token: "csrf-token" } }))
      .mockResolvedValueOnce(
        jsonResponse({ data: { message: "Your password has been reset." } }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const result = await resetPassword("a".repeat(32), "CorrectHorseBattery!2026");

    expect(result.message).toBe("Your password has been reset.");
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "http://localhost:4000/api/v1/auth/reset-password",
      expect.objectContaining({
        body: JSON.stringify({
          token: "a".repeat(32),
          newPassword: "CorrectHorseBattery!2026",
        }),
      }),
    );
  });
});
