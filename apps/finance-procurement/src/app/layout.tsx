import type { Metadata } from "next";
import { ApiQueryProvider } from "@prswssp/api-client/react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Finance and Procurement | PRSWSSP MIS",
  description: "Manage budgets, scheme allocations, expenditures, procurement, contractors, and contracts.",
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
