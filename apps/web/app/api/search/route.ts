import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import { desc, getDb, isNotNull, sql, tabs } from "@rabbithole/db";
import {
  EMBEDDING_DIMENSIONS,
  SearchRequestSchema,
  type SearchResponseDto,
} from "@rabbithole/shared";

export const dynamic = "force-dynamic";

async function synthesizeRagAnswer(
  query: string,
  sources: Array<{
    citationIndex: number;
    title: string;
    domain: string;
    url: string;
    extractedText: string;
  }>
): Promise<string | null> {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const chatModel =
    process.env.GEMINI_CHAT_MODEL?.trim() || "gemini-3.5-flash-lite";

  if (!geminiKey || sources.length === 0) return null;

  const ai = new GoogleGenAI({ apiKey: geminiKey });
  const context = sources
    .map(
      (s) =>
        `[${s.citationIndex}] ${s.title} (${s.domain})\nURL: ${s.url}\nExcerpt:\n${s.extractedText.slice(0, 2_500)}`
    )
    .join("\n\n---\n\n");

  const prompt = `Answer the user's question concisely using ONLY the retrieved browser tabs below. Cite supporting sources inline like [1] or [1, 2].

Question: ${query}

Retrieved Tabs:
${context}`;

  const response = await ai.models.generateContent({
    model: chatModel,
    contents: prompt,
  });

  return response.text?.trim() || null;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = SearchRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { query, limit: requestedLimit } = parsed.data;
  const limit = Math.min(requestedLimit, 6);
  const db = getDb();

  try {
    const geminiKey = process.env.GEMINI_API_KEY?.trim();
    const embeddingModel =
      process.env.GEMINI_EMBEDDING_MODEL?.trim() || "gemini-embedding-001";

    if (geminiKey) {
      const embeddedCheck = await db
        .select({ id: tabs.id })
        .from(tabs)
        .where(isNotNull(tabs.embedding))
        .limit(1);

      if (embeddedCheck.length > 0) {
        const ai = new GoogleGenAI({ apiKey: geminiKey });
        const embedResp = await ai.models.embedContent({
          model: embeddingModel,
          contents: query,
          config: { outputDimensionality: EMBEDDING_DIMENSIONS },
        });
        const queryVector = embedResp.embeddings?.[0]?.values;

        if (queryVector && queryVector.length === EMBEDDING_DIMENSIONS) {
          const vectorLiteral = `[${queryVector.map((v) => Number(v)).join(",")}]`;
          const vectorSql = sql`${vectorLiteral}::vector(768)`;
          const similarityExpr = sql<number>`1 - (${tabs.embedding} <=> ${vectorSql})`;

          const semanticTabs = await db
            .select({
              id: tabs.id,
              spiralId: tabs.spiralId,
              title: tabs.title,
              url: tabs.url,
              domain: tabs.domain,
              favIconUrl: tabs.favIconUrl,
              excerpt: tabs.excerpt,
              extractedText: tabs.extractedText,
              similarity: similarityExpr,
            })
            .from(tabs)
            .where(isNotNull(tabs.embedding))
            .orderBy(sql`${tabs.embedding} <=> ${vectorSql}`)
            .limit(limit);

          const ragSources = semanticTabs.map((tab, index) => ({
            citationIndex: index + 1,
            tabId: tab.id,
            spiralId: tab.spiralId,
            title: tab.title,
            url: tab.url,
            domain: tab.domain,
            favIconUrl: tab.favIconUrl,
            excerpt: tab.excerpt,
            similarity: Number(tab.similarity ?? 0),
          }));

          const groundedAnswer =
            (await synthesizeRagAnswer(
              query,
              semanticTabs.map((t, index) => ({
                citationIndex: index + 1,
                title: t.title,
                domain: t.domain,
                url: t.url,
                extractedText: t.extractedText,
              }))
            )) ??
            `Found ${ragSources.length} semantically related tabs (${ragSources.map((s) => `[${s.citationIndex}]`).join(", ")}).`;

          return NextResponse.json({
            answer: groundedAnswer,
            sources: ragSources,
          } satisfies SearchResponseDto);
        }
      }
    }

    const pattern = `%${query}%`;
    const matchedTabs = await db
      .select({
        id: tabs.id,
        spiralId: tabs.spiralId,
        title: tabs.title,
        url: tabs.url,
        domain: tabs.domain,
        favIconUrl: tabs.favIconUrl,
        excerpt: tabs.excerpt,
      })
      .from(tabs)
      .where(
        sql`${tabs.title} ILIKE ${pattern} OR ${tabs.extractedText} ILIKE ${pattern} OR ${tabs.domain} ILIKE ${pattern}`
      )
      .orderBy(desc(tabs.createdAt))
      .limit(limit);

    const sources = matchedTabs.map((tab, index) => ({
      citationIndex: index + 1,
      tabId: tab.id,
      spiralId: tab.spiralId,
      title: tab.title,
      url: tab.url,
      domain: tab.domain,
      favIconUrl: tab.favIconUrl,
      excerpt: tab.excerpt,
      similarity: 1,
    }));

    const answer =
      sources.length > 0
        ? `Found ${sources.length} captured ${sources.length === 1 ? "tab" : "tabs"} matching "${query}" across your Postgres archive (${sources.map((s) => `[${s.citationIndex}]`).join(", ")}). Vector RAG synthesis activates once embeddings are generated by the worker.`
        : `No captured tabs matched "${query}" yet. Sweep a browser spiral with the Chrome extension to populate your knowledge base.`;

    return NextResponse.json({
      answer,
      sources,
    } satisfies SearchResponseDto);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to search tabs";
    console.error("[POST /api/search] Error:", error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
