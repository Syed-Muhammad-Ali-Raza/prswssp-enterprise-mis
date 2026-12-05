import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    status: "ok",
    service: "water-supply",
    timestamp: new Date().toISOString(),
  });
}
