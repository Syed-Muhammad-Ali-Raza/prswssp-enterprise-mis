import { getSession as baseGetSession, requireSession as baseRequireSession } from "@prswssp/auth/server";

import { env } from "./env";

const loginUrl =
  process.env.NEXT_PUBLIC_AUTH_LOGIN_URL ?? "http://localhost:3000/login";

export function getSession() {
  return baseGetSession({ loginUrl, returnTo: env.NEXT_PUBLIC_APP_URL });
}

export function requireSession(returnTo: string = env.NEXT_PUBLIC_APP_URL) {
  return baseRequireSession({ loginUrl, returnTo });
}
