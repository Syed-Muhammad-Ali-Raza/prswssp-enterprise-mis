import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    status: "ok",
    service: "village-management",
    timestamp: new Date().toISOString(),
  });
}
