import { z } from "zod";
import { MAX_EXTRACTED_TEXT_CHARS, MAX_TABS_PER_SWEEP } from "./constants.js";

export const SpiralStatusSchema = z.enum([
  "pending",
  "synthesizing",
  "completed",
  "failed",
]);

export type SpiralStatus = z.infer<typeof SpiralStatusSchema>;

export const IngestTabSchema = z.object({
  url: z
    .string()
    .url()
    .refine(
      (val) => val.startsWith("http://") || val.startsWith("https://"),
      "Only HTTP and HTTPS URLs are supported"
    ),
  title: z.string().trim().min(1).max(1000),
  favIconUrl: z.string().max(2048).nullable().optional(),
  extractedText: z.string().trim().max(MAX_EXTRACTED_TEXT_CHARS),
  excerpt: z.string().trim().max(2000).nullable().optional(),
  byline: z.string().trim().max(500).nullable().optional(),
  siteName: z.string().trim().max(500).nullable().optional(),
  wordCount: z.number().int().min(0).max(500_000).default(0),
  pinned: z.boolean().default(false),
  tabIndex: z.number().int().min(0),
});

export type IngestTabInput = z.infer<typeof IngestTabSchema>;

export const IngestSpiralRequestSchema = z.object({
  source: z.enum(["extension", "manual"]).default("extension"),
  windowId: z.number().int().optional(),
  sweptAt: z.string().datetime().optional(),
  tabs: z.array(IngestTabSchema).min(1).max(MAX_TABS_PER_SWEEP),
});

export type IngestSpiralRequest = z.infer<typeof IngestSpiralRequestSchema>;

export const IngestSpiralResponseSchema = z.object({
  spiralId: z.string().uuid(),
  status: SpiralStatusSchema,
  tabCount: z.number().int().min(1),
  createdAt: z.string().datetime(),
});

export type IngestSpiralResponse = z.infer<typeof IngestSpiralResponseSchema>;

export const KeyTakeawaySchema = z.object({
  point: z.string().min(1),
  citations: z.array(z.number().int().min(1)).default([]),
});

export type KeyTakeaway = z.infer<typeof KeyTakeawaySchema>;

export const ClusterBriefSchema = z.object({
  clusterTitle: z.string().min(1),
  tldr: z.string().min(1),
  keyTakeaways: z.array(KeyTakeawaySchema).min(1),
  contradictionsOrNuance: z.string().nullable(),
  estimatedMinutesSaved: z.number().int().min(0),
});

export type ClusterBrief = z.infer<typeof ClusterBriefSchema>;

export interface SpiralTabDto {
  id: string;
  spiralId: string;
  clusterId: string | null;
  tabIndex: number;
  url: string;
  domain: string;
  title: string;
  favIconUrl: string | null;
  excerpt: string | null;
  byline: string | null;
  siteName: string | null;
  wordCount: number;
  createdAt: string;
}

export interface SpiralClusterDto {
  id: string;
  spiralId: string;
  clusterIndex: number;
  clusterTitle: string;
  tldr: string;
  keyTakeaways: KeyTakeaway[];
  contradictionsOrNuance: string | null;
  estimatedMinutesSaved: number;
  createdAt: string;
  tabs: SpiralTabDto[];
}

export interface SpiralDto {
  id: string;
  title: string | null;
  status: SpiralStatus;
  source: string;
  tabCount: number;
  estimatedMinutesSaved: number;
  errorMessage: string | null;
  sweptAt: string;
  completedAt: string | null;
  createdAt: string;
  clusters: SpiralClusterDto[];
  tabs: SpiralTabDto[];
}

export interface SpiralsListResponse {
  spirals: SpiralDto[];
}

export const SearchRequestSchema = z.object({
  query: z.string().trim().min(1).max(2000),
  limit: z.number().int().min(1).max(20).default(8),
});

export type SearchRequest = z.infer<typeof SearchRequestSchema>;

export interface SearchSourceDto {
  citationIndex: number;
  tabId: string;
  spiralId: string;
  title: string;
  url: string;
  domain: string;
  favIconUrl: string | null;
  excerpt: string | null;
  similarity: number;
}

export interface SearchResponseDto {
  answer: string;
  sources: SearchSourceDto[];
}

export interface SynthesizeSpiralJobPayload {
  spiralId: string;
  requestedAt: string;
}
