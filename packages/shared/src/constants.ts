export const QUEUE_NAMES = {
  SYNTHESIZE_SPIRAL: "synthesize-spiral",
} as const;

export const JOB_NAMES = {
  SYNTHESIZE_SPIRAL: "synthesize-spiral",
} as const;

/**
 * Unified embedding dimension across Gemini (gemini-embedding-001 with outputDimensionality: 768)
 * and OpenAI (text-embedding-3-small with dimensions: 768).
 */
export const EMBEDDING_DIMENSIONS = 768 as const;

export const DEFAULT_API_BASE_URL = "http://localhost:3000" as const;

export const MAX_EXTRACTED_TEXT_CHARS = 100_000 as const;
export const MAX_TABS_PER_SWEEP = 200 as const;

export const IGNORED_URL_PROTOCOLS = [
  "chrome:",
  "chrome-extension:",
  "edge:",
  "about:",
  "devtools:",
  "view-source:",
  "data:",
  "javascript:",
  "file:",
] as const;

export function isSweepableUrl(rawUrl: string | undefined | null): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function extractDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, "");
  } catch {
    return "unknown";
  }
}
