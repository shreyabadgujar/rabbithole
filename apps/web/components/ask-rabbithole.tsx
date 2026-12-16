"use client";

import { FormEvent, Fragment, useState } from "react";
import {
  ExternalLink,
  Globe,
  Loader2,
  Search,
  Sparkles,
} from "lucide-react";
import type { SearchResponseDto } from "@rabbithole/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface AskRabbitholeProps {
  starterQuestions: string[];
}

function SourceFavicon({ src, domain }: { src: string | null; domain: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return <Globe className="h-3.5 w-3.5 shrink-0 text-zinc-500" />;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={domain}
      width={14}
      height={14}
      className="h-3.5 w-3.5 shrink-0 rounded-sm object-contain"
      onError={() => setFailed(true)}
    />
  );
}

function renderAnswerWithCitations(
  answer: string,
  onCitationClick: (index: number) => void
) {
  const pattern = /\[(\d+(?:\s*,\s*\d+)*)\]/g;
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;

  for (const match of answer.matchAll(pattern)) {
    const matchIndex = match.index ?? 0;
    if (matchIndex > lastIndex) {
      nodes.push(
        <Fragment key={`txt-${lastIndex}`}>
          {answer.slice(lastIndex, matchIndex)}
        </Fragment>
      );
    }

    const nums = (match[1] ?? "")
      .split(",")
      .map((s) => Number.parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n) && n > 0);

    for (const num of nums) {
      nodes.push(
        <button
          key={`cit-${matchIndex}-${num}`}
          type="button"
          onClick={() => onCitationClick(num)}
          className="mx-0.5 inline-flex items-center rounded border border-violet-500/30 bg-violet-500/15 px-1.5 py-0.2 font-mono text-[11px] font-semibold text-violet-300 transition-colors hover:border-violet-400 hover:bg-violet-500/25 hover:text-white"
          title={`Jump to source [${num}]`}
        >
          [{num}]
        </button>
      );
    }

    lastIndex = matchIndex + match[0].length;
  }

  if (lastIndex < answer.length) {
    nodes.push(
      <Fragment key="txt-end">{answer.slice(lastIndex)}</Fragment>
    );
  }

  return nodes;
}

export function AskRabbithole({ starterQuestions }: AskRabbitholeProps) {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SearchResponseDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [highlightedCitation, setHighlightedCitation] = useState<number | null>(
    null
  );

  async function runSearch(searchQuery: string) {
    const trimmed = searchQuery.trim();
    if (!trimmed) return;

    setLoading(true);
    setError(null);
    setHighlightedCitation(null);
    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed, limit: 6 }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? `HTTP ${res.status}`);
      }
      const data = (await res.json()) as SearchResponseDto;
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void runSearch(query);
  }

  function handleStarterClick(question: string) {
    setQuery(question);
    void runSearch(question);
  }

  function handleCitationClick(citationIndex: number) {
    setHighlightedCitation(citationIndex);
    const el = document.getElementById(`rag-source-${citationIndex}`);
    el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6 md:p-8">
      <header className="border-b border-zinc-800/80 pb-5">
        <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
          Ask Your Rabbithole
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Semantic vector search across your swept browser history with
          grounded inline citations.
        </p>
      </header>

      <div className="space-y-3">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask anything across your swept tabs..."
              className="h-10 w-full rounded-lg border border-zinc-800 bg-zinc-950 pl-9 pr-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-violet-500 focus:outline-none"
            />
          </div>
          <Button type="submit" disabled={loading || !query.trim()}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Searching
              </>
            ) : (
              "Ask"
            )}
          </Button>
        </form>

        {starterQuestions.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
              <Sparkles className="h-3 w-3 text-violet-400" />
              Try:
            </span>
            {starterQuestions.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => handleStarterClick(q)}
                className="rounded-full border border-zinc-800 bg-zinc-900/70 px-3 py-1 text-xs text-zinc-300 transition-colors hover:border-violet-500/40 hover:bg-zinc-900 hover:text-zinc-100 disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-5">
          <Card className="border-violet-500/20 bg-zinc-950/90">
            <CardContent className="pt-5">
              <div className="text-sm leading-relaxed text-zinc-200 whitespace-pre-line">
                {renderAnswerWithCitations(result.answer, handleCitationClick)}
              </div>
            </CardContent>
          </Card>

          {result.sources.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Sources ({result.sources.length})
              </h2>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {result.sources.map((src) => {
                  const isHighlighted =
                    highlightedCitation === src.citationIndex;
                  const matchPct = Math.max(
                    0,
                    Math.min(100, Math.round(src.similarity * 100))
                  );

                  return (
                    <a
                      key={src.tabId}
                      id={`rag-source-${src.citationIndex}`}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`group flex flex-col justify-between gap-2 rounded-lg border p-3.5 transition-colors ${
                        isHighlighted
                          ? "border-violet-500/70 bg-violet-500/10"
                          : "border-zinc-800 bg-zinc-950/70 hover:border-zinc-700"
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-violet-300">
                              [{src.citationIndex}]
                            </span>
                            <SourceFavicon
                              src={src.favIconUrl}
                              domain={src.domain}
                            />
                            <span className="truncate text-xs font-medium text-zinc-200 group-hover:text-white">
                              {src.title}
                            </span>
                          </div>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-zinc-600 group-hover:text-zinc-300" />
                        </div>

                        {src.excerpt && (
                          <p className="line-clamp-2 text-[11px] leading-relaxed text-zinc-400">
                            {src.excerpt}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="truncate font-mono text-[11px] text-zinc-500">
                          {src.domain}
                        </span>
                        <Badge variant="secondary" className="text-[10px]">
                          {matchPct}% match
                        </Badge>
                      </div>
                    </a>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
