import { getDisplayName, hasApplicationAccess } from "@prswssp/auth";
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

import { env } from "@/lib/env";
import { requireSession } from "@/lib/auth";

import { LogoutButton } from "./logout-button";

export const dynamic = "force-dynamic";

const navItems: NavItem[] = [{ label: "Dashboard", href: "/" }];

export default async function HomePage() {
  const session = await requireSession();
  const canAccess = hasApplicationAccess(session, "sanitation");

  return (
    <AppShell appName="Sanitation Management" appKey="sanitation" navItems={navItems}>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Phase 2"
          title="Sanitation Management"
          description={`Signed in as ${getDisplayName(session)} (${session.user.email}).`}
          actions={<LogoutButton loginUrl={env.NEXT_PUBLIC_AUTH_LOGIN_URL} />}
        />

        {canAccess ? (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard
                label="Application access"
                value="Granted"
                hint="app.sanitation.access is present for this account"
                tone="success"
              />
              <StatCard
                label="Permissions"
                value={String(session.permissions.length)}
                hint="Effective permissions resolved server-side"
              />
              <StatCard
                label="Account status"
                value={session.user.status}
                hint="Central identity status"
                tone={session.user.status === "ACTIVE" ? "success" : "default"}
              />
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Sanitation workspace</CardTitle>
                <CardDescription>
                  Scheme, asset, sewerage, drainage, and coverage features arrive in
                  a later approved phase. This application is connected to the
                  central identity platform.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Badge variant="success">Signed in</Badge>
              </CardContent>
            </Card>
          </>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Access not granted</CardTitle>
              <CardDescription>
                Your account is signed in, but it does not have access to the
                Sanitation application.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Contact a system administrator to request the appropriate role
                assignment, or return to the central administration portal.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
