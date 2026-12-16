import fs from "node:fs";
import path from "node:path";
import { GoogleGenAI, Type, type Schema } from "@google/genai";
import {
  ClusterBriefSchema,
  EMBEDDING_DIMENSIONS,
  type ClusterBrief,
} from "@rabbithole/shared";

export const MAX_EMBED_CONTENT_CHARS = 1_500;
const MAX_SYNTHESIS_TAB_CHARS = 12_000;
const MAX_CLUSTER_PROMPT_CHARS = 72_000;
const WORDS_PER_MINUTE = 220;
const BRIEF_READ_MINUTES = 1;

export interface ClusterTabPromptInput {
  tabIndex: number;
  title: string;
  url: string;
  domain: string;
  extractedText: string;
  wordCount: number;
}

export interface AiProvider {
  readonly name: "gemini" | "openai";
  embedText(text: string): Promise<number[]>;
  synthesizeClusterBrief(
    tabs: ClusterTabPromptInput[]
  ): Promise<ClusterBrief>;
}

export function loadRootEnv(): void {
  const candidates = [
    path.resolve(process.cwd(), "../../.env"),
    path.resolve(process.cwd(), ".env"),
  ];
  for (const envPath of candidates) {
    if (fs.existsSync(envPath) && typeof process.loadEnvFile === "function") {
      try {
        process.loadEnvFile(envPath);
        return;
      } catch {
        // Ignore if already loaded or unreadable
      }
    }
  }
}

export function buildEmbeddingInput(title: string, extractedText: string): string {
  const cleanTitle = title.trim();
  const snippet = extractedText.trim().slice(0, MAX_EMBED_CONTENT_CHARS);
  return `${cleanTitle}\n\n${snippet}`.trim() || "Untitled web page";
}

function getErrorText(error: unknown): string {
  if (error instanceof Error) {
    const extra =
      "details" in error || "cause" in error
        ? JSON.stringify(error, Object.getOwnPropertyNames(error))
        : "";
    return `${error.message} ${extra}`;
  }
  try {
    return typeof error === "string" ? error : JSON.stringify(error);
  } catch {
    return String(error);
  }
}

function parseRetryDelayMs(error: unknown): number | null {
  const text = getErrorText(error);

  const jsonDelayMatch = text.match(/"retryDelay"\s*:\s*"([\d.]+)s"/i);
  if (jsonDelayMatch?.[1]) {
    const seconds = Number.parseFloat(jsonDelayMatch[1]);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(90_000, Math.ceil(seconds * 1_000) + 1_000);
    }
  }

  const proseDelayMatch = text.match(
    /retry\s+(?:in|after)\s+([\d.]+)\s*(?:s|sec|seconds)/i
  );
  if (proseDelayMatch?.[1]) {
    const seconds = Number.parseFloat(proseDelayMatch[1]);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(90_000, Math.ceil(seconds * 1_000) + 1_000);
    }
  }

  const msMatch = text.match(/retry\s+(?:in|after)\s+([\d.]+)\s*ms/i);
  if (msMatch?.[1]) {
    const ms = Number.parseFloat(msMatch[1]);
    if (Number.isFinite(ms) && ms > 0) {
      return Math.min(90_000, Math.ceil(ms) + 500);
    }
  }

  return null;
}

function isRetryableError(error: unknown): boolean {
  const text = getErrorText(error).toLowerCase();
  return (
    text.includes("429") ||
    text.includes("rate limit") ||
    text.includes("resource_exhausted") ||
    text.includes("quota") ||
    text.includes("500") ||
    text.includes("502") ||
    text.includes("503") ||
    text.includes("504") ||
    text.includes("fetch failed") ||
    text.includes("econnreset") ||
    text.includes("etimedout")
  );
}

async function withRetry<T>(
  operation: () => Promise<T>,
  label: string,
  maxAttempts = 5
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt === maxAttempts - 1 || !isRetryableError(error)) {
        throw error;
      }

      const hintedDelayMs = parseRetryDelayMs(error);
      const exponentialDelayMs =
        4_000 * Math.pow(2, attempt) + Math.floor(Math.random() * 750);
      const waitMs =
        hintedDelayMs !== null
          ? Math.max(hintedDelayMs, exponentialDelayMs)
          : exponentialDelayMs;

      console.warn(
        `[ai] ${label} hit transient/rate-limit error (attempt ${attempt + 1}/${maxAttempts}), waiting ${waitMs}ms:`,
        error instanceof Error ? error.message : error
      );
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }
  throw lastError;
}

