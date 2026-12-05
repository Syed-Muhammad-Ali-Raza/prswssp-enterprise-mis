import type { AppKey, SessionContext } from "@prswssp/shared-types";

export function hasPermission(session: SessionContext | null, permission: string): boolean {
  if (!session) return false;
  return session.permissions.includes(permission);
}

export function hasAnyPermission(
  session: SessionContext | null,
  permissions: string[],
): boolean {
  return permissions.some((permission) => hasPermission(session, permission));
}

export function hasApplicationAccess(
  session: SessionContext | null,
  appKey: AppKey,
): boolean {
  if (!session) return false;
  return session.applications.some((application) => application.key === appKey);
}

export function getAccessibleApplications(session: SessionContext | null) {
  return session?.applications ?? [];
}

export function getDisplayName(session: SessionContext | null): string {
  if (!session) return "Guest";
  return `${session.user.firstName} ${session.user.lastName}`.trim();
}
