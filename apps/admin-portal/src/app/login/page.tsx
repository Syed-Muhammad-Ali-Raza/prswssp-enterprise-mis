import { validateReturnTo } from "@prswssp/auth";
import { getSession } from "@prswssp/auth/server";
import { redirect } from "next/navigation";

import { serverEnv } from "@/lib/server-env";

import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string | string[] }>;
}) {
  const session = await getSession({ apiBaseUrl: serverEnv.apiInternalUrl });

  const params = await searchParams;
  const requested = Array.isArray(params.returnTo)
    ? params.returnTo[0]
    : params.returnTo;
  const returnTo = validateReturnTo(
    requested,
    serverEnv.allowedRedirectOrigins,
    "/",
  );

  if (session) {
    redirect(returnTo);
  }

  return <LoginForm returnTo={returnTo} />;
}
