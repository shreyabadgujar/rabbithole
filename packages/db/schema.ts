import { relations } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  vector,
} from "drizzle-orm/pg-core";
import { EMBEDDING_DIMENSIONS, type KeyTakeaway } from "@rabbithole/shared";

export const spiralStatusEnum = pgEnum("spiral_status", [
  "pending",
  "synthesizing",
  "completed",
  "failed",
]);

/**
 * Sweep sessions captured from the Chrome Extension (or manual ingest).
 */
export const spirals = pgTable(
  "spirals",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title"),
    status: spiralStatusEnum("status").notNull().default("synthesizing"),
    source: text("source").notNull().default("extension"),
    tabCount: integer("tab_count").notNull(),
    estimatedMinutesSaved: integer("estimated_minutes_saved")
      .notNull()
      .default(0),
    errorMessage: text("error_message"),
    sweptAt: timestamp("swept_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("spirals_swept_at_idx").on(table.sweptAt)]
);

/**
 * Auto-grouped topic clusters & structured Research Briefs within a spiral.
 */
export const clusters = pgTable(
  "clusters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    spiralId: uuid("spiral_id")
      .notNull()
      .references(() => spirals.id, { onDelete: "cascade" }),
    clusterIndex: integer("cluster_index").notNull(),
    clusterTitle: text("cluster_title").notNull(),
    tldr: text("tldr").notNull(),
    keyTakeaways: jsonb("key_takeaways")
      .$type<KeyTakeaway[]>()
      .notNull()
      .default([]),
    contradictionsOrNuance: text("contradictions_or_nuance"),
    estimatedMinutesSaved: integer("estimated_minutes_saved")
      .notNull()
      .default(0),
    centroidEmbedding: vector("centroid_embedding", {
      dimensions: EMBEDDING_DIMENSIONS,
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("clusters_spiral_id_idx").on(table.spiralId),
    index("clusters_centroid_hnsw_idx").using(
      "hnsw",
      table.centroidEmbedding.op("vector_cosine_ops")
    ),
  ]
);

/**
 * Individual browser tabs swept and cleaned via @mozilla/readability.
 */
export const tabs = pgTable(
  "tabs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    spiralId: uuid("spiral_id")
      .notNull()
      .references(() => spirals.id, { onDelete: "cascade" }),
    clusterId: uuid("cluster_id").references(() => clusters.id, {
      onDelete: "set null",
    }),
    tabIndex: integer("tab_index").notNull(),
    url: text("url").notNull(),
    domain: text("domain").notNull(),
    title: text("title").notNull(),
    favIconUrl: text("fav_icon_url"),
    excerpt: text("excerpt"),
    byline: text("byline"),
    siteName: text("site_name"),
    extractedText: text("extracted_text").notNull(),
    wordCount: integer("word_count").notNull().default(0),
    embedding: vector("embedding", { dimensions: EMBEDDING_DIMENSIONS }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("tabs_spiral_id_idx").on(table.spiralId),
    index("tabs_cluster_id_idx").on(table.clusterId),
    index("tabs_embedding_hnsw_idx").using(
      "hnsw",
      table.embedding.op("vector_cosine_ops")
    ),
  ]
);

/**
 * Cross-tab semantic similarity edges powering the @xyflow/react Warren graph.
 */
export const tabRelations = pgTable(
  "tab_relations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sourceTabId: uuid("source_tab_id")
      .notNull()
      .references(() => tabs.id, { onDelete: "cascade" }),
    targetTabId: uuid("target_tab_id")
      .notNull()
      .references(() => tabs.id, { onDelete: "cascade" }),
    similarity: real("similarity").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("tab_relations_pair_idx").on(
      table.sourceTabId,
      table.targetTabId
    ),
  ]
);

export const spiralsRelations = relations(spirals, ({ many }) => ({
  clusters: many(clusters),
  tabs: many(tabs),
}));

export const clustersRelations = relations(clusters, ({ one, many }) => ({
  spiral: one(spirals, {
    fields: [clusters.spiralId],
    references: [spirals.id],
  }),
  tabs: many(tabs),
}));

export const tabsRelations = relations(tabs, ({ one, many }) => ({
  spiral: one(spirals, {
    fields: [tabs.spiralId],
    references: [spirals.id],
  }),
  cluster: one(clusters, {
    fields: [tabs.clusterId],
    references: [clusters.id],
  }),
  outgoingRelations: many(tabRelations, { relationName: "sourceTab" }),
  incomingRelations: many(tabRelations, { relationName: "targetTab" }),
}));

export const tabRelationsRelations = relations(tabRelations, ({ one }) => ({
  sourceTab: one(tabs, {
    fields: [tabRelations.sourceTabId],
    references: [tabs.id],
    relationName: "sourceTab",
  }),
  targetTab: one(tabs, {
    fields: [tabRelations.targetTabId],
    references: [tabs.id],
    relationName: "targetTab",
  }),
}));

export type SpiralRow = typeof spirals.$inferSelect;
export type NewSpiralRow = typeof spirals.$inferInsert;
export type ClusterRow = typeof clusters.$inferSelect;
export type NewClusterRow = typeof clusters.$inferInsert;
export type TabRow = typeof tabs.$inferSelect;
export type NewTabRow = typeof tabs.$inferInsert;
export type TabRelationRow = typeof tabRelations.$inferSelect;
