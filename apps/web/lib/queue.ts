import { Queue } from "bullmq";
import IORedis from "ioredis";
import {
  JOB_NAMES,
  QUEUE_NAMES,
  type SynthesizeSpiralJobPayload,
} from "@rabbithole/shared";

const globalForQueue = globalThis as unknown as {
  __rabbitholeRedis?: IORedis;
  __rabbitholeQueue?: Queue<SynthesizeSpiralJobPayload>;
};

function getRedisUrl(): string {
  return process.env.REDIS_URL ?? "redis://localhost:6379";
}

function getRedisConnection(): IORedis {
  if (!globalForQueue.__rabbitholeRedis) {
    const client = new IORedis(getRedisUrl(), {
      maxRetriesPerRequest: null,
      enableOfflineQueue: false,
      connectTimeout: 2_500,
      lazyConnect: true,
    });
    client.on("error", (err) => {
      console.warn("[rabbithole/web] Redis connection warning:", err.message);
    });
    globalForQueue.__rabbitholeRedis = client;
  }
  return globalForQueue.__rabbitholeRedis;
}

export function getSynthesizeQueue(): Queue<SynthesizeSpiralJobPayload> {
  if (!globalForQueue.__rabbitholeQueue) {
    const queue = new Queue<SynthesizeSpiralJobPayload>(
      QUEUE_NAMES.SYNTHESIZE_SPIRAL,
      {
        connection: getRedisConnection(),
        defaultJobOptions: {
          attempts: 3,
          backoff: {
            type: "exponential",
            delay: 2_000,
          },
          removeOnComplete: 200,
          removeOnFail: 200,
        },
      }
    );
    queue.on("error", (err) => {
      console.warn("[rabbithole/web] BullMQ queue warning:", err.message);
    });
    globalForQueue.__rabbitholeQueue = queue;
  }
  return globalForQueue.__rabbitholeQueue;
}

export async function enqueueSynthesizeSpiralJob(
  spiralId: string
): Promise<{ enqueued: boolean; error?: string }> {
  const redis = getRedisConnection();
  const queue = getSynthesizeQueue();

  try {
    if (redis.status === "wait") {
      await redis.connect();
    }

    await Promise.race([
      queue.add(
        JOB_NAMES.SYNTHESIZE_SPIRAL,
        {
          spiralId,
          requestedAt: new Date().toISOString(),
        },
        {
          jobId: `spiral-${spiralId}`,
        }
      ),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("Redis enqueue timed out")), 3_000)
      ),
    ]);

    return { enqueued: true };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown BullMQ error";
    console.error("[rabbithole/web] Failed to enqueue synthesize-spiral job:", message);
    return { enqueued: false, error: message };
  }
}
