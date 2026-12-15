CREATE EXTENSION IF NOT EXISTS vector;
--> statement-breakpoint
DO $$ BEGIN
  CREATE TYPE "public"."spiral_status" AS ENUM('pending', 'synthesizing', 'completed', 'failed');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "spirals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text,
	"status" "spiral_status" DEFAULT 'synthesizing' NOT NULL,
	"source" text DEFAULT 'extension' NOT NULL,
	"tab_count" integer NOT NULL,
	"estimated_minutes_saved" integer DEFAULT 0 NOT NULL,
	"error_message" text,
	"swept_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "clusters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"spiral_id" uuid NOT NULL,
	"cluster_index" integer NOT NULL,
	"cluster_title" text NOT NULL,
	"tldr" text NOT NULL,
	"key_takeaways" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"contradictions_or_nuance" text,
	"estimated_minutes_saved" integer DEFAULT 0 NOT NULL,
	"centroid_embedding" vector(768),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tabs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"spiral_id" uuid NOT NULL,
	"cluster_id" uuid,
	"tab_index" integer NOT NULL,
	"url" text NOT NULL,
	"domain" text NOT NULL,
	"title" text NOT NULL,
	"fav_icon_url" text,
	"excerpt" text,
	"byline" text,
	"site_name" text,
	"extracted_text" text NOT NULL,
	"word_count" integer DEFAULT 0 NOT NULL,
	"embedding" vector(768),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tab_relations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_tab_id" uuid NOT NULL,
	"target_tab_id" uuid NOT NULL,
	"similarity" real NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "clusters" ADD CONSTRAINT "clusters_spiral_id_spirals_id_fk" FOREIGN KEY ("spiral_id") REFERENCES "public"."spirals"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tabs" ADD CONSTRAINT "tabs_spiral_id_spirals_id_fk" FOREIGN KEY ("spiral_id") REFERENCES "public"."spirals"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tabs" ADD CONSTRAINT "tabs_cluster_id_clusters_id_fk" FOREIGN KEY ("cluster_id") REFERENCES "public"."clusters"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tab_relations" ADD CONSTRAINT "tab_relations_source_tab_id_tabs_id_fk" FOREIGN KEY ("source_tab_id") REFERENCES "public"."tabs"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "tab_relations" ADD CONSTRAINT "tab_relations_target_tab_id_tabs_id_fk" FOREIGN KEY ("target_tab_id") REFERENCES "public"."tabs"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "spirals_swept_at_idx" ON "spirals" USING btree ("swept_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "clusters_spiral_id_idx" ON "clusters" USING btree ("spiral_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "clusters_centroid_hnsw_idx" ON "clusters" USING hnsw ("centroid_embedding" vector_cosine_ops);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tabs_spiral_id_idx" ON "tabs" USING btree ("spiral_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tabs_cluster_id_idx" ON "tabs" USING btree ("cluster_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tabs_embedding_hnsw_idx" ON "tabs" USING hnsw ("embedding" vector_cosine_ops);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "tab_relations_pair_idx" ON "tab_relations" USING btree ("source_tab_id","target_tab_id");
