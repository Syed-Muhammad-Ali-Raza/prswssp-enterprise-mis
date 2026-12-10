import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";

import { AuditModule } from "../audit/audit.module";
import { PrismaModule } from "../../prisma/prisma.module";
import type { AppConfig } from "../../config/env";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { AuthorizationService } from "./authorization.service";
import { CookieService } from "./cookie.service";
import { IdentityRepository } from "./identity.repository";
import { MailService } from "./mail.service";
import { PasswordService } from "./password.service";
import { RateLimitService } from "./rate-limit.service";

@Module({
  imports: [
    PrismaModule,
    AuditModule,
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const config = configService.get<AppConfig>("app");
        if (!config) {
          throw new Error("Application configuration was not loaded.");
        }
        return {
          secret: config.authJwtSecret,
          signOptions: {
            issuer: config.authJwtIssuer,
            audience: config.authJwtAudience,
            expiresIn: config.authAccessTokenTtlSeconds,
          },
          verifyOptions: {
            issuer: config.authJwtIssuer,
            audience: config.authJwtAudience,
          },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthorizationService,
    CookieService,
    IdentityRepository,
    MailService,
    PasswordService,
    RateLimitService,
  ],
  exports: [AuthService, AuthorizationService, IdentityRepository, CookieService, PasswordService, MailService],
})
export class AuthModule {}
