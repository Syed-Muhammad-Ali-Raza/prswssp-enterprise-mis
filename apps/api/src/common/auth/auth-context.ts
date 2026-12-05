import type {
  ApplicationSummary,
  RoleAssignmentSummary,
  ScopeType,
  SessionUser,
} from "@prswssp/shared-types";

export interface EffectiveAssignment extends RoleAssignmentSummary {
  assignmentId: string;
  roleId: string;
  permissions: string[];
  startsAt: Date;
  endsAt: Date | null;
}

export interface AuthContext {
  sessionId: string;
  user: SessionUser;
  permissions: Set<string>;
  assignments: EffectiveAssignment[];
  applications: ApplicationSummary[];
}

export interface JwtPayload {
  sub: string;
  sid: string;
  ver: number;
  iss: string;
  aud: string;
  iat: number;
  exp: number;
  jti: string;
}

export interface ResourceScope {
  schemeId?: string | null;
  administrativeUnitId?: string | null;
  /**
   * Materialized path of the resource's administrative unit, e.g.
   * `province/division/district`. Required to authorize ADMINISTRATIVE_UNIT
   * assignments for that resource.
   */
  administrativeUnitPath?: string | null;
}

export interface ScopeAssignment {
  scopeType: ScopeType;
  scopeId: string | null;
  scopePath?: string | null;
  permissions: string[];
  startsAt: Date;
  endsAt: Date | null;
}
