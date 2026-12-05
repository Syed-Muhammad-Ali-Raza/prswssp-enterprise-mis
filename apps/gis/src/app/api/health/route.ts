import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    status: "ok",
    service: "gis",
    timestamp: new Date().toISOString(),
  });
}
