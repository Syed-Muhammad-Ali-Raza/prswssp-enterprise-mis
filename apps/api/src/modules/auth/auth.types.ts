import type {
  ApplicationSummary,
  AuthSessionSummary,
  SessionContext,
  SessionUser,
} from "@prswssp/shared-types";

export interface RequestContext {
  ip: string | null;
  userAgent: string | null;
  requestId: string;
}

export interface LoginResult {
  user: SessionUser;
  csrfToken: string;
  accessToken: string;
  refreshToken: string;
  mustChangePassword: boolean;
}

export interface RefreshResult {
  csrfToken: string;
  accessToken: string;
  refreshToken: string;
}

export interface SessionListResult {
  sessions: AuthSessionSummary[];
}

export interface MeResult extends SessionContext {
  user: SessionUser;
  applications: ApplicationSummary[];
}
