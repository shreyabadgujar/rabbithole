"use client";

import { FormEvent, useState } from "react";
import { ExternalLink, Loader2, Search } from "lucide-react";
import type { SearchResponseDto } from "@rabbithole/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export function AskRabbithole() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SearchResponseDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed, limit: 8 }),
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

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6 md:p-8">
      <header className="border-b border-zinc-800/80 pb-5">
        <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
          Ask Your Rabbithole
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Search across your swept browser history with grounded inline
          citations.
        </p>
      </header>

      <form onSubmit={(e) => void handleSubmit(e)} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. What did those pgvector or React articles say about indexing?"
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

      {error && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-4">
          <Card>
            <CardContent className="pt-5">
              <p className="text-sm leading-relaxed text-zinc-200">
                {result.answer}
              </p>
            </CardContent>
          </Card>

          {result.sources.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Sources
              </h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {result.sources.map((src) => (
                  <a
                    key={src.tabId}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-start justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950/70 p-3 transition-colors hover:border-zinc-700"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] text-violet-400">
                          [{src.citationIndex}]
                        </span>
                        <span className="truncate text-xs font-medium text-zinc-200 group-hover:text-white">
                          {src.title}
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-zinc-500">
                        {src.domain}
                      </p>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-zinc-600 group-hover:text-zinc-300" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
