import { NextResponse } from "next/server";
import { getDb, spirals, tabs } from "@rabbithole/db";
import {
  extractDomain,
  IngestSpiralRequestSchema,
  type IngestSpiralResponse,
} from "@rabbithole/shared";
import { corsPreflightResponse, verifyApiKey, withCors } from "@/lib/cors";
import { enqueueSynthesizeSpiralJob } from "@/lib/queue";

export async function OPTIONS() {
  return corsPreflightResponse();
}

export async function POST(request: Request) {
  if (!verifyApiKey(request)) {
    return withCors(
      NextResponse.json(
        { error: "Unauthorized: invalid or missing API token" },
        { status: 401 }
      )
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return withCors(
      NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 })
    );
  }

  const parsed = IngestSpiralRequestSchema.safeParse(body);
  if (!parsed.success) {
    return withCors(
      NextResponse.json(
        {
          error: "Validation failed",
          issues: parsed.error.flatten(),
        },
        { status: 400 }
      )
    );
  }

  const payload = parsed.data;
  const sweptAt = payload.sweptAt ? new Date(payload.sweptAt) : new Date();
  const db = getDb();

  try {
    const createdSpiral = await db.transaction(async (tx) => {
      const [insertedSpiral] = await tx
        .insert(spirals)
        .values({
          source: payload.source,
          status: "synthesizing",
          tabCount: payload.tabs.length,
          sweptAt,
        })
        .returning();

      if (!insertedSpiral) {
        throw new Error("Failed to insert spiral record");
      }

      await tx.insert(tabs).values(
        payload.tabs.map((tab) => ({
          spiralId: insertedSpiral.id,
          tabIndex: tab.tabIndex,
          url: tab.url,
          domain: extractDomain(tab.url),
          title: tab.title,
          favIconUrl: tab.favIconUrl ?? null,
          excerpt: tab.excerpt ?? null,
          byline: tab.byline ?? null,
          siteName: tab.siteName ?? null,
          extractedText: tab.extractedText || tab.title,
          wordCount: tab.wordCount,
        }))
      );

      return insertedSpiral;
    });

    const queueResult = await enqueueSynthesizeSpiralJob(createdSpiral.id);
    if (!queueResult.enqueued) {
      console.warn(
        `[POST /api/ingest] Spiral ${createdSpiral.id} persisted to Postgres, but BullMQ enqueue failed: ${queueResult.error}`
      );
    }

    const responseBody: IngestSpiralResponse = {
      spiralId: createdSpiral.id,
      status: createdSpiral.status,
      tabCount: createdSpiral.tabCount,
      createdAt: createdSpiral.createdAt.toISOString(),
    };

    return withCors(NextResponse.json(responseBody, { status: 202 }));
  } catch (error) {
    console.error("[POST /api/ingest] Error:", error);
    return withCors(
      NextResponse.json(
        { error: "Failed to persist spiral" },
        { status: 500 }
      )
    );
  }
}
