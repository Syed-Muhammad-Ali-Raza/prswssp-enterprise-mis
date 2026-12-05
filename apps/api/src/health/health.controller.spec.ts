import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../app.module";
import { PrismaService } from "../prisma/prisma.service";
import { configureApp } from "../setup-app";

function createPrismaStub(databaseUp: boolean) {
  return {
    isHealthy: async () => databaseUp,
    $connect: async () => undefined,
    $disconnect: async () => undefined,
  };
}

async function createApp(databaseUp: boolean): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(createPrismaStub(databaseUp))
    .compile();

  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return app;
}

describe("Health endpoints", () => {
  describe("with a healthy database", () => {
    let app: INestApplication;

    beforeAll(async () => {
      app = await createApp(true);
    });

    afterAll(async () => {
      await app.close();
    });

    it("returns the standard envelope for liveness", async () => {
      const response = await request(app.getHttpServer()).get("/health/live").expect(200);

      expect(response.body.data).toMatchObject({ status: "ok", service: "prswssp-api" });
      expect(response.body.meta.requestId).toBeTruthy();
      expect(response.headers["x-request-id"]).toBe(response.body.meta.requestId);
    });

    it("echoes an inbound request id", async () => {
      const response = await request(app.getHttpServer())
        .get("/health/live")
        .set("X-Request-Id", "test-request-id")
        .expect(200);

      expect(response.body.meta.requestId).toBe("test-request-id");
      expect(response.headers["x-request-id"]).toBe("test-request-id");
    });

    it("returns readiness with database up", async () => {
      const response = await request(app.getHttpServer()).get("/health/ready").expect(200);

      expect(response.body.data.checks.database).toBe("up");
    });

    it("keeps the API global prefix out of health routes", async () => {
      await request(app.getHttpServer()).get("/api/v1/health/live").expect(404);
    });
  });

  describe("with an unavailable database", () => {
    let app: INestApplication;

    beforeAll(async () => {
      app = await createApp(false);
    });

    afterAll(async () => {
      await app.close();
    });

    it("returns 503 with the error envelope for readiness", async () => {
      const response = await request(app.getHttpServer()).get("/health/ready").expect(503);

      expect(response.body.data.status).toBe("error");
      expect(response.body.data.checks.database).toBe("down");
      expect(response.body.meta.requestId).toBeTruthy();
    });
  });
});
