import { Injectable } from "@nestjs/common";
import type { ScopeType } from "@prswssp/shared-types";

import type { ResourceScope, ScopeAssignment } from "../../common/auth/auth-context";

export interface ScopeFilter {
  kind: "all" | "scoped" | "none";
  administrativeUnitIds: string[];
  schemeIds: string[];
}

function isWithinPath(resourcePath: string, assignmentPath: string): boolean {
  if (resourcePath === assignmentPath) {
    return true;
  }
  const prefix = assignmentPath.endsWith("/") ? assignmentPath : `${assignmentPath}/`;
  return resourcePath.startsWith(prefix);
}

function isActive(assignment: ScopeAssignment, now: Date): boolean {
  if (assignment.startsAt.getTime() > now.getTime()) {
    return false;
  }
  return assignment.endsAt === null || assignment.endsAt.getTime() > now.getTime();
}

/**
 * Resource-scope authorization. A permission key alone is never sufficient for
 * a scoped resource; the caller must supply scope context.
 */
@Injectable()
export class AuthorizationService {
  /**
   * Any active global assignment granting the permission wins. Otherwise the
   * resource must match a scheme assignment or fall under an administrative
   * unit assignment.
   */
  authorize(
    assignments: ScopeAssignment[],
    permission: string,
    resource?: ResourceScope | null,
    now = new Date(),
  ): boolean {
    const candidates = assignments.filter(
      (assignment) => assignment.permissions.includes(permission) && isActive(assignment, now),
    );

    if (candidates.length === 0) {
      return false;
    }

    if (candidates.some((assignment) => assignment.scopeType === "GLOBAL")) {
      return true;
    }

    if (!resource) {
      return false;
    }

    return candidates.some((assignment) => {
      switch (assignment.scopeType) {
        case "SCHEME":
          return Boolean(resource.schemeId && assignment.scopeId === resource.schemeId);

        case "ADMINISTRATIVE_UNIT": {
          if (!assignment.scopeId) {
            return false;
          }
          if (resource.administrativeUnitId === assignment.scopeId) {
            return true;
          }
          return Boolean(
            resource.administrativeUnitPath &&
              assignment.scopePath &&
              isWithinPath(resource.administrativeUnitPath, assignment.scopePath),
          );
        }

        default:
          return false;
      }
    });
  }

  /**
   * Builds the SQL-level scope predicate inputs for list endpoints. Returning
   * "all" is only safe when the permission is granted globally.
   */
  buildScopeFilter(
    assignments: ScopeAssignment[],
    permission: string,
    now = new Date(),
  ): ScopeFilter {
    const candidates = assignments.filter(
      (assignment) => assignment.permissions.includes(permission) && isActive(assignment, now),
    );

    if (candidates.some((assignment) => assignment.scopeType === "GLOBAL")) {
      return { kind: "all", administrativeUnitIds: [], schemeIds: [] };
    }

    const administrativeUnitIds = new Set<string>();
    const schemeIds = new Set<string>();

    for (const assignment of candidates) {
      if (!assignment.scopeId) continue;
      if (assignment.scopeType === "ADMINISTRATIVE_UNIT") {
        administrativeUnitIds.add(assignment.scopeId);
      } else if (assignment.scopeType === "SCHEME") {
        schemeIds.add(assignment.scopeId);
      }
    }

    if (administrativeUnitIds.size === 0 && schemeIds.size === 0) {
      return { kind: "none", administrativeUnitIds: [], schemeIds: [] };
    }

    return {
      kind: "scoped",
      administrativeUnitIds: [...administrativeUnitIds],
      schemeIds: [...schemeIds],
    };
  }

  hasActiveScopeType(assignments: ScopeAssignment[], scopeType: ScopeType, now = new Date()): boolean {
    return assignments.some(
      (assignment) => assignment.scopeType === scopeType && isActive(assignment, now),
    );
  }
}
