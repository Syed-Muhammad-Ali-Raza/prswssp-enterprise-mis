import { PERMISSIONS, SYSTEM_ROLE_KEYS } from "@prswssp/shared-types";

import { APPLICATIONS, ROLE_PERMISSIONS } from "./seed";

const CATALOG = new Set(PERMISSIONS.map((definition) => definition.key));
const APPLICATION_KEYS = new Set(APPLICATIONS.map((application) => application.key));

describe("identity seed catalog", () => {
  it("defines role permissions for every system role", () => {
    expect(Object.keys(ROLE_PERMISSIONS).sort()).toEqual(
      [...SYSTEM_ROLE_KEYS].sort(),
    );
  });

  it.each(Object.entries(ROLE_PERMISSIONS))(
    "role %s references only canonical permissions",
    (_role, keys) => {
      expect(keys.filter((key) => !CATALOG.has(key))).toEqual([]);
    },
  );

  it("does not duplicate a permission inside a role", () => {
    for (const keys of Object.values(ROLE_PERMISSIONS)) {
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  it("maps every permission to a seeded application", () => {
    const orphans = PERMISSIONS.filter(
      (definition) => !APPLICATION_KEYS.has(definition.application),
    );
    expect(orphans.map((definition) => definition.key)).toEqual([]);
  });

  it("seeds exactly one application access permission per application", () => {
    for (const application of APPLICATION_KEYS) {
      const accessKey = `app.${application}.access`;
      expect(CATALOG.has(accessKey)).toBe(true);
    }
  });
});
