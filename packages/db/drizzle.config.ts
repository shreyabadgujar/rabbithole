import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url:
      process.env.DATABASE_URL ??
      "postgresql://rabbithole:rabbithole@localhost:5432/rabbithole",
  },
  verbose: true,
  strict: true,
});
