import { HttpException, HttpStatus } from "@nestjs/common";

import type { ApiFieldError } from "./api-envelope";

/**
 * HTTP exception carrying a stable, machine-readable error code.
 * The global exception filter preserves the code and never leaks internals.
 */
export class AppException extends HttpException {
  constructor(
    status: HttpStatus,
    code: string,
    message: string,
    details?: ApiFieldError[],
  ) {
    super({ code, message, details }, status);
  }

  static badRequest(code: string, message: string, details?: ApiFieldError[]): AppException {
    return new AppException(HttpStatus.BAD_REQUEST, code, message, details);
  }

  static unauthorized(code = "AUTHENTICATION_REQUIRED", message = "Authentication is required.") {
    return new AppException(HttpStatus.UNAUTHORIZED, code, message);
  }

  static forbidden(code = "PERMISSION_DENIED", message = "You do not have permission to do that.") {
    return new AppException(HttpStatus.FORBIDDEN, code, message);
  }

  static notFound(message = "The requested resource was not found."): AppException {
    return new AppException(HttpStatus.NOT_FOUND, "RESOURCE_NOT_FOUND", message);
  }

  static conflict(code = "CONFLICT", message = "The request conflicts with the current state.") {
    return new AppException(HttpStatus.CONFLICT, code, message);
  }

  static unprocessable(code = "BUSINESS_RULE_VIOLATION", message = "A business rule prevented this action.") {
    return new AppException(HttpStatus.UNPROCESSABLE_ENTITY, code, message);
  }

  static tooManyRequests(message = "Too many requests. Please try again later."): AppException {
    return new AppException(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED", message);
  }
}
