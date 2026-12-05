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
    <AppShell appName="GIS Infrastructure Mapping" appKey="gis">
      <div className="space-y-6">
        <PageHeader
          eyebrow="Phase 1"
          title="GIS Infrastructure Mapping"
          description="Visualize villages, water supply, sanitation, and monitoring infrastructure on a map."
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
              <CardTitle>Geographic insight scope</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3 text-sm text-muted-foreground">
            <li key="Canonical village and scheme locations" className="flex gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span>Canonical village and scheme locations</span>
            </li>
            <li key="Water and sanitation infrastructure layers" className="flex gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span>Water and sanitation infrastructure layers</span>
            </li>
            <li key="Spatial filters, saved views, and geographic reports" className="flex gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span>Spatial filters, saved views, and geographic reports</span>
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
