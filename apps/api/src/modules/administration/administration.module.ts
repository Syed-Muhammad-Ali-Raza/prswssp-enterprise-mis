import { Module } from "@nestjs/common";

import { AuditModule } from "../audit/audit.module";
import { AuthModule } from "../auth/auth.module";
import { PrismaModule } from "../../prisma/prisma.module";
import { AdministrationController } from "./administration.controller";
import { AdministrationService } from "./administration.service";
import { AdministrationRepository } from "./administration.repository";

@Module({
  imports: [PrismaModule, AuditModule, AuthModule],
  controllers: [AdministrationController],
  providers: [AdministrationService, AdministrationRepository],
})
export class AdministrationModule {}
