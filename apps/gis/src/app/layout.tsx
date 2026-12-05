import type { Metadata } from "next";
import { ApiQueryProvider } from "@prswssp/api-client/react";
import "./globals.css";

export const metadata: Metadata = {
  title: "GIS Infrastructure Mapping | PRSWSSP MIS",
  description: "Visualize villages, water supply, sanitation, and monitoring infrastructure on a map.",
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
