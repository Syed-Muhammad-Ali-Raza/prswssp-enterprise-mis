import { Injectable, type PipeTransform } from "@nestjs/common";
import type { ZodType } from "zod";

import { AppException } from "./app-exception";

/**
 * Validates and transforms a controller argument with a Zod schema.
 * Unknown fields are rejected because the schemas use `.strict()`.
 */
@Injectable()
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);

    if (!result.success) {
      throw AppException.badRequest(
        "VALIDATION_ERROR",
        "Request validation failed.",
        result.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      );
    }

    return result.data;
  }
}
