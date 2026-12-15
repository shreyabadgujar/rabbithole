import { migrate } from "drizzle-orm/node-postgres/migrator";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getDb, getPool } from "./client.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  const pool = getPool();
  const db = getDb();

  await pool.query("CREATE EXTENSION IF NOT EXISTS vector;");
  await migrate(db, {
    migrationsFolder: path.join(__dirname, "drizzle"),
  });

  console.log("Database migrations applied successfully.");
  await pool.end();
}

main().catch((err) => {
  console.error("Failed to run migrations:", err);
  process.exit(1);
});
