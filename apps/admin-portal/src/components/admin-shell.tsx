import { getDisplayName, hasPermission } from "@prswssp/auth";
import { requireSession } from "@prswssp/auth/server";
import { AppShell, type NavItem } from "@prswssp/ui";
import { serverEnv } from "@/lib/server-env";
import { LogoutButton } from "@/app/logout-button";

export async function AdminShell({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  const session = await requireSession({ apiBaseUrl: serverEnv.apiInternalUrl, loginUrl: "/login", returnTo: "/" });
  const nav: NavItem[] = [{ label: "Dashboard", href: "/" }];
  if (hasPermission(session, "admin.user.read")) nav.push({ label: "Users", href: "/users" });
  if (hasPermission(session, "admin.role.read")) nav.push({ label: "Roles", href: "/roles" });
  if (hasPermission(session, "admin.permission.read")) nav.push({ label: "Permissions", href: "/permissions" });
  if (hasPermission(session, "admin.application.read")) nav.push({ label: "Applications", href: "/applications" });
  if (hasPermission(session, "admin.admin_unit.read")) nav.push({ label: "Admin units", href: "/admin-units" });
  if (hasPermission(session, "admin.setting.read")) nav.push({ label: "Settings", href: "/settings" });
  if (hasPermission(session, "admin.audit.read")) nav.push({ label: "Audit logs", href: "/audit-logs" });
  nav.push({ label: "Change password", href: "/change-password" });
  return (
    <AppShell appName="Central Administration" appKey="admin" navItems={nav}>
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Phase 3</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h1>
            {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
            <p className="mt-1 text-xs text-muted-foreground">Signed in as {getDisplayName(session)} ({session.user.email})</p>
          </div>
          <LogoutButton />
        </div>
        {children}
      </div>
    </AppShell>
  );
}

export async function getAdminSession() {
  return requireSession({ apiBaseUrl: serverEnv.apiInternalUrl, loginUrl: "/login", returnTo: "/" });
}
