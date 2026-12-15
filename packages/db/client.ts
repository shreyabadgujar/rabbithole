import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema.js";

const globalForDb = globalThis as unknown as {
  __rabbitholePool?: Pool;
  __rabbitholeDb?: NodePgDatabase<typeof schema>;
};

export function getDatabaseUrl(): string {
  return (
    process.env.DATABASE_URL ??
    "postgresql://rabbithole:rabbithole@localhost:5432/rabbithole"
  );
}

export function getPool(): Pool {
  if (!globalForDb.__rabbitholePool) {
    globalForDb.__rabbitholePool = new Pool({
      connectionString: getDatabaseUrl(),
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  }
  return globalForDb.__rabbitholePool;
}

export function getDb(): NodePgDatabase<typeof schema> {
  if (!globalForDb.__rabbitholeDb) {
    globalForDb.__rabbitholeDb = drizzle(getPool(), { schema });
  }
  return globalForDb.__rabbitholeDb;
}

export type RabbitholeDb = NodePgDatabase<typeof schema>;
