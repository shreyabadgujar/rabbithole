import { NextResponse } from "next/server";
import { getPool } from "@rabbithole/db";
import { corsPreflightResponse, withCors } from "@/lib/cors";

export async function OPTIONS() {
  return corsPreflightResponse();
}

export async function GET() {
  try {
    await getPool().query("SELECT 1");
    return withCors(
      NextResponse.json({
        ok: true,
        database: "connected",
        timestamp: new Date().toISOString(),
      })
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Database connection failed";
    return withCors(
      NextResponse.json(
        { ok: false, database: "disconnected", error: message },
        { status: 503 }
      )
    );
  }
}
