import { NextResponse } from "next/server";
import { eq, getDb, spirals } from "@rabbithole/db";
import { z } from "zod";
import { enqueueSynthesizeSpiralJob } from "@/lib/queue";

const ParamsSchema = z.object({
  id: z.string().uuid(),
});

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const rawParams = await context.params;
  const parsed = ParamsSchema.safeParse(rawParams);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid spiral ID" }, { status: 400 });
  }

  const spiralId = parsed.data.id;
  const db = getDb();

  try {
    const [updated] = await db
      .update(spirals)
      .set({
        status: "synthesizing",
        errorMessage: null,
        updatedAt: new Date(),
      })
      .where(eq(spirals.id, spiralId))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Spiral not found" }, { status: 404 });
    }

    const queueResult = await enqueueSynthesizeSpiralJob(spiralId, {
      forceRequeue: true,
    });

    if (!queueResult.enqueued) {
      return NextResponse.json(
        {
          error: `Spiral reset, but failed to enqueue job: ${queueResult.error ?? "Redis unavailable"}`,
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        spiralId: updated.id,
        status: updated.status,
      },
      { status: 202 }
    );
  } catch (error) {
    console.error(`[POST /api/spirals/${spiralId}/retry] Error:`, error);
    return NextResponse.json(
      { error: "Failed to retry synthesis" },
      { status: 500 }
    );
  }
}
