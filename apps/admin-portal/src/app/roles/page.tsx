import { AdminShell } from "@/components/admin-shell";
import { adminApi } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@prswssp/ui";
export const dynamic = "force-dynamic";
export default async function RolesPage() {
  const roles = (await adminApi<any>("/api/v1/admin/roles").catch(()=>[])) as any;
  const items = Array.isArray(roles) ? roles : (roles.data ?? []);
  return (<AdminShell title="Roles" description="Role catalog and permission counts (manage via API; detailed editor can be extended).">
    <Card><CardHeader><CardTitle>Roles</CardTitle></CardHeader><CardContent><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="py-2 pr-3">Name</th><th className="py-2 pr-3">Key</th><th className="py-2 pr-3">App</th><th className="py-2 pr-3">Permissions</th><th className="py-2">Assignments</th></tr></thead><tbody>
      {items.length===0?<tr><td className="py-6 text-muted-foreground" colSpan={5}>No roles.</td></tr>:items.map((r:any)=>(<tr key={r.id} className="border-b"><td className="py-2 pr-3">{r.name}{r.isSystem?" (system)":""}</td><td className="py-2 pr-3 font-mono text-xs">{r.key}</td><td className="py-2 pr-3">{r.application?.key}</td><td className="py-2 pr-3">{r.permissions?.length ?? 0}</td><td className="py-2">{r._count?.assignments ?? 0}</td></tr>))}
    </tbody></table></div></CardContent></Card>
  </AdminShell>);
}
