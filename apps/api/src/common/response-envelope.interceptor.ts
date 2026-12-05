import {
  CallHandler,
  ExecutionContext,
  Injectable,
  type NestInterceptor,
} from "@nestjs/common";
import type { Request } from "express";
import { map, type Observable } from "rxjs";

import { isApiSuccessEnvelope, type ApiSuccessEnvelope } from "./api-envelope";

/**
 * Wraps every successful controller result in the standard API envelope:
 * `{ data, meta: { requestId, timestamp } }`.
 */
@Injectable()
export class ResponseEnvelopeInterceptor<T>
  implements NestInterceptor<T, ApiSuccessEnvelope<T> | T>
{
  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiSuccessEnvelope<T> | T> {
    const request = context.switchToHttp().getRequest<Request>();
    const requestId = request.requestId ?? "unknown";

    return next.handle().pipe(
      map((data) => {
        if (isApiSuccessEnvelope(data)) {
          return data as unknown as T;
        }

        return {
          data,
          meta: {
            requestId,
            timestamp: new Date().toISOString(),
          },
        };
      }),
    );
  }
}
