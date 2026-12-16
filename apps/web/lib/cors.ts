import { NextResponse } from "next/server";

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, x-api-key, X-Rabbithole-Key",
  "Access-Control-Allow-Private-Network": "true",
  "Access-Control-Max-Age": "86400",
};

export function withCors(response: NextResponse): NextResponse {
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    response.headers.set(key, value);
  }
  return response;
}

export function corsPreflightResponse(): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: CORS_HEADERS,
  });
}

export function verifyApiKey(request: Request): boolean {
  const configuredKey = process.env.RABBITHOLE_API_KEY?.trim();
  if (!configuredKey) return true;

  const authHeader = request.headers.get("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : null;
  const apiKeyHeader = request.headers.get("x-api-key")?.trim() ?? null;
  const legacyHeader = request.headers.get("x-rabbithole-key")?.trim() ?? null;

  return (
    bearerToken === configuredKey ||
    apiKeyHeader === configuredKey ||
    legacyHeader === configuredKey
  );
}
