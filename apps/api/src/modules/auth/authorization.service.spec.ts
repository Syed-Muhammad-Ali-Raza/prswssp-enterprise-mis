import { AuthorizationService, type ScopeFilter } from "./authorization.service";
import type { ScopeAssignment } from "../../common/auth/auth-context";

const NOW = new Date("2026-12-05T12:00:00.000Z");

function assignment(overrides: Partial<ScopeAssignment> = {}): ScopeAssignment {
  return {
    scopeType: "GLOBAL",
    scopeId: null,
    permissions: ["water.scheme.read"],
    startsAt: new Date("2026-01-01T00:00:00.000Z"),
    endsAt: null,
    ...overrides,
  };
}

describe("AuthorizationService", () => {
  const service = new AuthorizationService();

  describe("authorize", () => {
    it("grants a permission from an active global assignment", () => {
      expect(service.authorize([assignment()], "water.scheme.read", null, NOW)).toBe(true);
    });

    it("denies a permission that is not granted", () => {
      expect(service.authorize([assignment()], "water.scheme.manage", null, NOW)).toBe(false);
    });

    it("denies a scoped permission when no resource context is supplied", () => {
      const scoped = assignment({
        scopeType: "SCHEME",
        scopeId: "scheme-a",
      });

      expect(service.authorize([scoped], "water.scheme.read", null, NOW)).toBe(false);
    });

    it("grants a matching scheme assignment", () => {
      const scoped = assignment({
        scopeType: "SCHEME",
        scopeId: "scheme-a",
      });

      expect(
        service.authorize([scoped], "water.scheme.read", { schemeId: "scheme-a" }, NOW),
      ).toBe(true);
    });

    it("denies a scheme assignment for a different scheme", () => {
      const scoped = assignment({
        scopeType: "SCHEME",
        scopeId: "scheme-a",
      });

      expect(
        service.authorize([scoped], "water.scheme.read", { schemeId: "scheme-b" }, NOW),
      ).toBe(false);
    });

    it("grants an exact administrative unit match", () => {
      const scoped = assignment({
        scopeType: "ADMINISTRATIVE_UNIT",
        scopeId: "district-a",
        scopePath: "province/division/district-a",
      });

      expect(
        service.authorize(
          [scoped],
          "water.scheme.read",
          { administrativeUnitId: "district-a" },
          NOW,
        ),
      ).toBe(true);
    });

    it("grants a descendant administrative unit by path prefix", () => {
      const scoped = assignment({
        scopeType: "ADMINISTRATIVE_UNIT",
        scopeId: "district-a",
        scopePath: "province/division/district-a",
      });

      expect(
        service.authorize(
          [scoped],
          "water.scheme.read",
          {
            administrativeUnitId: "uc-1",
            administrativeUnitPath: "province/division/district-a/tehsil-1/uc-1",
          },
          NOW,
        ),
      ).toBe(true);
    });

    it("does not treat a sibling path with the same prefix as a descendant", () => {
      const scoped = assignment({
        scopeType: "ADMINISTRATIVE_UNIT",
        scopeId: "district-a",
        scopePath: "province/division/district-a",
      });

      expect(
        service.authorize(
          [scoped],
          "water.scheme.read",
          {
            administrativeUnitId: "district-ab",
            administrativeUnitPath: "province/division/district-ab",
          },
          NOW,
        ),
      ).toBe(false);
    });

    it("ignores future and expired assignments", () => {
      const future = assignment({
        startsAt: new Date("2027-01-01T00:00:00.000Z"),
      });
      const expired = assignment({
        endsAt: new Date("2026-06-01T00:00:00.000Z"),
      });

      expect(service.authorize([future, expired], "water.scheme.read", null, NOW)).toBe(false);
    });

    it("is additive across assignments", () => {
      const read = assignment({ permissions: ["water.scheme.read"] });
      const manage = assignment({
        scopeType: "SCHEME",
        scopeId: "scheme-a",
        permissions: ["water.scheme.manage"],
      });

      expect(
        service.authorize([read, manage], "water.scheme.manage", { schemeId: "scheme-a" }, NOW),
      ).toBe(true);
    });
  });

  describe("buildScopeFilter", () => {
    it("returns an unrestricted filter for a global grant", () => {
      const filter: ScopeFilter = service.buildScopeFilter([assignment()], "water.scheme.read", NOW);

      expect(filter).toEqual({ kind: "all", administrativeUnitIds: [], schemeIds: [] });
    });

    it("returns a scoped filter for unit and scheme assignments", () => {
      const assignments = [
        assignment({
          scopeType: "ADMINISTRATIVE_UNIT",
          scopeId: "district-a",
        }),
        assignment({
          scopeType: "SCHEME",
          scopeId: "scheme-a",
        }),
        assignment({
          scopeType: "SCHEME",
          scopeId: "scheme-a",
        }),
      ];

      const filter = service.buildScopeFilter(assignments, "water.scheme.read", NOW);

      expect(filter.kind).toBe("scoped");
      expect(filter.administrativeUnitIds).toEqual(["district-a"]);
      expect(filter.schemeIds).toEqual(["scheme-a"]);
    });

    it("returns none when no assignment grants the permission", () => {
      const filter = service.buildScopeFilter([assignment()], "finance.budget.manage", NOW);

      expect(filter).toEqual({ kind: "none", administrativeUnitIds: [], schemeIds: [] });
    });
  });

  describe("hasActiveScopeType", () => {
    it("detects an active scope type", () => {
      expect(service.hasActiveScopeType([assignment()], "GLOBAL", NOW)).toBe(true);
      expect(service.hasActiveScopeType([assignment()], "SCHEME", NOW)).toBe(false);
    });
  });
});
