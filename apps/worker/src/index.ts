import * as http from "node:http";
import { Queue, Worker, type Job } from "bullmq";
import IORedis from "ioredis";
import {
  asc,
  clusters,
  eq,
  getDb,
  inArray,
  spirals,
  tabs,
  type TabRow,
} from "@rabbithole/db";
import {
  EMBEDDING_DIMENSIONS,
  JOB_NAMES,
  QUEUE_NAMES,
  type ClusterBrief,
  type SynthesizeSpiralJobPayload,
} from "@rabbithole/shared";
import {
  buildEmbeddingInput,
  createAiProviderFromEnv,
  loadRootEnv,
} from "./ai.js";
import { clusterByCosineSimilarity } from "./clustering.js";

loadRootEnv();

const port = Number(process.env.PORT) || 10000;
const healthServer = http.createServer((_request, response) => {
  response.writeHead(200, { "Content-Type": "application/json" });
  response.end(JSON.stringify({ status: "ok", service: "rabbithole-worker" }));
});
healthServer.listen(port, "0.0.0.0");

const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";
const connection = new IORedis(redisUrl, {
  maxRetriesPerRequest: null,
});

connection.on("error", (err) => {
  console.warn("[worker] Redis connection warning:", err.message);
});

const recoveryQueue = new Queue<SynthesizeSpiralJobPayload>(
  QUEUE_NAMES.SYNTHESIZE_SPIRAL,
  {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: "exponential",
        delay: 5_000,
      },
      removeOnComplete: 200,
      removeOnFail: 200,
    },
  }
);

recoveryQueue.on("error", (err) => {
  console.warn("[worker] BullMQ queue warning:", err.message);
});

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildSpiralTitle(clusterTitles: string[]): string | null {
  if (clusterTitles.length === 0) return null;
  if (clusterTitles.length === 1) return clusterTitles[0] ?? null;
  if (clusterTitles.length === 2) {
    return `${clusterTitles[0]} & ${clusterTitles[1]}`;
  }
  return `${clusterTitles[0]} & ${clusterTitles.length - 1} more topics`;
}

