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

  it("requires SMTP credentials to be set together", () => {
    expect(() =>
      loadConfig({ NODE_ENV: "test", SMTP_USER: "mailer@example.gov.pk" }),
    ).toThrow(/SMTP_USER and SMTP_PASSWORD must be set together/);
  });

  it("maps SMTP credentials when both are present", () => {
    const config = loadConfig({
      NODE_ENV: "test",
      SMTP_USER: "mailer@example.gov.pk",
      SMTP_PASSWORD: "secret",
    });

    expect(config.smtpUser).toBe("mailer@example.gov.pk");
    expect(config.smtpPassword).toBe("secret");
  });

  it("never exposes reset tokens in production", () => {
    const config = loadConfig({
      NODE_ENV: "production",
      DATABASE_URL: "postgresql://user:pass@localhost:5432/prswssp",
      AUTH_JWT_SECRET: "a".repeat(40),
      AUTH_COOKIE_DOMAIN: ".example.gov.pk",
      AUTH_EXPOSE_RESET_TOKEN: "true",
    });

    expect(config.authExposeResetToken).toBe(false);
  });
});
