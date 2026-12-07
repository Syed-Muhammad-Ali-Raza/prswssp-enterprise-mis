import { BadRequestException, Logger, type CallHandler, type ExecutionContext } from "@nestjs/common";
import { lastValueFrom, of, throwError } from "rxjs";

import { RequestLoggingInterceptor } from "./request-logging.interceptor";

function createContext(statusCode: number): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        requestId: "request-1",
        method: "POST",
        route: { path: "/api/v1/auth/login" },
        originalUrl: "/api/v1/auth/login?ignored=true",
      }),
      getResponse: () => ({ statusCode }),
    }),
  } as unknown as ExecutionContext;
}

function createHandler(value: unknown): CallHandler {
  return { handle: () => of(value) };
}

function loggedStatus(logSpy: jest.SpyInstance): number {
  const line = logSpy.mock.calls.at(-1)?.[0];
  return (JSON.parse(String(line)) as { status: number }).status;
}

describe("RequestLoggingInterceptor", () => {
  it("logs the response status for successful requests", async () => {
    const logSpy = jest.spyOn(Logger.prototype, "log").mockImplementation();
    const interceptor = new RequestLoggingInterceptor();

    await lastValueFrom(interceptor.intercept(createContext(201), createHandler({})));

    expect(loggedStatus(logSpy)).toBe(201);
    logSpy.mockRestore();
  });

  it("logs the exception status instead of the default response status", async () => {
    const logSpy = jest.spyOn(Logger.prototype, "log").mockImplementation();
    const interceptor = new RequestLoggingInterceptor();
    const handler: CallHandler = {
      handle: () => throwError(() => new BadRequestException("invalid")),
    };

    await expect(
      lastValueFrom(interceptor.intercept(createContext(200), handler)),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(loggedStatus(logSpy)).toBe(400);
    logSpy.mockRestore();
  });
});
