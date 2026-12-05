import {
  ArgumentsHost,
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ExceptionFilter,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { ZodError } from "zod";

import type { ApiErrorEnvelope, ApiFieldError } from "./api-envelope";

const STATUS_CODES: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: "VALIDATION_ERROR",
  [HttpStatus.UNAUTHORIZED]: "AUTHENTICATION_REQUIRED",
  [HttpStatus.FORBIDDEN]: "PERMISSION_DENIED",
  [HttpStatus.NOT_FOUND]: "RESOURCE_NOT_FOUND",
  [HttpStatus.CONFLICT]: "CONFLICT",
  [HttpStatus.UNPROCESSABLE_ENTITY]: "BUSINESS_RULE_VIOLATION",
  [HttpStatus.TOO_MANY_REQUESTS]: "RATE_LIMITED",
  [HttpStatus.SERVICE_UNAVAILABLE]: "SERVICE_UNAVAILABLE",
};

const SAFE_MESSAGES: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: "The request could not be processed.",
  [HttpStatus.UNAUTHORIZED]: "Authentication is required.",
  [HttpStatus.FORBIDDEN]: "You do not have permission to perform this action.",
  [HttpStatus.NOT_FOUND]: "The requested resource was not found.",
  [HttpStatus.CONFLICT]: "The request conflicts with the current state.",
  [HttpStatus.UNPROCESSABLE_ENTITY]: "A business rule prevented this action.",
  [HttpStatus.TOO_MANY_REQUESTS]: "Too many requests. Please try again later.",
  [HttpStatus.SERVICE_UNAVAILABLE]: "A required dependency is unavailable.",
};

interface ExceptionPayload {
  code?: string;
  message?: string | string[];
  details?: ApiFieldError[];
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const requestId = request.requestId ?? "unknown";

    const { status, body } = this.toError(exception, requestId);

    this.logger.error(
      JSON.stringify({
        event: "request.failed",
        requestId,
        method: request.method,
        path: request.originalUrl,
        status,
        code: body.error.code,
        message: body.error.message,
      }),
    );

    response.status(status).json(body);
  }

  private toError(
    exception: unknown,
    requestId: string,
  ): { status: number; body: ApiErrorEnvelope } {
    if (exception instanceof ZodError) {
      return {
        status: HttpStatus.BAD_REQUEST,
        body: {
          error: {
            code: "VALIDATION_ERROR",
            message: "Request validation failed.",
            details: exception.issues.map((issue) => ({
              path: issue.path.join("."),
              message: issue.message,
            })),
            requestId,
          },
        },
      };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const payload = exception.getResponse();
      const normalized: ExceptionPayload =
        typeof payload === "string" ? { message: payload } : (payload as ExceptionPayload);

      return {
        status,
        body: {
          error: {
            code: normalized.code ?? STATUS_CODES[status] ?? "REQUEST_FAILED",
            message: this.resolveMessage(status, normalized.message),
            details: normalized.details,
            requestId,
          },
        },
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: {
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected error occurred.",
          requestId,
        },
      },
    };
  }

  private resolveMessage(status: number, message: string | string[] | undefined): string {
    if (status >= 500) {
      return SAFE_MESSAGES[status] ?? "An unexpected error occurred.";
    }
    if (Array.isArray(message)) {
      return message.join("; ");
    }
    return message ?? SAFE_MESSAGES[status] ?? "The request could not be processed.";
  }
}
