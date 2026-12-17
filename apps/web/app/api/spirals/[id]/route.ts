import { NextResponse } from "next/server";
import { eq, getDb, spirals, clusters, tabs } from "@rabbithole/db";
import { z } from "zod";

const ParamsSchema = z.object({
  id: z.string().uuid(),
});

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const parsed = ParamsSchema.safeParse(await context.params);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid spiral ID" }, { status: 400 });
  }

  const id = parsed.data.id;

  try {
    const db = getDb();
    const deleted = await db.transaction(async (tx) => {
      const [spiral] = await tx
        .select({ id: spirals.id })
        .from(spirals)
        .where(eq(spirals.id, id))
        .limit(1);

      if (!spiral) return false;

      await tx.delete(tabs).where(eq(tabs.spiralId, id));
      await tx.delete(clusters).where(eq(clusters.spiralId, id));

      const [removed] = await tx
        .delete(spirals)
        .where(eq(spirals.id, id))
        .returning({ id: spirals.id });

      return Boolean(removed);
    });

    if (!deleted) {
      return NextResponse.json({ error: "Spiral not found" }, { status: 404 });
    }

    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    console.error(`[DELETE /api/spirals/${id}] Error:`, error);
    return NextResponse.json(
      { error: "Failed to delete spiral" },
      { status: 500 }
    );
  }
}
