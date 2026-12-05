import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import {
  type AppKey,
  type ApplicationSummary,
  type AuthSessionSummary,
  type SessionUser,
} from "@prswssp/shared-types";

import { AppException } from "../../common/app-exception";
import { randomOpaqueToken, sha256, uuidv7 } from "../../common/crypto";
import type { AuthContext, EffectiveAssignment, JwtPayload } from "../../common/auth/auth-context";
import type { AppConfig } from "../../config/env";
import { AuditService } from "../audit/audit.service";
import { AuthorizationService } from "./authorization.service";
import type {
  LoginResult,
  MeResult,
  RefreshResult,
  RequestContext,
} from "./auth.types";
import { CookieService } from "./cookie.service";
import { IdentityRepository, type AuthorizationSnapshot } from "./identity.repository";
import { MailService } from "./mail.service";
import { PasswordService } from "./password.service";
import { RateLimitService } from "./rate-limit.service";

interface CachedAuthorization {
  expiresAt: number;
  userId: string;
  authzVersion: number;
  context: AuthContext;
}

const AUTH_CACHE_TTL_MS = 30_000;

@Injectable()
export class AuthService {
  private readonly config: AppConfig;
  private readonly cache = new Map<string, CachedAuthorization>();

  constructor(
    configService: ConfigService,
    private readonly jwtService: JwtService,
    private readonly repository: IdentityRepository,
    private readonly passwords: PasswordService,
    private readonly cookies: CookieService,
    private readonly authorization: AuthorizationService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
    private readonly rateLimit: RateLimitService,
  ) {
    const config = configService.get<AppConfig>("app");
    if (!config) {
      throw new Error("Application configuration was not loaded.");
    }
    this.config = config;
  }

  // ---------------------------------------------------------------------------
  // Session validation (used by JwtAuthGuard)
  // ---------------------------------------------------------------------------

  async buildContext(payload: JwtPayload): Promise<AuthContext> {
    const now = new Date();
    const cached = this.cache.get(payload.sid);

    if (
      cached &&
      cached.expiresAt > now.getTime() &&
      cached.userId === payload.sub &&
      cached.authzVersion === payload.ver
    ) {
      return cached.context;
    }

    const session = await this.repository.findSessionById(payload.sid);

    if (!session || session.userId !== payload.sub) {
      throw AppException.unauthorized();
    }

    if (session.revokedAt) {
      this.cache.delete(payload.sid);
      throw AppException.unauthorized();
    }

    if (session.expiresAt.getTime() <= now.getTime()) {
      this.cache.delete(payload.sid);
      throw AppException.unauthorized("TOKEN_EXPIRED", "The session has expired.");
    }

    const snapshot = await this.repository.getAuthorizationSnapshot(payload.sub, now);

    if (!snapshot || snapshot.deletedAt) {
      this.cache.delete(payload.sid);
      throw AppException.unauthorized();
    }

    if (snapshot.status !== "ACTIVE") {
      await this.repository.revokeSession(session.id, snapshot.id);
      this.cache.delete(payload.sid);
      throw AppException.unauthorized("ACCOUNT_INACTIVE", "This account is not active.");
    }

    if (payload.ver !== snapshot.authzVersion) {
      this.cache.delete(payload.sid);
      throw AppException.unauthorized(
        "TOKEN_STALE",
        "Your permissions changed. Refresh your session.",
      );
    }

    const applications = await this.repository.listActiveApplications();
    const context = this.toContext(payload.sid, snapshot, applications);

    this.cache.set(payload.sid, {
      expiresAt: now.getTime() + AUTH_CACHE_TTL_MS,
      userId: payload.sub,
      authzVersion: payload.ver,
      context,
    });

    return context;
  }

  // ---------------------------------------------------------------------------
  // Login
  // ---------------------------------------------------------------------------

