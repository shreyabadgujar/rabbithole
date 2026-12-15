import { Worker, type Job } from "bullmq";
import IORedis from "ioredis";
import {
  asc,
  clusters,
  eq,
  getDb,
  spirals,
  tabs,
} from "@rabbithole/db";
import {
  QUEUE_NAMES,
  type SynthesizeSpiralJobPayload,
} from "@rabbithole/shared";
import { createAiProviderFromEnv } from "./ai/provider.js";
import { clusterByCosineSimilarity } from "./clustering.js";

const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";
const connection = new IORedis(redisUrl, {
  maxRetriesPerRequest: null,
});

async function processSynthesizeJob(
  job: Job<SynthesizeSpiralJobPayload>
): Promise<void> {
  const { spiralId } = job.data;
  const db = getDb();

  console.log(`[worker] Received synthesize-spiral job for spiral ${spiralId}`);

  const tabRows = await db
    .select()
    .from(tabs)
    .where(eq(tabs.spiralId, spiralId))
    .orderBy(asc(tabs.tabIndex));

  if (tabRows.length === 0) {
    await db
      .update(spirals)
      .set({
        status: "failed",
        errorMessage: "No tabs found for spiral",
        updatedAt: new Date(),
      })
      .where(eq(spirals.id, spiralId));
    return;
  }

  const provider = createAiProviderFromEnv();
  if (!provider) {
    console.warn(
      `[worker] No AI API key configured (AI_PROVIDER=${process.env.AI_PROVIDER ?? "gemini"}). Leaving spiral ${spiralId} in synthesizing state until Slice 2 AI key is configured.`
    );
    return;
  }

  await db
    .update(spirals)
    .set({ status: "synthesizing", updatedAt: new Date() })
    .where(eq(spirals.id, spiralId));

  try {
    const embeddedTabs = await Promise.all(
      tabRows.map(async (tab) => {
        const embedding = await provider.embedText(
          `${tab.title}\n\n${tab.extractedText}`
        );
        await db
          .update(tabs)
          .set({ embedding })
          .where(eq(tabs.id, tab.id));
        return { item: tab, embedding };
      })
    );

    const grouped = clusterByCosineSimilarity(embeddedTabs);
    let totalMinutesSaved = 0;

    for (let i = 0; i < grouped.length; i++) {
      const group = grouped[i]!;
      const brief = await provider.synthesizeClusterBrief(
        group.items.map((t) => ({
          tabIndex: t.tabIndex,
          title: t.title,
          url: t.url,
          domain: t.domain,
          extractedText: t.extractedText,
        }))
      );

      const [insertedCluster] = await db
        .insert(clusters)
        .values({
          spiralId,
          clusterIndex: i,
          clusterTitle: brief.clusterTitle,
          tldr: brief.tldr,
          keyTakeaways: brief.keyTakeaways,
          contradictionsOrNuance: brief.contradictionsOrNuance,
          estimatedMinutesSaved: brief.estimatedMinutesSaved,
          centroidEmbedding: group.centroid,
        })
        .returning();

      if (insertedCluster) {
        for (const tab of group.items) {
          await db
            .update(tabs)
            .set({ clusterId: insertedCluster.id })
            .where(eq(tabs.id, tab.id));
        }
      }

      totalMinutesSaved += brief.estimatedMinutesSaved;
    }

    await db
      .update(spirals)
      .set({
        status: "completed",
        estimatedMinutesSaved: totalMinutesSaved,
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(spirals.id, spiralId));

    console.log(
      `[worker] Synthesized spiral ${spiralId} into ${grouped.length} clusters.`
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Synthesis failed";
    await db
      .update(spirals)
      .set({
        status: "failed",
        errorMessage: message,
        updatedAt: new Date(),
      })
      .where(eq(spirals.id, spiralId));
    throw error;
  }
}

const worker = new Worker<SynthesizeSpiralJobPayload>(
  QUEUE_NAMES.SYNTHESIZE_SPIRAL,
  processSynthesizeJob,
  {
    connection,
    concurrency: 2,
  }
);

worker.on("ready", () => {
  console.log(
    `[worker] Listening on queue "${QUEUE_NAMES.SYNTHESIZE_SPIRAL}" (${redisUrl})`
  );
});

worker.on("failed", (job, err) => {
  console.error(`[worker] Job ${job?.id ?? "unknown"} failed:`, err.message);
});

async function shutdown() {
  await worker.close();
  await connection.quit();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
