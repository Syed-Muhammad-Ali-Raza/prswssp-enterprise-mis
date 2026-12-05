import { Injectable } from "@nestjs/common";
import type { UserTokenType } from "@prisma/client";

import { PrismaService } from "../../prisma/prisma.service";

export interface AuthorizationSnapshot {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  status: string;
  mustChangePassword: boolean;
  authzVersion: number;
  deletedAt: Date | null;
  assignments: Array<{
    id: string;
    roleId: string;
    scopeType: "GLOBAL" | "ADMINISTRATIVE_UNIT" | "SCHEME";
    scopeId: string | null;
    startsAt: Date;
    endsAt: Date | null;
    role: {
      key: string;
      permissions: Array<{ permission: { key: string } }>;
    };
  }>;
}

@Injectable()
export class IdentityRepository {
  constructor(private readonly prisma: PrismaService) {}

  findUserByEmail(email: string) {
    return this.prisma.user.findFirst({
      where: { email, deletedAt: null },
    });
  }

  findUserById(id: string) {
    return this.prisma.user.findFirst({
      where: { id, deletedAt: null },
    });
  }

  async getAuthorizationSnapshot(userId: string, now = new Date()): Promise<AuthorizationSnapshot | null> {
    return this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        status: true,
        mustChangePassword: true,
        authzVersion: true,
        deletedAt: true,
        assignments: {
          where: {
            startsAt: { lte: now },
            OR: [{ endsAt: null }, { endsAt: { gt: now } }],
          },
          select: {
            id: true,
            roleId: true,
            scopeType: true,
            scopeId: true,
            startsAt: true,
            endsAt: true,
            role: {
              select: {
                key: true,
                permissions: {
                  select: { permission: { select: { key: true } } },
                },
              },
            },
          },
        },
      },
    });
  }

  listActiveApplications() {
    return this.prisma.application.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { key: true, name: true, baseUrl: true },
    });
  }

  findSessionById(id: string) {
    return this.prisma.session.findUnique({ where: { id } });
  }

  findSessionByRefreshHash(refreshTokenHash: string) {
    return this.prisma.session.findUnique({ where: { refreshTokenHash } });
  }

  async createSession(data: {
    userId: string;
    familyId: string;
    refreshTokenHash: string;
    ip: string | null;
    userAgent: string | null;
    expiresAt: Date;
    absoluteExpiresAt: Date;
  }) {
    return this.prisma.session.create({
      data: {
        userId: data.userId,
        familyId: data.familyId,
        refreshTokenHash: data.refreshTokenHash,
        ip: data.ip,
        userAgent: data.userAgent,
        expiresAt: data.expiresAt,
        absoluteExpiresAt: data.absoluteExpiresAt,
        lastUsedAt: new Date(),
      },
    });
  }

  /**
   * Atomically claims a refresh token for rotation. Returns false when the
   * token was already rotated or revoked, which is treated as reuse.
   */
  async claimSessionForRotation(input: {
    sessionId: string;
    presentedHash: string;
    replacedBySessionId: string;
    now: Date;
  }): Promise<boolean> {
    const result = await this.prisma.session.updateMany({
      where: {
        id: input.sessionId,
        refreshTokenHash: input.presentedHash,
        revokedAt: null,
        expiresAt: { gt: input.now },
      },
      data: {
        revokedAt: input.now,
        replacedBySessionId: input.replacedBySessionId,
        lastUsedAt: input.now,
      },
    });

    return result.count === 1;
  }

  async rotateSession(input: {
    previousSessionId: string;
    presentedHash: string;
    userId: string;
    familyId: string;
    refreshTokenHash: string;
    ip: string | null;
    userAgent: string | null;
    expiresAt: Date;
    absoluteExpiresAt: Date;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.session.create({
        data: {
          userId: input.userId,
          familyId: input.familyId,
          refreshTokenHash: input.refreshTokenHash,
          ip: input.ip,
          userAgent: input.userAgent,
          expiresAt: input.expiresAt,
          absoluteExpiresAt: input.absoluteExpiresAt,
          lastUsedAt: new Date(),
        },
      });

      const claimed = await tx.session.updateMany({
        where: {
          id: input.previousSessionId,
          refreshTokenHash: input.presentedHash,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: {
          revokedAt: new Date(),
          replacedBySessionId: created.id,
        },
      });

      if (claimed.count !== 1) {
        // Roll back the new session: another request won the rotation race.
        throw new Error("SESSION_ROTATION_CONFLICT");
      }

      return created;
    });
  }

  async touchSession(sessionId: string, expiresAt: Date): Promise<void> {
    await this.prisma.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { lastUsedAt: new Date(), expiresAt },
    });
  }

  async revokeSession(sessionId: string, userId: string, now = new Date()): Promise<boolean> {
    const result = await this.prisma.session.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: now },
    });
    return result.count === 1;
  }

  async revokeFamily(familyId: string, now = new Date()): Promise<void> {
    await this.prisma.session.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: now },
    });
  }

  async revokeAllForUser(userId: string, now = new Date(), exceptSessionId?: string): Promise<number> {
    const result = await this.prisma.session.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}),
      },
      data: { revokedAt: now },
    });
    return result.count;
  }

  listActiveSessions(userId: string, now = new Date()) {
    return this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        ip: true,
        userAgent: true,
        createdAt: true,
        lastUsedAt: true,
        expiresAt: true,
        absoluteExpiresAt: true,
      },
    });
  }

  async recordFailedLogin(input: {
    userId: string;
    maxAttempts: number;
    lockMinutes: number;
    now?: Date;
  }): Promise<{ lockedUntil: Date | null; attempts: number }> {
    const now = input.now ?? new Date();
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: input.userId },
      select: { failedLoginAttempts: true },
    });
    const attempts = user.failedLoginAttempts + 1;
    const lockedUntil =
      attempts >= input.maxAttempts
        ? new Date(now.getTime() + input.lockMinutes * 60 * 1000)
        : null;

    await this.prisma.user.update({
      where: { id: input.userId },
      data: {
        failedLoginAttempts: attempts,
        ...(lockedUntil ? { lockedUntil, status: "LOCKED" as const } : {}),
      },
    });

    return { lockedUntil, attempts };
  }

  async recordLoginSuccess(input: {
    userId: string;
    ip?: string | null;
    userAgent?: string | null;
    passwordHash?: string;
  }): Promise<void> {
    await this.prisma.user.update({
      where: { id: input.userId },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        status: "ACTIVE",
        lastLoginAt: new Date(),
        ...(input.passwordHash ? { passwordHash: input.passwordHash } : {}),
      },
    });
  }

  async updatePassword(input: {
    userId: string;
    passwordHash: string;
    mustChangePassword: boolean;
    activate?: boolean;
  }): Promise<void> {
    await this.prisma.user.update({
      where: { id: input.userId },
      data: {
        passwordHash: input.passwordHash,
        mustChangePassword: input.mustChangePassword,
        failedLoginAttempts: 0,
        lockedUntil: null,
        ...(input.activate
          ? { status: "ACTIVE" as const }
          : {}),
        authzVersion: { increment: 1 },
      },
    });
  }

  async createUserToken(input: {
    userId: string;
    type: UserTokenType;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.userToken.updateMany({
        where: { userId: input.userId, type: input.type, usedAt: null },
        data: { usedAt: new Date() },
      }),
      this.prisma.userToken.create({
        data: {
          userId: input.userId,
          type: input.type,
          tokenHash: input.tokenHash,
          expiresAt: input.expiresAt,
        },
      }),
    ]);
  }

  findUserToken(tokenHash: string, type: UserTokenType) {
    return this.prisma.userToken.findFirst({
      where: {
        tokenHash,
        type,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
    });
  }

  async consumeUserToken(tokenId: string): Promise<boolean> {
    const result = await this.prisma.userToken.updateMany({
      where: { id: tokenId, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    return result.count === 1;
  }

  async bumpAuthzVersion(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { authzVersion: { increment: 1 } },
    });
  }

}
