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
    <AppShell appName="Project Monitoring and Reporting" appKey="monitoring">
      <div className="space-y-6">
        <PageHeader
          eyebrow="Phase 1"
          title="Project Monitoring and Reporting"
          description="Track milestones, physical and financial progress, field inspections, KPIs, and reports."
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
              <CardTitle>Delivery oversight scope</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3 text-sm text-muted-foreground">
            <li key="Project and scheme milestones with progress rollups" className="flex gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span>Project and scheme milestones with progress rollups</span>
            </li>
            <li key="Field inspections, evidence, and delayed-item tracking" className="flex gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span>Field inspections, evidence, and delayed-item tracking</span>
            </li>
            <li key="KPIs, progress reports, dashboards, and exports" className="flex gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span>KPIs, progress reports, dashboards, and exports</span>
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