async function processSynthesizeJob(
  job: Job<SynthesizeSpiralJobPayload>
): Promise<void> {
  const { spiralId } = job.data;
  const db = getDb();

  console.log(`[worker] Processing synthesize-spiral job for spiral ${spiralId}`);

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
    throw new Error(
      "No AI API key configured. Set GEMINI_API_KEY (primary) or OPENAI_API_KEY (fallback) in .env."
    );
  }

  await db
    .update(spirals)
    .set({
      status: "synthesizing",
      errorMessage: null,
      updatedAt: new Date(),
    })
    .where(eq(spirals.id, spiralId));

  try {
    console.log(
      `[worker] Preparing embeddings for ${tabRows.length} tab(s) using ${provider.name} (title + first 1,500 chars)...`
    );

    const embeddedTabs: Array<{ item: TabRow; embedding: number[] }> = [];

    for (let i = 0; i < tabRows.length; i++) {
      const tab = tabRows[i]!;
      let embedding = tab.embedding;

      if (!embedding || embedding.length !== EMBEDDING_DIMENSIONS) {
        const input = buildEmbeddingInput(tab.title, tab.extractedText);
        embedding = await provider.embedText(input);
        await db
          .update(tabs)
          .set({ embedding })
          .where(eq(tabs.id, tab.id));

        if (i < tabRows.length - 1) {
          await sleep(350);
        }
      }

      embeddedTabs.push({ item: tab, embedding });
    }

  const grouped = clusterByCosineSimilarity(embeddedTabs, 0.58);
    console.log(
      `[worker] Grouped ${tabRows.length} tabs into ${grouped.length} topic cluster(s).`
    );

    const synthesizedClusters: Array<{
      clusterIndex: number;
      group: { items: TabRow[]; centroid: number[] };
      brief: ClusterBrief;
    }> = [];
    for (let clusterIndex = 0; clusterIndex < grouped.length; clusterIndex++) {
      const group = grouped[clusterIndex]!;
      const brief = await provider.synthesizeClusterBrief(
        group.items.map((t) => ({
          tabIndex: t.tabIndex,
          title: t.title,
          url: t.url,
          domain: t.domain,
          extractedText: t.extractedText,
          wordCount: t.wordCount,
        }))
      );
      synthesizedClusters.push({
        clusterIndex,
        group,
        brief,
      });

      if (clusterIndex < grouped.length - 1) {
        await sleep(500);
      }
    }

    const totalMinutesSaved = synthesizedClusters.reduce(
      (sum, entry) => sum + entry.brief.estimatedMinutesSaved,
      0
    );
    const spiralTitle = buildSpiralTitle(
      synthesizedClusters.map((entry) => entry.brief.clusterTitle)
    );

    await db.transaction(async (tx) => {
      await tx.delete(clusters).where(eq(clusters.spiralId, spiralId));

      for (const { clusterIndex, group, brief } of synthesizedClusters) {
        const [insertedCluster] = await tx
          .insert(clusters)
          .values({
            spiralId,
            clusterIndex,
            clusterTitle: brief.clusterTitle,
            tldr: brief.tldr,
            keyTakeaways: brief.keyTakeaways,
            contradictionsOrNuance: brief.contradictionsOrNuance,
            estimatedMinutesSaved: brief.estimatedMinutesSaved,
            centroidEmbedding: group.centroid,
          })
          .returning();

        if (insertedCluster) {
          const tabIds = group.items.map((t) => t.id);
          await tx
            .update(tabs)
            .set({ clusterId: insertedCluster.id })
            .where(inArray(tabs.id, tabIds));
        }
      }

      await tx
        .update(spirals)
        .set({
          title: spiralTitle,
          status: "completed",
          estimatedMinutesSaved: totalMinutesSaved,
          errorMessage: null,
          completedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(spirals.id, spiralId));
    });

    console.log(
      `[worker] Completed spiral ${spiralId}: ${synthesizedClusters.length} cluster(s), ${totalMinutesSaved} min saved.`
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Synthesis failed";
    console.error(`[worker] Failed spiral ${spiralId}:`, message);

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

async function recoverPendingAndFailedSpirals(): Promise<void> {
  const db = getDb();

  try {
    const recoverableSpirals = await db
      .select({ id: spirals.id, status: spirals.status })
      .from(spirals)
      .where(inArray(spirals.status, ["synthesizing", "pending", "failed"]));

    if (recoverableSpirals.length === 0) return;

    console.log(
      `[worker] Startup recovery found ${recoverableSpirals.length} pending/synthesizing/failed spiral(s). Checking queue...`
    );

    for (const spiral of recoverableSpirals) {
      const baseJobId = `spiral-${spiral.id}`;
      const existing = await recoveryQueue.getJob(baseJobId);
      if (existing) {
        const state = await existing.getState();
        if (
          state === "active" ||
          state === "waiting" ||
          state === "delayed" ||
          state === "prioritized"
        ) {
          continue;
        }
        await existing.remove().catch(() => undefined);
      }

      await db
        .update(spirals)
        .set({
          status: "synthesizing",
          errorMessage: null,
          updatedAt: new Date(),
        })
        .where(eq(spirals.id, spiral.id));

      await recoveryQueue.add(
        JOB_NAMES.SYNTHESIZE_SPIRAL,
        {
          spiralId: spiral.id,
          requestedAt: new Date().toISOString(),
        },
        {
          jobId: baseJobId,
        }
      );
      console.log(
        `[worker] Re-queued ${spiral.status} spiral ${spiral.id}`
      );
    }
  } catch (error) {
    console.error(
      "[worker] Startup recovery check failed:",
      error instanceof Error ? error.message : error
    );
  }
}

const worker = new Worker<SynthesizeSpiralJobPayload>(
  QUEUE_NAMES.SYNTHESIZE_SPIRAL,
  processSynthesizeJob,
  {
    connection,
    concurrency: 1,
    limiter: {
      max: 4,
      duration: 60_000,
    },
  }
);

worker.on("ready", () => {
  console.log(
    `[worker] Listening on queue "${QUEUE_NAMES.SYNTHESIZE_SPIRAL}" (${redisUrl})`
  );
  void recoverPendingAndFailedSpirals();
});

worker.on("failed", (job, err) => {
  console.error(`[worker] Job ${job?.id ?? "unknown"} failed:`, err.message);
});

async function shutdown() {
  await worker.close();
  await recoveryQueue.close();
  await connection.quit();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
