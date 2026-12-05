import type { Metadata } from "next";
import { ApiQueryProvider } from "@prswssp/api-client/react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Project Monitoring and Reporting | PRSWSSP MIS",
  description: "Track milestones, physical and financial progress, field inspections, KPIs, and reports.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <ApiQueryProvider>{children}</ApiQueryProvider>
      </body>
    </html>
  );
}
