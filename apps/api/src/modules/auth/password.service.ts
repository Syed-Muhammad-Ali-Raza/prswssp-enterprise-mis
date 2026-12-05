import { Injectable } from "@nestjs/common";
import * as argon2 from "argon2";

import { AppException } from "../../common/app-exception";

const ARGON2_OPTIONS: argon2.HashOptions = {
  type: argon2.argon2id,
  memoryCost: 64 * 1024,
  timeCost: 3,
  parallelism: 1,
};

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

// A short local screen. A full breached-password service can be plugged in
// without changing call sites.
const COMMON_PASSWORDS = new Set([
  "password1234",
  "password12345",
  "administrator",
  "letmein123456",
  "qwertyuiop12",
  "welcome123456",
  "changeme12345",
]);

@Injectable()
export class PasswordService {
  private dummyHash: Promise<string> | null = null;

  validatePolicy(password: string): void {
    if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
      throw AppException.badRequest(
        "VALIDATION_ERROR",
        `Password must be between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters.`,
        [{ path: "newPassword", message: "Password length is outside the allowed range." }],
      );
    }

    if (COMMON_PASSWORDS.has(password.toLowerCase())) {
      throw AppException.badRequest("VALIDATION_ERROR", "Choose a stronger password.", [
        { path: "newPassword", message: "This password is too common." },
      ]);
    }
  }

  hash(password: string): Promise<string> {
    return argon2.hash(password, ARGON2_OPTIONS);
  }

  async verify(hash: string, password: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, password);
    } catch {
      return false;
    }
  }

  /**
   * Performs a real verification against a throwaway hash so that unknown
   * accounts take approximately as long as known accounts to reject.
   */
  async verifyAgainstDummy(password: string): Promise<void> {
    this.dummyHash ??= this.hash("prswssp-dummy-password-value");
    await this.verify(await this.dummyHash, password);
  }

  /**
   * Returns true when a stored hash was produced with weaker parameters and
   * should be upgraded after a successful verification.
   */
  needsRehash(hash: string): boolean {
    try {
      return argon2.needsRehash(hash, ARGON2_OPTIONS);
    } catch {
      return true;
    }
  }
}
