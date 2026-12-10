import { AdminShell } from "@/components/admin-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@prswssp/ui";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { serverEnv } from "@/lib/server-env";

export const dynamic = "force-dynamic";

async function createUserAction(formData: FormData) {
  "use server";
  const cookieStore = await cookies();
  const cookie = cookieStore.getAll().map((c) => `${c.name}=${c.value}`).join("; ");
  const csrf = cookieStore.get("prswssp_csrf")?.value ?? "";
  const body = { email: String(formData.get("email")||""), firstName: String(formData.get("firstName")||""), lastName: String(formData.get("lastName")||""), username: String(formData.get("username")||"") || null };
  const res = await fetch(new URL("/api/v1/admin/users", serverEnv.apiInternalUrl), { method: "POST", headers: { "content-type": "application/json", cookie, "x-csrf-token": csrf, "x-requested-with": "XMLHttpRequest" }, body: JSON.stringify(body), cache: "no-store" });
  if (!res.ok) throw new Error((await res.text()) || "Failed");
  const data = await res.json(); const id = data?.data?.user?.id ?? data?.user?.id ?? data?.data?.id ?? data?.id;
  redirect(id ? `/users/${id}` : "/users");
}

export default async function NewUserPage() {
  return (
    <AdminShell title="Invite user" description="Creates an INVITED user and triggers reset/invite token (no password shown).">
      <Card><CardHeader><CardTitle>New user</CardTitle></CardHeader><CardContent>
        <form action={createUserAction} className="grid gap-3 max-w-xl">
          <label className="text-sm">Email<input name="email" type="email" required className="mt-1 h-9 w-full rounded-md border px-3" /></label>
          <label className="text-sm">First name<input name="firstName" required className="mt-1 h-9 w-full rounded-md border px-3" /></label>
          <label className="text-sm">Last name<input name="lastName" required className="mt-1 h-9 w-full rounded-md border px-3" /></label>
          <label className="text-sm">Username (optional)<input name="username" className="mt-1 h-9 w-full rounded-md border px-3" /></label>
          <button className="h-9 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground w-fit" type="submit">Create / invite</button>
        </form>
      </CardContent></Card>
    </AdminShell>
  );
}
