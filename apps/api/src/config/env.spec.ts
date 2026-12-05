import { loadConfig } from "./env";

describe("loadConfig", () => {
  it("applies development defaults", () => {
    const config = loadConfig({ NODE_ENV: "development" });

    expect(config.port).toBe(4000);
    expect(config.databaseUrl).toContain("postgresql://");
    expect(config.corsAllowedOrigins).toHaveLength(7);
    expect(config.authCookieDomain).toBeNull();
  });

  it("requires DATABASE_URL in production", () => {
    expect(() =>
      loadConfig({
        NODE_ENV: "production",
        DATABASE_URL: "",
      }),
    ).toThrow(/DATABASE_URL is required/);
  });

  it("parses comma-separated origins and trims whitespace", () => {
    const config = loadConfig({
      NODE_ENV: "test",
      CORS_ALLOWED_ORIGINS: "https://a.example.pk, https://b.example.pk ",
    });

    expect(config.corsAllowedOrigins).toEqual(["https://a.example.pk", "https://b.example.pk"]);
  });

  it("rejects an invalid port", () => {
    expect(() => loadConfig({ NODE_ENV: "test", PORT: "99999" })).toThrow(
      /Invalid environment configuration/,
    );
  });
});
