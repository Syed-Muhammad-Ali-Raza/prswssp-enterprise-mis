import type { Metadata } from "next";
import { ApiQueryProvider } from "@prswssp/api-client/react";
import { SessionProvider } from "@prswssp/auth/react";

import { getSession } from "@/lib/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "Project Monitoring and Reporting | PRSWSSP MIS",
  description:
    "Track milestones, physical and financial progress, field inspections, KPIs, and reports.",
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
