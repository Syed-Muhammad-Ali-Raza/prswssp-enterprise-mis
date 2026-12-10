import Link from "next/link";
import { adminApi } from "@/lib/api";
import { AdminShell } from "@/components/admin-shell";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@prswssp/ui";

export const dynamic = "force-dynamic";

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  const sp = await searchParams;
  const res = await adminApi<any>("/api/v1/admin/users", { query: { q: sp.q, status: sp.status, page: sp.page ?? 1, pageSize: 20 } });
  const items = res.data ?? []; const meta = res.meta ?? {};
  return (
    <AdminShell title="Users" description="List, invite, activate/deactivate, reset password. (No unlock in Phase 3.)">
      <Card><CardHeader><CardTitle>Users</CardTitle></CardHeader><CardContent className="space-y-4">
        <form className="flex flex-wrap gap-2" action="/users" method="get">
          <input name="q" defaultValue={sp.q ?? ""} placeholder="Search name/email" className="h-9 rounded-md border px-3 text-sm" />
          <select name="status" defaultValue={sp.status ?? ""} className="h-9 rounded-md border px-3 text-sm"><option value="">All statuses</option>{["INVITED","ACTIVE","SUSPENDED","DEACTIVATED","LOCKED"].map(s=><option key={s} value={s}>{s}</option>)}</select>
          <button className="h-9 rounded-md border px-3 text-sm font-medium" type="submit">Filter</button>
          <Link className="h-9 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground inline-flex items-center" href="/users/new">Invite user</Link>
        </form>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="py-2 pr-3">Name</th><th className="py-2 pr-3">Email</th><th className="py-2 pr-3">Status</th><th className="py-2 pr-3">Last login</th><th className="py-2">Action</th></tr></thead><tbody>
          {items.length===0 ? <tr><td className="py-6 text-muted-foreground" colSpan={5}>No users found.</td></tr> : items.map((u:any)=> (
            <tr key={u.id} className="border-b"><td className="py-2 pr-3">{u.firstName} {u.lastName}</td><td className="py-2 pr-3">{u.email}</td><td className="py-2 pr-3"><Badge variant={u.status==="ACTIVE"?"success":u.status==="LOCKED"?"warning":"secondary"}>{u.status}</Badge></td><td className="py-2 pr-3">{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : "-"}</td><td className="py-2"><Link className="underline" href={`/users/${u.id}`}>View</Link></td></tr>
          ))}
        </tbody></table></div>
        <p className="text-xs text-muted-foreground">Total: {meta.total ?? items.length} · Page {meta.page ?? 1}/{meta.totalPages ?? 1}</p>
      </CardContent></Card>
    </AdminShell>
  );
}
