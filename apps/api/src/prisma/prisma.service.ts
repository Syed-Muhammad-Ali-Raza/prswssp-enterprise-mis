import { Injectable, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaClient } from "@prisma/client";

import type { AppConfig } from "../config/env";

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(private readonly configService: ConfigService) {
    const appConfig = configService.get<AppConfig>("app");
    super({
      datasources: {
        db: {
          url: appConfig?.databaseUrl,
        },
      },
    });
  }

  async onModuleInit(): Promise<void> {
    // Fail fast outside tests; test runs stay hermetic and rely on readiness checks.
    if (process.env.NODE_ENV !== "test") {
      await this.$connect();
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  async isHealthy(): Promise<boolean> {
    try {
      await this.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }
}
