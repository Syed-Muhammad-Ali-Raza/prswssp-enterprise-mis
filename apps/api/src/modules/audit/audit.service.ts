import { Injectable, Logger } from "@nestjs/common";
import type { Prisma } from "@prisma/client";

import { PrismaService } from "../../prisma/prisma.service";

export interface AuditEvent {
  action: string;
  entityType: string;
  entityId?: string | null;
  actorUserId?: string | null;
  actorEmail?: string | null;
  applicationKey?: string | null;
  metadata?: Prisma.InputJsonValue;
  ip?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
}

/**
 * Append-only audit writer. Audit failures are logged but never fail the
 * business operation; the request is still expected to be retried or reviewed.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(event: AuditEvent): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          action: event.action,
          entityType: event.entityType,
          entityId: event.entityId ?? null,
          actorUserId: event.actorUserId ?? null,
          actorEmail: event.actorEmail ?? null,
          applicationKey: event.applicationKey ?? null,
          metadata: event.metadata,
          ip: event.ip ?? null,
          userAgent: event.userAgent ?? null,
          requestId: event.requestId ?? null,
        },
      });
    } catch (error) {
      this.logger.error(
        JSON.stringify({
          event: "audit.write.failed",
          action: event.action,
          entityType: event.entityType,
          error: error instanceof Error ? error.name : "unknown",
        }),
      );
    }
  }
}
