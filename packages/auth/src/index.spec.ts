import { describe, expect, it } from "vitest";

import { buildLoginUrl, parseOrigins, validateReturnTo } from "./index";

const ALLOWED = [
  "http://localhost:3000",
  "http://localhost:3001",
  "https://water.example.gov.pk",
];

describe("validateReturnTo", () => {
  it("allows a same-origin absolute path", () => {
    expect(validateReturnTo("/dashboard", ALLOWED)).toBe("/dashboard");
  });

  it("rejects protocol-relative URLs", () => {
    expect(validateReturnTo("//evil.example/steal", ALLOWED)).toBe("/");
  });

  it("allows an allowlisted absolute origin", () => {
    expect(validateReturnTo("https://water.example.gov.pk/schemes", ALLOWED)).toBe(
      "https://water.example.gov.pk/schemes",
    );
  });

  it("rejects an origin that is not allowlisted", () => {
    expect(validateReturnTo("https://evil.example/steal", ALLOWED)).toBe("/");
  });

  it("rejects non-http protocols", () => {
    expect(validateReturnTo("javascript:alert(1)", ALLOWED)).toBe("/");
    expect(validateReturnTo("data:text/html,hello", ALLOWED)).toBe("/");
  });

  it("rejects malformed values", () => {
    expect(validateReturnTo("not a url", ALLOWED)).toBe("/");
  });

  it("uses the supplied fallback when the value is missing", () => {
    expect(validateReturnTo(undefined, ALLOWED, "/login")).toBe("/login");
    expect(validateReturnTo(null, ALLOWED, "/login")).toBe("/login");
    expect(validateReturnTo("  ", ALLOWED, "/login")).toBe("/login");
  });

  it("does not let a lookalike host pass the origin check", () => {
    expect(
      validateReturnTo("https://water.example.gov.pk.evil.example/", ALLOWED),
    ).toBe("/");
  });
});

describe("buildLoginUrl", () => {
  it("returns the login URL unchanged without a return target", () => {
    expect(buildLoginUrl()).toBe("/login");
    expect(buildLoginUrl(null)).toBe("/login");
  });

  it("encodes a relative return target", () => {
    expect(buildLoginUrl("/dashboard", "http://localhost:3000/login")).toBe(
      "http://localhost:3000/login?returnTo=%2Fdashboard",
    );
  });

  it("encodes an absolute return target", () => {
    expect(buildLoginUrl("http://localhost:3001/")).toBe(
      "/login?returnTo=http%3A%2F%2Flocalhost%3A3001%2F",
    );
  });
});

describe("parseOrigins", () => {
  it("splits, trims, and drops blank entries", () => {
    expect(parseOrigins(" http://a , http://b ,, ")).toEqual([
      "http://a",
      "http://b",
    ]);
  });

  it("returns an empty list for missing values", () => {
    expect(parseOrigins(undefined)).toEqual([]);
    expect(parseOrigins(null)).toEqual([]);
    expect(parseOrigins("")).toEqual([]);
  });
});
