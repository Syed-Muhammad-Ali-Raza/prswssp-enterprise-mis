import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  type NestInterceptor,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { tap, type Observable } from "rxjs";

/**
 * Emits one structured JSON access log line per request.
 * Never logs headers, cookies, bodies, or query strings that may hold PII.
 */
@Injectable()
export class RequestLoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger("HttpRequest");

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const startedAt = Date.now();

    const write = () => {
      this.logger.log(
        JSON.stringify({
          event: "request.completed",
          requestId: request.requestId ?? "unknown",
          method: request.method,
          path: request.route?.path ?? request.originalUrl.split("?")[0],
          status: response.statusCode,
          durationMs: Date.now() - startedAt,
        }),
      );
    };

    return next.handle().pipe(tap({ next: write, error: write }));
  }
}
