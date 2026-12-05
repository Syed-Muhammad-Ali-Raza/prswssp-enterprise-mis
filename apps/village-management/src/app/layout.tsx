import type { Metadata } from "next";
import { ApiQueryProvider } from "@prswssp/api-client/react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Village and Community Management | PRSWSSP MIS",
  description: "Maintain canonical villages, households, community organizations, participation, and beneficiaries.",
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
