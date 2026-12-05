import { randomOpaqueToken, safeEqual, sha256, uuidv7 } from "./crypto";

describe("crypto helpers", () => {
  describe("uuidv7", () => {
    it("returns an RFC 9562 version 7 UUID", () => {
      const value = uuidv7();

      expect(value).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
    });

    it("is unique across many calls", () => {
      const values = new Set(Array.from({ length: 1000 }, () => uuidv7()));
      expect(values.size).toBe(1000);
    });
  });

  describe("sha256", () => {
    it("matches the known digest for abc", () => {
      expect(sha256("abc")).toBe(
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
      );
    });

    it("is deterministic", () => {
      expect(sha256("same-value")).toBe(sha256("same-value"));
      expect(sha256("a")).not.toBe(sha256("b"));
    });
  });

  describe("safeEqual", () => {
    it("compares equal strings", () => {
      expect(safeEqual("token-value", "token-value")).toBe(true);
    });

    it("rejects different values and lengths", () => {
      expect(safeEqual("token-value", "token-valuf")).toBe(false);
      expect(safeEqual("short", "a-much-longer-value")).toBe(false);
    });
  });

  describe("randomOpaqueToken", () => {
    it("returns a URL-safe token with the expected length", () => {
      const token = randomOpaqueToken(32);

      expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
      expect(token).toHaveLength(43);
      expect(token).not.toBe(randomOpaqueToken(32));
    });
  });
});
