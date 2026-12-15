import { NextResponse } from "next/server";
import type { SpiralsListResponse } from "@rabbithole/shared";
import { fetchAllSpirals } from "@/lib/spirals";
import { corsPreflightResponse, withCors } from "@/lib/cors";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return corsPreflightResponse();
}

export async function GET() {
  try {
    const spiralsList = await fetchAllSpirals();
    const responseBody: SpiralsListResponse = {
      spirals: spiralsList,
    };
    return withCors(NextResponse.json(responseBody));
  } catch (error) {
    console.error("[GET /api/spirals] Error:", error);
    return withCors(
      NextResponse.json(
        { error: "Failed to load spirals" },
        { status: 500 }
      )
    );
  }
}
