import { PERMISSIONS, SYSTEM_ROLE_KEYS } from "@prswssp/shared-types";

import { ROLE_PERMISSIONS } from "./seed";

const CATALOG = new Set(PERMISSIONS.map((definition) => definition.key));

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
});
