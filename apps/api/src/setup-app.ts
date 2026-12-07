import { RequestMethod, ValidationPipe, type INestApplication } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import cookieParser from "cookie-parser";
import helmet from "helmet";

import { AllExceptionsFilter } from "./common/all-exceptions.filter";
import { RequestLoggingInterceptor } from "./common/request-logging.interceptor";
import { ResponseEnvelopeInterceptor } from "./common/response-envelope.interceptor";
import type { AppConfig } from "./config/env";

/**
 * Builds the OpenAPI document from the live Nest metadata. Kept separate from
 * `configureApp` so the committed artifact and the served Swagger UI cannot
 * drift apart.
 */
export function buildOpenApiDocument(app: INestApplication, config: AppConfig) {
  return SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle("PRSWSSP Enterprise MIS API")
      .setDescription(
        "REST API for the Punjab Rural Sustainable Water Supply and Sanitation Project MIS. " +
          "Phase 2 exposes identity, session, and password lifecycle endpoints; domain " +
          "endpoints arrive in later approved phases.",
      )
      .setVersion("0.1.0")
      .addServer(config.apiPublicUrl, "Configured API origin")
      .addCookieAuth("prswssp_at", { type: "apiKey", in: "cookie" }, "session")
      .addTag("Authentication", "Central identity, sessions, and password lifecycle")
      .addTag("Health", "Liveness and readiness probes")
      .build(),
  );
}

/**
 * Applies every cross-cutting concern to a Nest application instance so that
 * production bootstrap and automated tests exercise the same pipeline.
 */
export function configureApp(app: INestApplication): AppConfig {
  const configService = app.get(ConfigService);
  const config = configService.get<AppConfig>("app");

  if (!config) {
    throw new Error("Application configuration was not loaded.");
  }

  app.useLogger(
    config.nodeEnv === "production"
      ? ["error", "warn", "log"]
      : ["error", "warn", "log", "debug", "verbose"],
  );

  app.use(helmet());
  app.use(cookieParser());

  app.setGlobalPrefix("api/v1", {
    exclude: [
      { path: "health/live", method: RequestMethod.GET },
      { path: "health/ready", method: RequestMethod.GET },
    ],
  });

  app.enableCors({
    origin: config.corsAllowedOrigins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "X-CSRF-Token", "Idempotency-Key", "X-Request-Id"],
    exposedHeaders: ["X-Request-Id", "Retry-After"],
    maxAge: 600,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalInterceptors(new RequestLoggingInterceptor(), new ResponseEnvelopeInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());

  if (config.swaggerEnabled) {
    SwaggerModule.setup("api/docs", app, buildOpenApiDocument(app, config), {
      swaggerOptions: { persistAuthorization: true },
    });
  }

  return config;
}
