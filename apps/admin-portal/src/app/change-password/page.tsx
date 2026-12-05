import { validateReturnTo } from "@prswssp/auth";
import { requireSession } from "@prswssp/auth/server";

import { serverEnv } from "@/lib/server-env";

import { ChangePasswordForm } from "./change-password-form";

export const dynamic = "force-dynamic";

export default async function ChangePasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string | string[] }>;
}) {
  const session = await requireSession({
    apiBaseUrl: serverEnv.apiInternalUrl,
    loginUrl: "/login",
    returnTo: "/change-password",
  });

  const params = await searchParams;
  const requested = Array.isArray(params.returnTo)
    ? params.returnTo[0]
    : params.returnTo;
  const returnTo = validateReturnTo(
    requested,
    serverEnv.allowedRedirectOrigins,
    "/",
  );

  return (
    <ChangePasswordForm
      returnTo={returnTo}
      email={session.user.email}
      required={session.user.mustChangePassword}
    />
  );
}
