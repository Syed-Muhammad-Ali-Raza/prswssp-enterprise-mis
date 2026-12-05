import { RateLimitService } from "./rate-limit.service";

describe("RateLimitService", () => {
  it("allows requests up to the limit inside the window", () => {
    const service = new RateLimitService();

    expect(service.consume("login:user", 2, 60)).toBe(true);
    expect(service.consume("login:user", 2, 60)).toBe(true);
    expect(service.consume("login:user", 2, 60)).toBe(false);
  });

  it("tracks keys independently", () => {
    const service = new RateLimitService();

    expect(service.consume("login:a", 1, 60)).toBe(true);
    expect(service.consume("login:a", 1, 60)).toBe(false);
    expect(service.consume("login:b", 1, 60)).toBe(true);
  });

  it("resets a key after a successful authentication", () => {
    const service = new RateLimitService();

    expect(service.consume("login:user", 1, 60)).toBe(true);
    expect(service.consume("login:user", 1, 60)).toBe(false);

    service.reset("login:user");

    expect(service.consume("login:user", 1, 60)).toBe(true);
  });

  it("does not count a rejected request as consumed time", () => {
    const service = new RateLimitService();

    expect(service.consume("login:user", 1, 60)).toBe(true);
    expect(service.consume("login:user", 1, 60)).toBe(false);
    expect(service.consume("login:user", 1, 60)).toBe(false);
  });
});
