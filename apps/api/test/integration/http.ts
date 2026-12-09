import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../../src/app.module";
import { MailService } from "../../src/modules/auth/mail.service";
import { configureApp } from "../../src/setup-app";

export interface TestAgent {
  app: INestApplication;
  http: ReturnType<typeof request.agent>;
  mail: { sendPasswordReset: jest.Mock };
}

export async function createIntegrationAgent(): Promise<TestAgent> {
  const mail = { sendPasswordReset: jest.fn().mockResolvedValue(undefined) };

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(MailService)
    .useValue(mail)
    .compile();

  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();

  return { app, http: request.agent(app.getHttpServer()), mail };
}

export async function getCsrf(http: ReturnType<typeof request.agent>): Promise<string> {
  const response = await http.get("/api/v1/auth/csrf").expect(200);
  expect(response.body.data.token).toEqual(expect.any(String));
  return response.body.data.token as string;
}

export async function postWithCsrf(
  http: ReturnType<typeof request.agent>,
  path: string,
  body: Record<string, unknown>,
  expected = 200,
) {
  const csrfToken = await getCsrf(http);
  return http
    .post(path)
    .set("X-CSRF-Token", csrfToken)
    .send(body)
    .expect(expected);
}

export function cookieNames(setCookie: string | string[] | undefined): string[] {
  const values = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return values.map((value) => value.split(";")[0]?.split("=")[0] ?? "");
}
