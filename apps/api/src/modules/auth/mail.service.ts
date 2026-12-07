import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import nodemailer, { type Transporter } from "nodemailer";

import type { AppConfig } from "../../config/env";

/**
 * Sends transactional email through SMTP (Mailpit in local development).
 * Failures are logged without message contents so password-reset tokens never
 * reach application logs.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly config: AppConfig;
  private transporter: Transporter | null = null;

  constructor(configService: ConfigService) {
    const config = configService.get<AppConfig>("app");
    if (!config) {
      throw new Error("Application configuration was not loaded.");
    }
    this.config = config;
  }

  async sendPasswordReset(to: string, resetUrl: string): Promise<void> {
    const transporter = this.getTransporter();

    try {
      await transporter.sendMail({
        from: this.config.smtpFrom,
        to,
        subject: "Reset your PRSWSSP MIS password",
        text: [
          "A password reset was requested for your PRSWSSP MIS account.",
          "",
          `Open this link within ${this.config.authPasswordResetTtlMinutes} minutes:`,
          resetUrl,
          "",
          "If you did not request this, you can ignore this email.",
        ].join("\n"),
      });
    } catch (error) {
      this.logger.warn(
        JSON.stringify({
          event: "mail.password_reset.failed",
          recipientDomain: to.split("@")[1] ?? "unknown",
          error: error instanceof Error ? error.name : "unknown",
        }),
      );
    }
  }

  private getTransporter(): Transporter {
    if (!this.transporter) {
      this.transporter = nodemailer.createTransport({
        host: this.config.smtpHost,
        port: this.config.smtpPort,
        secure: this.config.smtpSecure,
        ignoreTLS: !this.config.smtpSecure,
        auth:
          this.config.smtpUser && this.config.smtpPassword
            ? { user: this.config.smtpUser, pass: this.config.smtpPassword }
            : undefined,
      });
    }
    return this.transporter;
  }
}
