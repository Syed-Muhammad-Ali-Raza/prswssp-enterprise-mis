import { z } from "zod";

const DEFAULT_DATABASE_URL = "postgresql://prswssp:prswssp@localhost:5432/prswssp?schema=public";
const LOCAL_ORIGINS = [
  "http://localhost:3000",
  "http://localhost:3001",
  "http://localhost:3002",
  "http://localhost:3003",
  "http://localhost:3004",
  "http://localhost:3005",
  "http://localhost:3006",
];

const booleanString = (defaultValue: "true" | "false") =>
  z
    .enum(["true", "false"])
    .default(defaultValue)
    .transform((value) => value === "true");

const baseSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  API_PUBLIC_URL: z.string().url().default("http://localhost:4000"),
  ADMIN_PORTAL_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z
    .string()
    .optional()
    .transform((value) => {
      const trimmed = value?.trim();
      return trimmed ? trimmed : undefined;
    }),
  CORS_ALLOWED_ORIGINS: z.string().default(LOCAL_ORIGINS.join(",")),
  AUTH_COOKIE_DOMAIN: z.string().optional(),
  AUTH_JWT_SECRET: z.string().optional(),
  AUTH_JWT_ISSUER: z.string().default("prswssp-api"),
  AUTH_JWT_AUDIENCE: z.string().default("prswssp-web"),
  AUTH_ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
  AUTH_REFRESH_IDLE_TTL_SECONDS: z.coerce
    .number()
    .int()
    .min(60)
    .max(60 * 60 * 24 * 30)
    .default(60 * 60 * 24 * 7),
  AUTH_REFRESH_ABSOLUTE_TTL_SECONDS: z.coerce
    .number()
    .int()
    .min(60)
    .max(60 * 60 * 24 * 90)
    .default(60 * 60 * 24 * 30),
  AUTH_ALLOWED_REDIRECT_ORIGINS: z.string().default(LOCAL_ORIGINS.join(",")),
  AUTH_LOGIN_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(20).default(5),
  AUTH_LOGIN_LOCK_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
  AUTH_LOGIN_WINDOW_SECONDS: z.coerce.number().int().min(30).max(3600).default(900),
  AUTH_PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().min(5).max(1440).default(30),
  AUTH_EXPOSE_RESET_TOKEN: booleanString("true"),
  SMTP_HOST: z.string().default("localhost"),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
  SMTP_SECURE: booleanString("false"),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_FROM: z.string().default("PRSWSSP MIS <no-reply@prswssp.local>"),
  SWAGGER_ENABLED: booleanString("true"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),
});

export type Env = z.infer<typeof baseSchema>;

export interface AppConfig {
  nodeEnv: Env["NODE_ENV"];
  isProduction: boolean;
  port: number;
  apiPublicUrl: string;
  adminPortalUrl: string;
  databaseUrl: string;
  corsAllowedOrigins: string[];
  authCookieDomain: string | null;
  authJwtSecret: string;
  authJwtIssuer: string;
  authJwtAudience: string;
  authAccessTokenTtlSeconds: number;
  authRefreshIdleTtlSeconds: number;
  authRefreshAbsoluteTtlSeconds: number;
  authAllowedRedirectOrigins: string[];
  authLoginMaxAttempts: number;
  authLoginLockMinutes: number;
  authLoginWindowSeconds: number;
  authPasswordResetTtlMinutes: number;
  authExposeResetToken: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string | null;
  smtpPassword: string | null;
  smtpFrom: string;
  swaggerEnabled: boolean;
  logLevel: Env["LOG_LEVEL"];
}

const DEV_JWT_SECRET = "prswssp-local-development-secret-change-me-32chars";

function splitList(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

/**
 * Parses and validates process environment variables.
 * Production requires an explicit DATABASE_URL and a strong JWT secret;
 * other environments fall back to local Docker Compose defaults.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = baseSchema.safeParse(env);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  const value = parsed.data;
  const databaseUrl =
    value.DATABASE_URL ?? (value.NODE_ENV === "production" ? "" : DEFAULT_DATABASE_URL);

  if (!databaseUrl) {
    throw new Error("Invalid environment configuration: DATABASE_URL is required in production.");
  }

  const authJwtSecret = value.AUTH_JWT_SECRET?.trim() || DEV_JWT_SECRET;

  const smtpUser = value.SMTP_USER?.trim() || null;
  const smtpPassword = value.SMTP_PASSWORD?.trim() || null;

  if ((smtpUser && !smtpPassword) || (!smtpUser && smtpPassword)) {
    throw new Error(
      "Invalid environment configuration: SMTP_USER and SMTP_PASSWORD must be set together.",
    );
  }

  if (value.NODE_ENV === "production") {
    if (authJwtSecret === DEV_JWT_SECRET || authJwtSecret.length < 32) {
      throw new Error(
        "Invalid environment configuration: AUTH_JWT_SECRET must be a unique secret of at least 32 characters in production.",
      );
    }
    if (value.AUTH_COOKIE_DOMAIN?.trim() === "") {
      throw new Error(
        "Invalid environment configuration: AUTH_COOKIE_DOMAIN must be set in production.",
      );
    }
  }

  return {
    nodeEnv: value.NODE_ENV,
    isProduction: value.NODE_ENV === "production",
    port: value.PORT,
    apiPublicUrl: value.API_PUBLIC_URL,
    adminPortalUrl: value.ADMIN_PORTAL_URL,
    databaseUrl,
    corsAllowedOrigins: splitList(value.CORS_ALLOWED_ORIGINS),
    authCookieDomain: value.AUTH_COOKIE_DOMAIN?.trim() || null,
    authJwtSecret,
    authJwtIssuer: value.AUTH_JWT_ISSUER,
    authJwtAudience: value.AUTH_JWT_AUDIENCE,
    authAccessTokenTtlSeconds: value.AUTH_ACCESS_TOKEN_TTL_SECONDS,
    authRefreshIdleTtlSeconds: value.AUTH_REFRESH_IDLE_TTL_SECONDS,
    authRefreshAbsoluteTtlSeconds: Math.max(
      value.AUTH_REFRESH_ABSOLUTE_TTL_SECONDS,
      value.AUTH_REFRESH_IDLE_TTL_SECONDS,
    ),
    authAllowedRedirectOrigins: splitList(value.AUTH_ALLOWED_REDIRECT_ORIGINS),
    authLoginMaxAttempts: value.AUTH_LOGIN_MAX_ATTEMPTS,
    authLoginLockMinutes: value.AUTH_LOGIN_LOCK_MINUTES,
    authLoginWindowSeconds: value.AUTH_LOGIN_WINDOW_SECONDS,
    authPasswordResetTtlMinutes: value.AUTH_PASSWORD_RESET_TTL_MINUTES,
    authExposeResetToken: value.NODE_ENV !== "production" && value.AUTH_EXPOSE_RESET_TOKEN,
    smtpHost: value.SMTP_HOST,
    smtpPort: value.SMTP_PORT,
    smtpSecure: value.SMTP_SECURE,
    smtpUser,
    smtpPassword,
    smtpFrom: value.SMTP_FROM,
    swaggerEnabled: value.SWAGGER_ENABLED,
    logLevel: value.LOG_LEVEL,
  };
}