  async login(
    input: { email: string; password: string },
    request: RequestContext,
  ): Promise<LoginResult> {
    const email = input.email.trim().toLowerCase();
    const throttleKey = `login:${email}:${request.ip ?? "unknown"}`;

    if (
      !this.rateLimit.consume(
        throttleKey,
        this.config.authLoginMaxAttempts,
        this.config.authLoginWindowSeconds,
      )
    ) {
      throw AppException.tooManyRequests();
    }

    const user = await this.repository.findUserByEmail(email);

    if (!user) {
      await this.passwords.verifyAgainstDummy(input.password);
      await this.audit.record({
        action: "AUTH_LOGIN_FAILED",
        entityType: "user",
        entityId: null,
        actorEmail: email,
        metadata: { reason: "INVALID_CREDENTIALS" },
        ...request,
      });
      throw AppException.unauthorized("INVALID_CREDENTIALS", "Invalid email or password.");
    }

    if (user.status === "INVITED" || user.status === "SUSPENDED" || user.status === "DEACTIVATED") {
      throw AppException.forbidden("ACCOUNT_INACTIVE", "This account is not active.");
    }

    const now = new Date();
    if (user.lockedUntil && user.lockedUntil.getTime() > now.getTime()) {
      await this.audit.record({
        action: "AUTH_LOGIN_FAILED",
        entityType: "user",
        entityId: user.id,
        actorUserId: user.id,
        actorEmail: user.email,
        metadata: { reason: "ACCOUNT_LOCKED" },
        ...request,
      });
      throw AppException.forbidden("ACCOUNT_LOCKED", "This account is locked. Contact an administrator.");
    }

    if (user.status === "LOCKED" && !user.lockedUntil) {
      throw AppException.forbidden("ACCOUNT_LOCKED", "This account is locked. Contact an administrator.");
    }

    const valid = await this.passwords.verify(user.passwordHash, input.password);

    if (!valid) {
      const result = await this.repository.recordFailedLogin({
        userId: user.id,
        maxAttempts: this.config.authLoginMaxAttempts,
        lockMinutes: this.config.authLoginLockMinutes,
      });

      await this.audit.record({
        action: result.lockedUntil ? "AUTH_ACCOUNT_LOCKED" : "AUTH_LOGIN_FAILED",
        entityType: "user",
        entityId: user.id,
        actorEmail: user.email,
        metadata: {
          reason: "INVALID_CREDENTIALS",
          attempts: result.attempts,
          lockedUntil: result.lockedUntil?.toISOString() ?? null,
        },
        ...request,
      });

      throw AppException.unauthorized("INVALID_CREDENTIALS", "Invalid email or password.");
    }

    if (this.passwords.needsRehash(user.passwordHash)) {
      const upgraded = await this.passwords.hash(input.password);
      await this.repository.recordLoginSuccess({
        userId: user.id,
        ip: request.ip,
        userAgent: request.userAgent,
        passwordHash: upgraded,
      });
    } else {
      await this.repository.recordLoginSuccess({
        userId: user.id,
        ip: request.ip,
        userAgent: request.userAgent,
      });
    }

    this.rateLimit.reset(throttleKey);

    const session = await this.createSession(user.id, request);
    const csrfToken = this.cookies.createCsrfToken();

    await this.audit.record({
      action: "AUTH_LOGIN_SUCCEEDED",
      entityType: "user",
      entityId: user.id,
      actorUserId: user.id,
      actorEmail: user.email,
      metadata: { sessionId: session.sessionId },
      ...request,
    });

    return {
      user: this.toSessionUser(user),
      csrfToken,
      accessToken: await this.signAccessToken(user.id, session.sessionId, user.authzVersion),
      refreshToken: session.refreshToken,
      mustChangePassword: user.mustChangePassword,
    };
  }

  // ---------------------------------------------------------------------------
  // Refresh rotation
  // ---------------------------------------------------------------------------

