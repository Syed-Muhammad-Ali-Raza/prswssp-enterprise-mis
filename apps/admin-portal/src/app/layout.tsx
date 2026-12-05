import type { Metadata } from "next";
import { ApiQueryProvider } from "@prswssp/api-client/react";
import { SessionProvider } from "@prswssp/auth/react";
import { getSession } from "@prswssp/auth/server";

import { serverEnv } from "@/lib/server-env";
import "./globals.css";

export const metadata: Metadata = {
  title: "Central Administration | PRSWSSP MIS",
  description:
    "Central administration portal for identity, access, hierarchy, configuration, and audit.",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await getSession({ apiBaseUrl: serverEnv.apiInternalUrl });

  return (
    <html lang="en">
      <body>
        <ApiQueryProvider>
          <SessionProvider initialSession={session}>{children}</SessionProvider>
        </ApiQueryProvider>
      </body>
    </html>
  );
}
