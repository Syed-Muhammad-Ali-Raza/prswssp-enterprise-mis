export const APP_KEYS = [
  "admin",
  "water",
  "sanitation",
  "villages",
  "monitoring",
  "finance",
  "gis",
] as const;

export type AppKey = (typeof APP_KEYS)[number];

export const USER_STATUSES = [
  "INVITED",
  "ACTIVE",
  "SUSPENDED",
  "DEACTIVATED",
  "LOCKED",
] as const;

export type UserStatus = (typeof USER_STATUSES)[number];

export const SCOPE_TYPES = ["GLOBAL", "ADMINISTRATIVE_UNIT", "SCHEME"] as const;

export type ScopeType = (typeof SCOPE_TYPES)[number];

export const ADMINISTRATIVE_UNIT_TYPES = [
  "PROVINCE",
  "DIVISION",
  "DISTRICT",
  "TEHSIL",
  "UNION_COUNCIL",
] as const;

export type AdministrativeUnitType = (typeof ADMINISTRATIVE_UNIT_TYPES)[number];

export const SCHEME_TYPES = [
  "WATER_SUPPLY",
  "SANITATION",
  "SOLID_WASTE",
  "OTHER",
] as const;

export type SchemeType = (typeof SCHEME_TYPES)[number];

export const SCHEME_STATUSES = [
  "IDENTIFIED",
  "PLANNED",
  "APPROVED",
  "UNDER_CONSTRUCTION",
  "COMMISSIONED",
  "SUSPENDED",
  "CLOSED",
] as const;

export type SchemeStatus = (typeof SCHEME_STATUSES)[number];

export interface RequestMeta {
  requestId: string;
  timestamp: string;
}

export interface PaginationMeta extends RequestMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ApiSuccess<T, M = RequestMeta> {
  data: T;
  meta: M;
}

export interface ApiFieldError {
  path: string;
  message: string;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: ApiFieldError[];
  requestId: string;
}

export interface ApiFailure {
  error: ApiErrorBody;
}

export type ApiResponse<T, M = RequestMeta> = ApiSuccess<T, M> | ApiFailure;

export interface PaginationQuery {
  page?: number;
  pageSize?: number;
  sort?: string;
  q?: string;
}

export interface ApplicationSummary {
  key: AppKey;
  name: string;
  baseUrl?: string | null;
}

export interface SessionUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  status: UserStatus;
  mustChangePassword: boolean;
}

export interface RoleAssignmentSummary {
  roleKey: string;
  scopeType: ScopeType;
  scopeId: string | null;
  scopeName?: string | null;
}

export interface SessionContext {
  user: SessionUser;
  applications: ApplicationSummary[];
  permissions: string[];
  assignments: RoleAssignmentSummary[];
}

export interface HealthResponse {
  status: "ok";
  service: string;
  timestamp: string;
  uptimeSeconds: number;
}

export interface LoginResult {
  user: SessionUser;
  csrfToken: string;
  mustChangePassword: boolean;
}

export interface AuthSessionSummary {
  id: string;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string;
  absoluteExpiresAt: string;
  current: boolean;
}

export interface CsrfTokenResponse {
  token: string;
}

export interface ForgotPasswordResult {
  message: string;
  resetToken?: string;
}

export * from "./permissions";
