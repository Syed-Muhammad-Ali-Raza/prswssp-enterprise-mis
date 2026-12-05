import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    status: "ok",
    service: "finance-procurement",
    timestamp: new Date().toISOString(),
  });
}
