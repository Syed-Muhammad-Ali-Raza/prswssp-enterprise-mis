import { getSession, requireSession } from "@prswssp/auth/server";

import { env } from "./env";

const options = {
  apiBaseUrl: process.env.API_INTERNAL_URL ?? env.NEXT_PUBLIC_API_URL,
  loginUrl: env.NEXT_PUBLIC_AUTH_LOGIN_URL,
  returnTo: env.NEXT_PUBLIC_APP_URL,
};

export async function getServerSession() {
  return getSession(options);
}

export async function requireServerSession() {
  return requireSession(options);
}

// Convenience aliases used by page components.
export { getServerSession as getSession, requireServerSession as requireSession };