  async refresh(refreshToken: string | undefined, request: RequestContext): Promise<RefreshResult> {
    if (!refreshToken) {
      throw AppException.unauthorized();
    }

    const presentedHash = sha256(refreshToken);
    const session = await this.repository.findSessionByRefreshHash(presentedHash);

    if (!session) {
      throw AppException.unauthorized();
    }

    if (session.revokedAt) {
      if (session.replacedBySessionId) {
        await this.repository.revokeFamily(session.familyId);
        this.invalidateUserSessions(session.userId);
        await this.audit.record({
          action: "AUTH_REFRESH_REUSE_DETECTED",
          entityType: "session",
          entityId: session.id,
          actorUserId: session.userId,
          metadata: { familyId: session.familyId },
          ...request,
        });
      }
      throw AppException.unauthorized();
    }

    const now = new Date();
    if (session.expiresAt.getTime() <= now.getTime()) {
      throw AppException.unauthorized("TOKEN_EXPIRED", "The session has expired.");
    }

    const snapshot = await this.repository.getAuthorizationSnapshot(session.userId, now);

    if (!snapshot || snapshot.status !== "ACTIVE") {
      await this.repository.revokeSession(session.id, session.userId);
      throw AppException.unauthorized("ACCOUNT_INACTIVE", "This account is not active.");
    }

    const nextRefreshToken = randomOpaqueToken(32);
    const nextHash = sha256(nextRefreshToken);
    const idleExpiry = new Date(
      Math.min(
        now.getTime() + this.config.authRefreshIdleTtlSeconds * 1000,
        session.absoluteExpiresAt.getTime(),
      ),
    );

    if (idleExpiry.getTime() <= now.getTime()) {
      await this.repository.revokeSession(session.id, session.userId);
      throw AppException.unauthorized("TOKEN_EXPIRED", "The session has expired.");
    }

    let rotated;
    try {
      rotated = await this.repository.rotateSession({
        previousSessionId: session.id,
        presentedHash,
        userId: session.userId,
        familyId: session.familyId,
        refreshTokenHash: nextHash,
        ip: request.ip,
        userAgent: request.userAgent,
        expiresAt: idleExpiry,
        absoluteExpiresAt: session.absoluteExpiresAt,
      });
    } catch {
      await this.repository.revokeFamily(session.familyId);
      this.invalidateUserSessions(session.userId);
      await this.audit.record({
        action: "AUTH_REFRESH_REUSE_DETECTED",
        entityType: "session",
        entityId: session.id,
        actorUserId: session.userId,
        metadata: { familyId: session.familyId },
        ...request,
      });
      throw AppException.unauthorized();
    }

    this.cache.delete(session.id);

    return {
      csrfToken: this.cookies.createCsrfToken(),
      accessToken: await this.signAccessToken(
        snapshot.id,
        rotated.id,
        snapshot.authzVersion,
      ),
      refreshToken: nextRefreshToken,
    };
  }

  // ---------------------------------------------------------------------------
  // Logout and session management
  // ---------------------------------------------------------------------------

  async logout(auth: AuthContext, request: RequestContext): Promise<void> {
    await this.repository.revokeSession(auth.sessionId, auth.user.id);
    this.cache.delete(auth.sessionId);
    await this.audit.record({
      action: "AUTH_LOGOUT",
      entityType: "session",
      entityId: auth.sessionId,
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      ...request,
    });
  }

  async logoutAll(auth: AuthContext, request: RequestContext): Promise<void> {
    const count = await this.repository.revokeAllForUser(auth.user.id);
    this.invalidateUserSessions(auth.user.id);
    await this.audit.record({
      action: "AUTH_LOGOUT_ALL",
      entityType: "user",
      entityId: auth.user.id,
      actorUserId: auth.user.id,
      actorEmail: auth.user.email,
      metadata: { revokedSessions: count },
      ...request,
    });
  }

  async listSessions(auth: AuthContext): Promise<AuthSessionSummary[]> {
    const sessions = await this.repository.listActiveSessions(auth.user.id);

    return sessions.map((session) => ({
      id: session.id,
      ip: session.ip,
      userAgent: session.userAgent,
      createdAt: session.createdAt.toISOString(),
      lastUsedAt: session.lastUsedAt?.toISOString() ?? null,
      expiresAt: session.expiresAt.toISOString(),
      absoluteExpiresAt: session.absoluteExpiresAt.toISOString(),
      current: session.id === auth.sessionId,
    }));
  }

