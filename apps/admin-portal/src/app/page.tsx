import { hasPermission } from "@prswssp/auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, StatCard } from "@prswssp/ui";
import Link from "next/link";
import { adminApi } from "@/lib/api";
import { AdminShell, getAdminSession } from "@/components/admin-shell";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getAdminSession();
  const canDash = hasPermission(session, "admin.dashboard.read");
  const summary = canDash ? await adminApi<any>("/api/v1/admin/dashboard/summary").catch(() => null) : null;
  const data = summary?.data ?? summary;
  return (
    <AdminShell title="Central Administration" description="Identity, access, hierarchy, settings, and audit (Phase 3).">
      {session.user.mustChangePassword ? <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">Password change required. <Link className="underline" href="/change-password">Set a new password</Link>.</div> : null}
      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Users" value={String(data?.users ?? "-")} />
        <StatCard label="Active" value={String(data?.activeUsers ?? "-")} tone="success" />
        <StatCard label="Locked" value={String(data?.lockedUsers ?? "-")} tone={data?.lockedUsers ? "warning" : "default"} />
        <StatCard label="Roles" value={String(data?.roles ?? "-")} />
        <StatCard label="Active apps" value={String(data?.activeApplications ?? "-")} />
        <StatCard label="Audit (24h)" value={String(data?.auditEventsLast24h ?? "-")} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Administration</CardTitle><CardDescription>Server-enforced RBAC. No unlock workflow in Phase 3.</CardDescription></CardHeader><CardContent className="text-sm text-muted-foreground space-y-2">
          <p>Use the navigation to manage users, roles/permissions, applications, admin units, settings, and audit logs.</p>
          {!canDash ? <p>You do not have <code>admin.dashboard.read</code>.</p> : null}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Your access</CardTitle><CardDescription>Effective permissions: {session.permissions.length}</CardDescription></CardHeader><CardContent><div className="flex flex-wrap gap-2">{session.permissions.slice(0,24).map((p)=><span key={p} className="rounded border px-2 py-1 text-xs">{p}</span>)}{session.permissions.length>24?<span className="text-xs text-muted-foreground">+{session.permissions.length-24} more</span>:null}</div></CardContent></Card>
      </div>
    </AdminShell>
  );
}
