import { parseOrigins } from "@prswssp/auth";
import { z } from "zod";

const LOCAL_ORIGINS = [
  "http://localhost:3000",
  "http://localhost:3001",
  "http://localhost:3002",
  "http://localhost:3003",
  "http://localhost:3004",
  "http://localhost:3005",
  "http://localhost:3006",
];

const serverEnvSchema = z.object({
  AUTH_ALLOWED_REDIRECT_ORIGINS: z.string().optional(),
  API_INTERNAL_URL: z.string().url().optional(),
});

const parsed = serverEnvSchema.parse({
  AUTH_ALLOWED_REDIRECT_ORIGINS: process.env.AUTH_ALLOWED_REDIRECT_ORIGINS,
  API_INTERNAL_URL: process.env.API_INTERNAL_URL,
});

export const serverEnv = {
  allowedRedirectOrigins: (() => {
    const configured = parseOrigins(parsed.AUTH_ALLOWED_REDIRECT_ORIGINS);
    return configured.length > 0 ? configured : LOCAL_ORIGINS;
  })(),
  apiInternalUrl: parsed.API_INTERNAL_URL,
};
