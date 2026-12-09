import { PrismaClient } from "@prisma/client";
import request from "supertest";

import { seed } from "../../prisma/seed";
import { PasswordService } from "../../src/modules/auth/password.service";
import { getTestPrisma, resetDatabase } from "./db";
import { cookieNames, createIntegrationAgent, getCsrf, postWithCsrf, type TestAgent } from "./http";

const RUN_DB_TESTS = process.env.RUN_DB_TESTS === "true";
const describeDb = RUN_DB_TESTS ? describe : describe.skip;

jest.setTimeout(60_000);

describeDb("Phase 2 auth integration (real PostgreSQL)", () => {
  let prisma: PrismaClient;
  let passwords: PasswordService;

  beforeAll(async () => {
    prisma = getTestPrisma();
    passwords = new PasswordService();
    await prisma.$connect();
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
    await seed(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function createUser(input: {
    email: string;
    password: string;
    roleKey: string;
    mustChangePassword?: boolean;
    status?: "ACTIVE" | "INVITED" | "SUSPENDED" | "DEACTIVATED" | "LOCKED";
  }) {
    const role = await prisma.role.findUniqueOrThrow({ where: { key: input.roleKey } });
    const passwordHash = await passwords.hash(input.password);

    return prisma.user.create({
      data: {
        email: input.email,
        passwordHash,
        firstName: "Test",
        lastName: "User",
        status: input.status ?? "ACTIVE",
        mustChangePassword: input.mustChangePassword ?? false,
        assignments: {
          create: {
            roleId: role.id,
            scopeType: "GLOBAL",
            scopeId: null,
          },
        },
      },
      select: { id: true, email: true },
    });
  }

  async function login(
    agent: TestAgent,
    email: string,
    password: string,
    expected = 200,
  ) {
    return postWithCsrf(agent.http, "/api/v1/auth/login", { email, password }, expected);
  }

  it("rejects a state-changing request without a CSRF token", async () => {
    const agent = await createIntegrationAgent();
    try {
      const response = await agent.http
        .post("/api/v1/auth/login")
        .send({ email: "nobody@example.gov.pk", password: "BadPassword!1234" })
        .expect(403);

      expect(response.body.error.code).toBe("CSRF_TOKEN_INVALID");
    } finally {
      await agent.app.close();
    }
  });

  it("logs in, sets session cookies, and returns the current identity", async () => {
    await createUser({
      email: "admin@example.gov.pk",
      password: "LocalDevAdmin!2026#1",
      roleKey: "SYSTEM_ADMIN",
    });

    const agent = await createIntegrationAgent();
    try {
      const response = await login(agent, "admin@example.gov.pk", "LocalDevAdmin!2026#1");

      expect(response.body.data.mustChangePassword).toBe(false);
      expect(response.body.data.user.email).toBe("admin@example.gov.pk");

      const names = cookieNames(response.headers["set-cookie"]);
      expect(names).toEqual(
        expect.arrayContaining(["prswssp_at", "prswssp_rt", "prswssp_csrf"]),
      );

      const me = await agent.http.get("/api/v1/auth/me").expect(200);
      expect(me.body.data.user.email).toBe("admin@example.gov.pk");
      expect(me.body.data.permissions).toEqual(
        expect.arrayContaining(["admin.user.read", "app.admin.access"]),
      );
      expect(me.body.data.applications.map((a: { key: string }) => a.key)).toEqual(
        expect.arrayContaining(["admin"]),
      );
    } finally {
      await agent.app.close();
    }
  });

  it("denies application access when the role lacks the application permission", async () => {
    await createUser({
      email: "finance@example.gov.pk",
      password: "FinanceOfficer!2026#1",
      roleKey: "FINANCE_OFFICER",
    });

    const agent = await createIntegrationAgent();
    try {
      await login(agent, "finance@example.gov.pk", "FinanceOfficer!2026#1");

      const me = await agent.http.get("/api/v1/auth/me").expect(200);
      expect(me.body.data.permissions).not.toEqual(expect.arrayContaining(["app.admin.access"]));
      expect(me.body.data.applications.map((a: { key: string }) => a.key)).not.toContain("admin");
    } finally {
      await agent.app.close();
    }
  });

  it("rotates refresh tokens and revokes the family on reuse", async () => {
    await createUser({
      email: "rotate@example.gov.pk",
      password: "RotateUser!2026#1",
      roleKey: "SYSTEM_ADMIN",
    });

    const agent = await createIntegrationAgent();
    try {
      const loginResponse = await login(agent, "rotate@example.gov.pk", "RotateUser!2026#1");
      const loginCookies = Array.isArray(loginResponse.headers["set-cookie"])
        ? loginResponse.headers["set-cookie"]
        : [loginResponse.headers["set-cookie"] ?? ""];
      const oldRefresh = loginCookies.find((cookie) => cookie.startsWith("prswssp_rt="));
      expect(oldRefresh).toBeTruthy();
      const oldRefreshValue = oldRefresh!.split(";")[0]!.split("=")[1];

      const csrf = await getCsrf(agent.http);
      const refreshed = await agent.http
        .post("/api/v1/auth/refresh")
        .set("X-CSRF-Token", csrf)
        .expect(200);
      expect(refreshed.body.data.refreshed).toBe(true);

      // Reuse the old refresh token: the family must be revoked.
      const reuseCsrf = await getCsrf(agent.http);
      const reuse = await request(agent.app.getHttpServer())
        .post("/api/v1/auth/refresh")
        .set("X-CSRF-Token", reuseCsrf)
        .set("Cookie", [`prswssp_rt=${oldRefreshValue}`, `prswssp_csrf=${reuseCsrf}`])
        .expect(401);
      expect(reuse.body.error.code).toBe("AUTHENTICATION_REQUIRED");

      // The rotated session is also revoked after reuse detection.
      const afterReuse = await agent.http.get("/api/v1/auth/me").expect(401);
      expect(afterReuse.body.error.code).toBe("AUTHENTICATION_REQUIRED");

      const sessions = await prisma.session.findMany({ where: { user: { email: "rotate@example.gov.pk" } } });
      expect(sessions.length).toBeGreaterThanOrEqual(2);
      expect(sessions.every((session) => session.revokedAt !== null)).toBe(true);

      const audit = await prisma.auditLog.findMany({
        where: { action: "AUTH_REFRESH_REUSE_DETECTED" },
      });
      expect(audit).toHaveLength(1);
    } finally {
      await agent.app.close();
    }
  });

  it("revokes other sessions after a password reset and allows the new password", async () => {
    await createUser({
      email: "reset@example.gov.pk",
      password: "ResetUser!2026#1",
      roleKey: "SYSTEM_ADMIN",
    });

    const first = await createIntegrationAgent();
    const second = await createIntegrationAgent();
    try {
      await login(first, "reset@example.gov.pk", "ResetUser!2026#1");
      await login(second, "reset@example.gov.pk", "ResetUser!2026#1");

      const forgot = await postWithCsrf(
        first.http,
        "/api/v1/auth/forgot-password",
        { email: "reset@example.gov.pk" },
        202,
      );
      const token = forgot.body.data.resetToken as string;
      expect(token).toEqual(expect.any(String));

      const reset = await postWithCsrf(
        first.http,
        "/api/v1/auth/reset-password",
        { token, newPassword: "ResetUser!2026#2" },
        200,
      );
      expect(reset.body.data.message).toContain("password has been reset");

      // Existing session is revoked.
      await second.http.get("/api/v1/auth/me").expect(401);

      // New password works; old password does not.
      const relogin = await createIntegrationAgent();
      try {
        await login(relogin, "reset@example.gov.pk", "ResetUser!2026#2", 200);
        await relogin.http.get("/api/v1/auth/me").expect(200);
      } finally {
        await relogin.app.close();
      }

      const bad = await createIntegrationAgent();
      try {
        const denied = await login(bad, "reset@example.gov.pk", "ResetUser!2026#1", 401);
        expect(denied.body.error.code).toBe("INVALID_CREDENTIALS");
      } finally {
        await bad.app.close();
      }
    } finally {
      await first.app.close();
      await second.app.close();
    }
  });

  it("requires the current password to change a password and returns a new access token", async () => {
    await createUser({
      email: "change@example.gov.pk",
      password: "ChangeUser!2026#1",
      roleKey: "SYSTEM_ADMIN",
      mustChangePassword: true,
    });

    const agent = await createIntegrationAgent();
    try {
      await login(agent, "change@example.gov.pk", "ChangeUser!2026#1");

      const wrong = await postWithCsrf(
        agent.http,
        "/api/v1/auth/change-password",
        { currentPassword: "wrong-password-123", newPassword: "ChangeUser!2026#2" },
        400,
      );
      expect(wrong.body.error.code).toBe("INVALID_CREDENTIALS");

      const changed = await postWithCsrf(
        agent.http,
        "/api/v1/auth/change-password",
        { currentPassword: "ChangeUser!2026#1", newPassword: "ChangeUser!2026#2" },
        200,
      );
      expect(changed.body.data.success).toBe(true);
      expect(cookieNames(changed.headers["set-cookie"])).toEqual(expect.arrayContaining(["prswssp_at"]));

      const me = await agent.http.get("/api/v1/auth/me").expect(200);
      expect(me.body.data.user.mustChangePassword).toBe(false);
    } finally {
      await agent.app.close();
    }
  });
});
