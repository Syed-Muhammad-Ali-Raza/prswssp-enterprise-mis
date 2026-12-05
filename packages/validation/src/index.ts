import { z } from "zod";

export const uuidSchema = z.string().uuid();

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.string().max(200).optional(),
  q: z.string().max(200).optional(),
});

export type PaginationQueryInput = z.infer<typeof paginationQuerySchema>;

export const healthResponseSchema = z.object({
  status: z.literal("ok"),
  service: z.string(),
  timestamp: z.string().datetime(),
  uptimeSeconds: z.number().nonnegative(),
});

export const appKeySchema = z.enum([
  "admin",
  "water",
  "sanitation",
  "villages",
  "monitoring",
  "finance",
  "gis",
]);
