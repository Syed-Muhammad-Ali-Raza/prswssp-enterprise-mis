import type { Metadata } from "next";
import { ApiQueryProvider } from "@prswssp/api-client/react";
import { SessionProvider } from "@prswssp/auth/react";

import { getSession } from "@/lib/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "Village and Community Management | PRSWSSP MIS",
  description:
    "Maintain canonical villages, households, community organizations, participation, and beneficiaries.",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await getSession();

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
