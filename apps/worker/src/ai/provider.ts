import {
  ClusterBriefSchema,
  EMBEDDING_DIMENSIONS,
  type ClusterBrief,
} from "@rabbithole/shared";

export interface ClusterTabPromptInput {
  tabIndex: number;
  title: string;
  url: string;
  domain: string;
  extractedText: string;
}

export interface AiProvider {
  readonly name: "gemini" | "openai";
  embedText(text: string): Promise<number[]>;
  synthesizeClusterBrief(
    tabs: ClusterTabPromptInput[]
  ): Promise<ClusterBrief>;
}

function buildClusterPrompt(tabs: ClusterTabPromptInput[]): string {
  const formattedTabs = tabs
    .map(
      (t) =>
        `[Tab ${t.tabIndex + 1}] ${t.title} (${t.domain})\nURL: ${t.url}\nContent:\n${t.extractedText.slice(0, 8000)}`
    )
    .join("\n\n---\n\n");

  return `You are rabbithole, an expert research synthesizer. Analyze these related browser tabs from one research spiral and produce a concise JSON research brief.

Return ONLY valid JSON matching:
{
  "clusterTitle": "short specific topic title",
  "tldr": "2-sentence punchy summary",
  "keyTakeaways": [{ "point": "insight", "citations": [1] }],
  "contradictionsOrNuance": "notable differing viewpoints or null",
  "estimatedMinutesSaved": 12
}

Tabs:
${formattedTabs}`;
}

class GeminiProvider implements AiProvider {
  readonly name = "gemini" as const;
  private readonly apiKey: string;
  private readonly embeddingModel: string;
  private readonly chatModel: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
    this.embeddingModel =
      process.env.GEMINI_EMBEDDING_MODEL ?? "gemini-embedding-001";
    this.chatModel = process.env.GEMINI_CHAT_MODEL ?? "gemini-2.5-flash";
  }

  async embedText(text: string): Promise<number[]> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.embeddingModel}:embedContent`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": this.apiKey,
      },
      body: JSON.stringify({
        content: { parts: [{ text: text.slice(0, 12_000) }] },
        outputDimensionality: EMBEDDING_DIMENSIONS,
      }),
    });

    if (!res.ok) {
      throw new Error(`Gemini embedding failed: HTTP ${res.status}`);
    }

    const data = (await res.json()) as {
      embedding?: { values?: number[] };
    };
    const values = data.embedding?.values;
    if (!values || values.length !== EMBEDDING_DIMENSIONS) {
      throw new Error("Invalid Gemini embedding vector returned");
    }
    return values;
  }

  async synthesizeClusterBrief(
    tabs: ClusterTabPromptInput[]
  ): Promise<ClusterBrief> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.chatModel}:generateContent`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": this.apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: buildClusterPrompt(tabs) }] }],
        generationConfig: {
          responseMimeType: "application/json",
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`Gemini synthesis failed: HTTP ${res.status}`);
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawJson = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawJson) {
      throw new Error("Gemini returned empty synthesis response");
    }

    return ClusterBriefSchema.parse(JSON.parse(rawJson));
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
      process.env.OPENAI_EMBEDDING_MODEL ?? "text-embedding-3-small";
    this.chatModel = process.env.OPENAI_CHAT_MODEL ?? "gpt-4o-mini";
  }

  async embedText(text: string): Promise<number[]> {
    const res = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.embeddingModel,
        input: text.slice(0, 12_000),
        dimensions: EMBEDDING_DIMENSIONS,
      }),
    });

    if (!res.ok) {
      throw new Error(`OpenAI embedding failed: HTTP ${res.status}`);
    }

    const data = (await res.json()) as {
      data?: Array<{ embedding?: number[] }>;
    };
    const values = data.data?.[0]?.embedding;
    if (!values || values.length !== EMBEDDING_DIMENSIONS) {
      throw new Error("Invalid OpenAI embedding vector returned");
    }
    return values;
  }

  async synthesizeClusterBrief(
    tabs: ClusterTabPromptInput[]
  ): Promise<ClusterBrief> {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.chatModel,
        response_format: { type: "json_object" },
        messages: [{ role: "user", content: buildClusterPrompt(tabs) }],
      }),
    });

    if (!res.ok) {
      throw new Error(`OpenAI synthesis failed: HTTP ${res.status}`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawJson = data.choices?.[0]?.message?.content;
    if (!rawJson) {
      throw new Error("OpenAI returned empty synthesis response");
    }

    return ClusterBriefSchema.parse(JSON.parse(rawJson));
  }
}

export function createAiProviderFromEnv(): AiProvider | null {
  const provider = (process.env.AI_PROVIDER ?? "gemini").toLowerCase();

  if (provider === "openai") {
    const key = process.env.OPENAI_API_KEY?.trim();
    return key ? new OpenAiProvider(key) : null;
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  return geminiKey ? new GeminiProvider(geminiKey) : null;
}
