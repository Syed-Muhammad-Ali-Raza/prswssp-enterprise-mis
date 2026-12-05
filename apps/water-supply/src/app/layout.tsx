import type { Metadata } from "next";
import { ApiQueryProvider } from "@prswssp/api-client/react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Water Supply Management | PRSWSSP MIS",
  description: "Plan, register, and monitor rural water supply schemes, assets, connections, and maintenance.",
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
