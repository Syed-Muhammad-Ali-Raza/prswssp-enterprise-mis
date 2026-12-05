import { getDisplayName } from "@prswssp/auth";
import { requireSession } from "@prswssp/auth/server";
import {
  AppShell,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  StatCard,
  type NavItem,
} from "@prswssp/ui";
import Link from "next/link";

import { serverEnv } from "@/lib/server-env";

import { LogoutButton } from "./logout-button";

export const dynamic = "force-dynamic";

const navItems: NavItem[] = [
  { label: "Dashboard", href: "/" },
  { label: "Change password", href: "/change-password" },
];

export default async function HomePage() {
  const session = await requireSession({
    apiBaseUrl: serverEnv.apiInternalUrl,
    loginUrl: "/login",
    returnTo: "/",
  });

  return (
    <AppShell
      appName="Central Administration"
      appKey="admin"
      navItems={navItems}
    >
      <div className="space-y-6">
        <PageHeader
          eyebrow="Phase 2"
          title="Central Administration"
          description={`Signed in as ${getDisplayName(session)} (${session.user.email}).`}
          actions={<LogoutButton />}
        />

        {session.user.mustChangePassword ? (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Your account requires a password change.{" "}
            <Link className="font-medium underline" href="/change-password">
              Set a new password
            </Link>
            .
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Identity"
            value={session.user.status}
            hint="Account status from the central identity service"
            tone={session.user.status === "ACTIVE" ? "success" : "default"}
          />
          <StatCard
            label="Applications"
            value={String(session.applications.length)}
            hint="Applications this account can open"
          />
          <StatCard
            label="Permissions"
            value={String(session.permissions.length)}
            hint="Effective permissions resolved server-side"
          />
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Your applications</CardTitle>
              <CardDescription>
                Access is granted by role assignments and enforced by the API.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {session.applications.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No application access has been granted yet.
                </p>
              ) : (
                <ul className="space-y-3">
                  {session.applications.map((application) => (
                    <li
                      key={application.key}
                      className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2"
                    >
                      <div>
                        <p className="text-sm font-medium">{application.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {application.key}
                        </p>
                      </div>
                      {application.baseUrl ? (
                        <a
                          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                          href={application.baseUrl}
                        >
                          Open
                        </a>
                      ) : (
                        <Badge variant="outline">Local</Badge>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Role assignments</CardTitle>
              <CardDescription>
                Scoped assignments that feed server-side authorization.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {session.assignments.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No active role assignments.
                </p>
              ) : (
                <ul className="space-y-3">
                  {session.assignments.map((assignment, index) => (
                    <li
                      key={`${assignment.roleKey}-${assignment.scopeId ?? "global"}-${index}`}
                      className="rounded-lg border px-3 py-2"
                    >
                      <p className="text-sm font-medium">{assignment.roleKey}</p>
                      <p className="text-xs text-muted-foreground">
                        {assignment.scopeType}
                        {assignment.scopeName ? ` - ${assignment.scopeName}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
