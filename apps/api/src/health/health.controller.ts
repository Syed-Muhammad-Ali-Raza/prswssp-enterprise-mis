import { Controller, Get, HttpStatus, Res } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiServiceUnavailableResponse, ApiTags } from "@nestjs/swagger";
import type { Response } from "express";

import { Public } from "../common/auth/decorators";
import { PrismaService } from "../prisma/prisma.service";

export interface LivenessResponse {
  status: "ok";
  service: string;
  timestamp: string;
  uptimeSeconds: number;
}

export interface ReadinessResponse {
  status: "ok" | "error";
  service: string;
  timestamp: string;
  checks: {
    database: "up" | "down";
  };
}

@Public()
@ApiTags("Health")
@Controller("health")
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("live")
  @ApiOperation({ summary: "Liveness probe. Does not check dependencies." })
  @ApiOkResponse({ description: "The process is running." })
  live(): LivenessResponse {
    return {
      status: "ok",
      service: "prswssp-api",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
    };
  }

  @Get("ready")
  @ApiOperation({ summary: "Readiness probe. Checks required dependencies." })
  @ApiOkResponse({ description: "All required dependencies are available." })
  @ApiServiceUnavailableResponse({ description: "A required dependency is unavailable." })
  async ready(@Res({ passthrough: true }) response: Response): Promise<ReadinessResponse> {
    const databaseUp = await this.prisma.isHealthy();

    response.status(databaseUp ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);

    return {
      status: databaseUp ? "ok" : "error",
      service: "prswssp-api",
      timestamp: new Date().toISOString(),
      checks: {
        database: databaseUp ? "up" : "down",
      },
    };
  }
}
