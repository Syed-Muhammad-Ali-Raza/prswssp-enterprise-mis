import {
  AppShell,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  PageHeader,
  StatCard,
} from "@prswssp/ui";
import { env } from "@/lib/env";

export default function HomePage() {
  return (
    <AppShell appName="Village and Community Management" appKey="villages">
      <div className="space-y-6">
        <PageHeader
          eyebrow="Phase 1"
          title="Village and Community Management"
          description="Maintain canonical villages, households, community organizations, participation, and beneficiaries."
          actions={<Badge variant="success">Foundation ready</Badge>}
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Application shell"
            value="Ready"
            hint="Independent Next.js application"
            tone="success"
          />
          <StatCard
            label="Shared platform"
            value="Connected"
            hint="UI, types, validation, and API client"
          />
          <StatCard
            label="Next phase"
            value="Identity"
            hint="Authentication and RBAC"
            tone="warning"
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Community data scope</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3 text-sm text-muted-foreground">
            <li key="Canonical village identity and administrative hierarchy" className="flex gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span>Canonical village identity and administrative hierarchy</span>
            </li>
            <li key="Household registration and community organizations" className="flex gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span>Household registration and community organizations</span>
            </li>
            <li key="Beneficiary records, enrollment, and village coverage" className="flex gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span>Beneficiary records, enrollment, and village coverage</span>
            </li>
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Foundation status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-muted-foreground">
              <p>
                This shell is intentionally minimal. Business workflows are implemented in the
                approved phase for this application.
              </p>
              <div className="rounded-lg border bg-muted/40 p-3">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  API endpoint
                </p>
                <p className="mt-1 break-all font-mono text-xs text-foreground">
                  {env.NEXT_PUBLIC_API_URL}
                </p>
              </div>
              <p>
                Central authentication, permission checks, and audit are enabled in Phase 2.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
