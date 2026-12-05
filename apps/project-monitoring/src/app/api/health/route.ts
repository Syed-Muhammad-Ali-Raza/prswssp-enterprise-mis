import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    status: "ok",
    service: "project-monitoring",
    timestamp: new Date().toISOString(),
  });
}
