import { AppException } from "../../common/app-exception";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, PasswordService } from "./password.service";

describe("PasswordService", () => {
  const service = new PasswordService();

  describe("validatePolicy", () => {
    it("accepts a password at the minimum length", () => {
      expect(() => service.validatePolicy("a".repeat(PASSWORD_MIN_LENGTH))).not.toThrow();
    });

    it("rejects passwords shorter than the minimum", () => {
      expect(() => service.validatePolicy("short")).toThrow(AppException);
    });

    it("rejects passwords longer than the maximum", () => {
      expect(() => service.validatePolicy("a".repeat(PASSWORD_MAX_LENGTH + 1))).toThrow(
        AppException,
      );
    });

    it("rejects common passwords even when long enough", () => {
      expect(() => service.validatePolicy("changeme12345")).toThrow(AppException);
    });
  });

  describe("hash and verify", () => {
    jest.setTimeout(30_000);

    it("hashes with Argon2id and verifies the original password", async () => {
      const hash = await service.hash("a-strong-local-password");

      expect(hash).toMatch(/^\$argon2id\$/);
      await expect(service.verify(hash, "a-strong-local-password")).resolves.toBe(true);
      await expect(service.verify(hash, "wrong-password")).resolves.toBe(false);
    });

    it("does not need a rehash for a fresh hash", async () => {
      const hash = await service.hash("a-strong-local-password");
      expect(service.needsRehash(hash)).toBe(false);
    });

    it("treats an invalid hash as needing a rehash and as a failed verification", async () => {
      expect(service.needsRehash("not-a-hash")).toBe(true);
      await expect(service.verify("not-a-hash", "password")).resolves.toBe(false);
    });

    it("performs a dummy verification without throwing", async () => {
      await expect(service.verifyAgainstDummy("unknown-account-password")).resolves.toBeUndefined();
    });
  });
});