function calculateMinutesSaved(tabs: ClusterTabPromptInput[]): number {
  const totalWords = tabs.reduce((sum, tab) => {
    const fallbackWords =
      tab.wordCount > 0
        ? tab.wordCount
        : tab.extractedText.split(/\s+/).filter(Boolean).length;
    return sum + fallbackWords;
  }, 0);

  const rawMinutes = Math.round(totalWords / WORDS_PER_MINUTE);
  return Math.max(1, rawMinutes - BRIEF_READ_MINUTES);
}

function buildClusterPrompt(tabs: ClusterTabPromptInput[]): string {
  const perTabBudget = Math.min(
    MAX_SYNTHESIS_TAB_CHARS,
    Math.max(
      2_000,
      Math.floor(MAX_CLUSTER_PROMPT_CHARS / Math.max(1, tabs.length))
    )
  );

  const validCitations = tabs.map((t) => `[${t.tabIndex + 1}]`).join(", ");

  const formattedTabs = tabs
    .map((t) => {
      const citationNumber = t.tabIndex + 1;
      const body = t.extractedText.trim().slice(0, perTabBudget);
      return `[${citationNumber}] Title: ${t.title}\nDomain: ${t.domain}\nURL: ${t.url}\nContent:\n${body}`;
    })
    .join("\n\n---\n\n");

  return `You are rabbithole, an expert research synthesizer. Analyze the grouped browser tabs below from a single research spiral and produce a structured JSON research brief.

Rules:
- Valid source citation numbers for this cluster are: ${validCitations}.
- "clusterTitle": Sharp, descriptive topic heading (3-8 words).
- "tldr": Punchy 2-sentence executive summary synthesizing all tabs in the cluster.
- "keyTakeaways": Array of 3 to 6 actionable insights. Each "point" MUST cite its supporting source tab(s) inline (e.g., "Postgres HNSW indexes speed up cosine search [1].") AND list those integer citation numbers in "citations" (e.g., [1] or [1, 3]).
- "contradictionsOrNuance": A concise note highlighting differing viewpoints, trade-offs, or caveats across the tabs, or null if the sources agree cleanly.
- "estimatedMinutesSaved": Positive integer estimate.

Return ONLY valid JSON matching this structure:
{
  "clusterTitle": "string",
  "tldr": "string",
  "keyTakeaways": [{ "point": "string", "citations": [1] }],
  "contradictionsOrNuance": "string or null",
  "estimatedMinutesSaved": 5
}

Sources:
${formattedTabs}`;
}

function normalizeClusterBrief(
  raw: ClusterBrief,
  tabs: ClusterTabPromptInput[]
): ClusterBrief {
  const validIndexSet = new Set(tabs.map((t) => t.tabIndex + 1));

  const normalizedTakeaways = raw.keyTakeaways.slice(0, 6).map((item) => {
    const inlineMatches = Array.from(
      item.point.matchAll(/\[(\d+(?:\s*,\s*\d+)*)\]/g)
    ).flatMap((m) =>
      (m[1] ?? "")
        .split(",")
        .map((n) => Number.parseInt(n.trim(), 10))
        .filter((n) => Number.isFinite(n) && validIndexSet.has(n))
    );

    const combined = Array.from(
      new Set([
        ...item.citations.filter((n) => validIndexSet.has(n)),
        ...inlineMatches,
      ])
    ).sort((a, b) => a - b);

    return {
      point: item.point.trim(),
      citations: combined,
    };
  });

  return {
    clusterTitle: raw.clusterTitle.trim(),
    tldr: raw.tldr.trim(),
    keyTakeaways: normalizedTakeaways,
    contradictionsOrNuance: raw.contradictionsOrNuance?.trim() || null,
    estimatedMinutesSaved: calculateMinutesSaved(tabs),
  };
}

const GEMINI_CLUSTER_BRIEF_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    clusterTitle: {
      type: Type.STRING,
      description: "Sharp, descriptive topic heading for the cluster.",
    },
    tldr: {
      type: Type.STRING,
      description: "Punchy 2-sentence executive summary synthesizing all tabs.",
    },
    keyTakeaways: {
      type: Type.ARRAY,
      description: "3 to 6 actionable insights with inline [N] citations.",
      items: {
        type: Type.OBJECT,
        properties: {
          point: {
            type: Type.STRING,
            description:
              "Actionable insight citing source tabs inline like [1].",
          },
          citations: {
            type: Type.ARRAY,
            items: { type: Type.INTEGER },
            description:
              "1-based tab citation indexes referenced by this point.",
          },
        },
        required: ["point", "citations"],
      },
    },
    contradictionsOrNuance: {
      type: Type.STRING,
      nullable: true,
      description:
        "Differing opinions or trade-offs across the articles, or null if none.",
    },
    estimatedMinutesSaved: {
      type: Type.INTEGER,
      description: "Estimated reading minutes saved (minimum 1).",
    },
  },
  required: [
    "clusterTitle",
    "tldr",
    "keyTakeaways",
    "contradictionsOrNuance",
    "estimatedMinutesSaved",
  ],
};