  async revokeSession(
    auth: AuthContext,
    sessionId: string,
    request: RequestContext,
  ): Promise<void> {
    const session = await this.repository.findSessionById(sessionId);

    // Out-of-scope sessions are reported as not found, never as forbidden.
    if (!session || session.userId !== auth.user.id) {
      throw AppException.notFound("The session was not found.");
    }

    const revoked = await this.repository.revokeSession(sessionId, auth.user.id);
    this.cache.delete(sessionId);

    if (revoked) {
      await this.audit.record({
        action: "AUTH_SESSION_REVOKED",
        entityType: "session",
        entityId: sessionId,
        actorUserId: auth.user.id,
        actorEmail: auth.user.email,
        metadata: { current: sessionId === auth.sessionId },
        ...request,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Password lifecycle
  // ---------------------------------------------------------------------------

  async forgotPassword(
    email: string,
    request: RequestContext,
  ): Promise<{ message: string; resetToken?: string }> {
    const normalized = email.trim().toLowerCase();
    const throttleKey = `forgot:${normalized}:${request.ip ?? "unknown"}`;

    if (!this.rateLimit.consume(throttleKey, 3, 60 * 60)) {
      throw AppException.tooManyRequests();
    }

    const message = "If an account exists for that email, a reset link has been sent.";
    const user = await this.repository.findUserByEmail(normalized);

    if (!user || (user.status !== "ACTIVE" && user.status !== "INVITED")) {
      return { message };
    }

    const token = randomOpaqueToken(32);
    const tokenHash = sha256(token);
    const expiresAt = new Date(
      Date.now() + this.config.authPasswordResetTtlMinutes * 60 * 1000,
    );

    await this.repository.createUserToken({
      userId: user.id,
      type: "PASSWORD_RESET",
      tokenHash,
      expiresAt,
    });

    const resetUrl = `${this.config.adminPortalUrl}/reset-password?token=${encodeURIComponent(token)}`;
    await this.mail.sendPasswordReset(user.email, resetUrl);

    await this.audit.record({
      action: "AUTH_PASSWORD_RESET_REQUESTED",
      entityType: "user",
      entityId: user.id,
      actorEmail: user.email,
      metadata: { expiresAt: expiresAt.toISOString() },
      ...request,
    });

    return this.config.authExposeResetToken ? { message, resetToken: token } : { message };
  }

  async resetPassword(
    token: string,
    newPassword: string,
    request: RequestContext,
  ): Promise<{ message: string }> {
    this.passwords.validatePolicy(newPassword);

    const tokenHash = sha256(token);
    const stored = await this.repository.findUserToken(tokenHash, "PASSWORD_RESET");

    if (!stored) {
      throw AppException.badRequest("INVALID_TOKEN", "This reset link is invalid or has expired.");
    }

    const user = await this.repository.findUserById(stored.userId);

    if (!user || (user.status !== "ACTIVE" && user.status !== "INVITED")) {
      throw AppException.badRequest("INVALID_TOKEN", "This reset link is invalid or has expired.");
    }

    const consumed = await this.repository.consumeUserToken(stored.id);

    if (!consumed) {
      throw AppException.badRequest("INVALID_TOKEN", "This reset link is invalid or has expired.");
    }

    const passwordHash = await this.passwords.hash(newPassword);
    await this.repository.updatePassword({
      userId: user.id,
      passwordHash,
      mustChangePassword: false,
      activate: user.status === "INVITED",
    });
    await this.repository.revokeAllForUser(user.id);
    this.invalidateUserSessions(user.id);

    await this.audit.record({
      action: "AUTH_PASSWORD_RESET_COMPLETED",
      entityType: "user",
      entityId: user.id,
      actorUserId: user.id,
      actorEmail: user.email,
      ...request,
    });

    return { message: "Your password has been reset. Sign in with your new password." };
  }

  async changePassword(
    auth: AuthContext,
    currentPassword: string,
    newPassword: string,
    request: RequestContext,
  ): Promise<{ accessToken: string }> {
    const user = await this.repository.findUserById(auth.user.id);

    if (!user) {
      throw AppException.unauthorized();
    }

    const valid = await this.passwords.verify(user.passwordHash, currentPassword);

    if (!valid) {
      throw AppException.badRequest("INVALID_CREDENTIALS", "The current password is incorrect.");
    }

    this.passwords.validatePolicy(newPassword);

    if (currentPassword === newPassword) {
      throw AppException.badRequest("VALIDATION_ERROR", "Choose a different password.");
    }

    const passwordHash = await this.passwords.hash(newPassword);
    await this.repository.updatePassword({
      userId: user.id,
      passwordHash,
      mustChangePassword: false,
    });
    await this.repository.revokeAllForUser(user.id, new Date(), auth.sessionId);
    this.invalidateUserSessions(user.id, auth.sessionId);

    const nextVersion = user.authzVersion + 1;

    await this.audit.record({
      action: "AUTH_PASSWORD_CHANGED",
      entityType: "user",
      entityId: user.id,
      actorUserId: user.id,
      actorEmail: user.email,
      ...request,
    });

    return {
      accessToken: await this.signAccessToken(user.id, auth.sessionId, nextVersion),
    };
  }

  // ---------------------------------------------------------------------------
  // Presentation helpers
  // ---------------------------------------------------------------------------

  toMe(auth: AuthContext): MeResult {
    return {
      user: auth.user,
      applications: auth.applications,
      permissions: [...auth.permissions].sort(),
      assignments: auth.assignments.map((assignment) => ({
        roleKey: assignment.roleKey,
        scopeType: assignment.scopeType,
        scopeId: assignment.scopeId,
        scopeName: assignment.scopeName ?? null,
      })),
    };
  }

  private toContext(
    sessionId: string,
    snapshot: AuthorizationSnapshot,
    applicationRecords: Array<{ key: string; name: string; baseUrl: string | null }>,
  ): AuthContext {
    const permissions = new Set<string>();
    const assignments: EffectiveAssignment[] = [];

    for (const assignment of snapshot.assignments) {
      const assignmentPermissions = assignment.role.permissions.map(
        (entry) => entry.permission.key,
      );

      if (assignmentPermissions.length === 0) {
        continue;
      }

      for (const permission of assignmentPermissions) {
        permissions.add(permission);
      }

      assignments.push({
        assignmentId: assignment.id,
        roleId: assignment.roleId,
        roleKey: assignment.role.key,
        scopeType: assignment.scopeType,
        scopeId: assignment.scopeId,
        scopeName: null,
        permissions: assignmentPermissions,
        startsAt: assignment.startsAt,
        endsAt: assignment.endsAt,
      });
    }

    const accessibleKeys = new Set<AppKey>(
      applicationRecords
        .map((application) => application.key as AppKey)
        .filter((key) => permissions.has(`app.${key}.access`)),
    );

    const applications: ApplicationSummary[] = applicationRecords
      .filter((application) => accessibleKeys.has(application.key as AppKey))
      .map((application) => ({
        key: application.key as AppKey,
        name: application.name,
        baseUrl: application.baseUrl,
      }));

    return {
      sessionId,
      user: this.toSessionUser(snapshot),
      permissions,
      assignments,
      applications,
    };
  }

  private toSessionUser(user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    status: string;
    mustChangePassword: boolean;
  }): SessionUser {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      status: user.status as SessionUser["status"],
      mustChangePassword: user.mustChangePassword,
    };
  }

  private async signAccessToken(
    userId: string,
    sessionId: string,
    authzVersion: number,
  ): Promise<string> {
    const payload: Omit<JwtPayload, "iat" | "exp" | "iss" | "aud"> = {
      sub: userId,
      sid: sessionId,
      ver: authzVersion,
      jti: uuidv7(),
    };
    return this.jwtService.signAsync(payload);
  }

  private async createSession(
    userId: string,
    request: RequestContext,
  ): Promise<{ sessionId: string; refreshToken: string }> {
    const refreshToken = randomOpaqueToken(32);
    const now = new Date();
    const absoluteExpiresAt = new Date(
      now.getTime() + this.config.authRefreshAbsoluteTtlSeconds * 1000,
    );
    const expiresAt = new Date(
      Math.min(
        now.getTime() + this.config.authRefreshIdleTtlSeconds * 1000,
        absoluteExpiresAt.getTime(),
      ),
    );

    const session = await this.repository.createSession({
      userId,
      familyId: uuidv7(),
      refreshTokenHash: sha256(refreshToken),
      ip: request.ip,
      userAgent: request.userAgent,
      expiresAt,
      absoluteExpiresAt,
    });

    return { sessionId: session.id, refreshToken };
  }

  invalidateSession(sessionId: string): void {
    this.cache.delete(sessionId);
  }

  invalidateUserSessions(userId: string, exceptSessionId?: string): void {
    for (const [sessionId, entry] of this.cache.entries()) {
      if (entry.userId === userId && sessionId !== exceptSessionId) {
        this.cache.delete(sessionId);
      }
    }
  }

  /**
   * Used by future administration modules after role/scope/status changes.
   */
  async invalidateAuthorization(userId: string): Promise<void> {
    await this.repository.bumpAuthzVersion(userId);
    this.invalidateUserSessions(userId);
  }
}