class GeminiProvider implements AiProvider {
  readonly name = "gemini" as const;
  private readonly client: GoogleGenAI;
  private readonly embeddingModel: string;
  private readonly chatModel: string;

  constructor(apiKey: string) {
    this.client = new GoogleGenAI({ apiKey });
    this.embeddingModel =
      process.env.GEMINI_EMBEDDING_MODEL?.trim() || "gemini-embedding-001";
    this.chatModel =
      process.env.GEMINI_CHAT_MODEL?.trim() || "gemini-3.5-flash-lite";
  }

  async embedText(text: string): Promise<number[]> {
    const truncated = text.trim().slice(0, MAX_EMBED_CONTENT_CHARS + 512);

    return withRetry(async () => {
      const response = await this.client.models.embedContent({
        model: this.embeddingModel,
        contents: truncated,
        config: {
          outputDimensionality: EMBEDDING_DIMENSIONS,
        },
      });

      const values = response.embeddings?.[0]?.values;
      if (!values || values.length !== EMBEDDING_DIMENSIONS) {
        throw new Error(
          `Invalid Gemini embedding dimension (expected ${EMBEDDING_DIMENSIONS}, got ${values?.length ?? 0})`
        );
      }
      return values;
    }, `Gemini embedContent (${this.embeddingModel})`);
  }

  async synthesizeClusterBrief(
    tabs: ClusterTabPromptInput[]
  ): Promise<ClusterBrief> {
    const prompt = buildClusterPrompt(tabs);

    return withRetry(async () => {
      const response = await this.client.models.generateContent({
        model: this.chatModel,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: GEMINI_CLUSTER_BRIEF_SCHEMA,
        },
      });

      const rawJson = response.text;
      if (!rawJson) {
        throw new Error("Gemini returned empty synthesis response");
      }

      const parsed = ClusterBriefSchema.parse(JSON.parse(rawJson));
      return normalizeClusterBrief(parsed, tabs);
    }, `Gemini generateContent (${this.chatModel})`);
  }
}

class OpenAiProvider implements AiProvider {
  readonly name = "openai" as const;
  private readonly apiKey: string;
  private readonly embeddingModel: string;
  private readonly chatModel: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
    this.embeddingModel =
      process.env.OPENAI_EMBEDDING_MODEL?.trim() || "text-embedding-3-small";
    this.chatModel = process.env.OPENAI_CHAT_MODEL?.trim() || "gpt-4o-mini";
  }

  async embedText(text: string): Promise<number[]> {
    const truncated = text.trim().slice(0, MAX_EMBED_CONTENT_CHARS + 512);

    return withRetry(async () => {
      const res = await fetch("https://api.openai.com/v1/embeddings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.embeddingModel,
          input: truncated,
          dimensions: EMBEDDING_DIMENSIONS,
        }),
      });

      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(
          `OpenAI embedding failed: HTTP ${res.status} ${body.slice(0, 200)}`
        );
      }

      const data = (await res.json()) as {
        data?: Array<{ embedding?: number[] }>;
      };
      const values = data.data?.[0]?.embedding;
      if (!values || values.length !== EMBEDDING_DIMENSIONS) {
        throw new Error("Invalid OpenAI embedding vector returned");
      }
      return values;
    }, `OpenAI embeddings (${this.embeddingModel})`);
  }

  async synthesizeClusterBrief(
    tabs: ClusterTabPromptInput[]
  ): Promise<ClusterBrief> {
    const prompt = buildClusterPrompt(tabs);

    return withRetry(async () => {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.chatModel,
          response_format: { type: "json_object" },
          messages: [{ role: "user", content: prompt }],
        }),
      });

      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new Error(
          `OpenAI synthesis failed: HTTP ${res.status} ${body.slice(0, 200)}`
        );
      }

      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const rawJson = data.choices?.[0]?.message?.content;
      if (!rawJson) {
        throw new Error("OpenAI returned empty synthesis response");
      }

      const parsed = ClusterBriefSchema.parse(JSON.parse(rawJson));
      return normalizeClusterBrief(parsed, tabs);
    }, `OpenAI chat (${this.chatModel})`);
  }
}

export function createAiProviderFromEnv(): AiProvider | null {
  const preferred = (process.env.AI_PROVIDER ?? "").trim().toLowerCase();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openAiKey = process.env.OPENAI_API_KEY?.trim();

  if (preferred === "openai" && openAiKey) {
    return new OpenAiProvider(openAiKey);
  }

  if (geminiKey) {
    return new GeminiProvider(geminiKey);
  }

  if (openAiKey) {
    return new OpenAiProvider(openAiKey);
  }

  return null;
}
