"use client";

import { FormEvent, Fragment, useState } from "react";
import {
  ExternalLink,
  Globe,
  Leaf,
  Loader2,
  Search,
} from "lucide-react";
import type { SearchResponseDto } from "@rabbithole/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { BotanicalSprig, CloverAccent } from "@/components/WoodlandArt";

interface AskRabbitholeProps {
  starterQuestions: string[];
}

function SourceFavicon({ src, domain }: { src: string | null; domain: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return <Globe className="h-3.5 w-3.5 shrink-0 text-[#6A5B49]" />;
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

function renderTextWithCitations(
  text: string,
  onCitationClick: (index: number) => void,
  keyPrefix: string
) {
  const pattern = /\[(\d+(?:\s*,\s*\d+)*)\]/g;
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(pattern)) {
    const matchIndex = match.index ?? 0;
    if (matchIndex > lastIndex) {
      nodes.push(
        <Fragment key={`${keyPrefix}-txt-${lastIndex}`}>
          {text.slice(lastIndex, matchIndex)}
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
          key={`${keyPrefix}-cit-${matchIndex}-${num}`}
          type="button"
          onClick={() => onCitationClick(num)}
          className="mx-0.5 inline-flex items-center rounded-full border border-[#C97A2B]/40 bg-[#F3D5A5] px-2 py-0.2 font-mono text-[11px] font-semibold text-[#593A24] shadow-sm transition-colors hover:bg-[#F3D5A5]/80"
          title={`Jump to source [${num}]`}
        >
          [{num}]
        </button>
      );
    }

    lastIndex = matchIndex + match[0].length;
  }

  if (lastIndex < text.length) {
    nodes.push(
      <Fragment key={`${keyPrefix}-txt-end`}>
        {text.slice(lastIndex)}
      </Fragment>
    );
  }

  return nodes;
}

function renderInlineMarkdown(
  text: string,
  onCitationClick: (index: number) => void,
  keyPrefix: string
) {
  const boldPattern = /\*\*(.+?)\*\*/g;
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let segmentIndex = 0;

  for (const match of text.matchAll(boldPattern)) {
    const matchIndex = match.index ?? 0;
    if (matchIndex > lastIndex) {
      nodes.push(
        ...renderTextWithCitations(
          text.slice(lastIndex, matchIndex),
          onCitationClick,
          `${keyPrefix}-${segmentIndex++}`
        )
      );
    }

    nodes.push(
      <strong
        key={`${keyPrefix}-bold-${matchIndex}`}
        className="font-semibold text-[#3B2C20]"
      >
        {renderTextWithCitations(
          match[1] ?? "",
          onCitationClick,
          `${keyPrefix}-bold-content-${matchIndex}`
        )}
      </strong>
    );
    lastIndex = matchIndex + match[0].length;
  }

  if (lastIndex < text.length) {
    nodes.push(
      ...renderTextWithCitations(
        text.slice(lastIndex),
        onCitationClick,
        `${keyPrefix}-${segmentIndex}`
      )
    );
  }

  return nodes;
}

function renderAnswerWithCitations(
  answer: string,
  onCitationClick: (index: number) => void
) {
  const blocks: React.ReactNode[] = [];
  const paragraphLines: string[] = [];
  const listItems: string[] = [];
  let blockIndex = 0;

  function flushParagraph() {
    if (paragraphLines.length === 0) return;
    const key = `paragraph-${blockIndex++}`;
    blocks.push(
      <p key={key} className="whitespace-pre-line">
        {renderInlineMarkdown(
          paragraphLines.join("\n"),
          onCitationClick,
          key
        )}
      </p>
    );
    paragraphLines.length = 0;
  }

  function flushList() {
    if (listItems.length === 0) return;
    const key = `list-${blockIndex++}`;
    blocks.push(
      <ul key={key} className="list-none space-y-2">
        {listItems.map((item, index) => (
          <li key={`${key}-item-${index}`} className="flex items-start gap-2.5">
            <span
              aria-hidden="true"
              className="mt-[0.55em] h-1.5 w-1.5 shrink-0 rounded-full bg-[#3F6240]"
            />
            <span>
              {renderInlineMarkdown(
                item,
                onCitationClick,
                `${key}-item-${index}`
              )}
            </span>
          </li>
        ))}
      </ul>
    );
    listItems.length = 0;
  }

  for (const line of answer.split(/\r?\n/)) {
    if (line.startsWith("* ") || line.startsWith("- ")) {
      flushParagraph();
      listItems.push(line.slice(2));
    } else if (line.trim() === "") {
      flushParagraph();
      flushList();
    } else {
      flushList();
      paragraphLines.push(line);
    }
  }

  flushParagraph();
  flushList();
  return blocks;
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
      <header className="flex items-center justify-between gap-4 border-b border-[#D6C3A5] pb-5">
        <div className="flex items-center gap-4">
          <CloverAccent className="h-12 w-11 shrink-0" />
          <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#3B2C20]">
            Ask Your Rabbithole
          </h1>
          <p className="mt-1 text-sm text-[#6A5B49]">
            Semantic vector search across your swept browser history with
            grounded inline citations.
          </p>
          </div>
        </div>
        <BotanicalSprig className="hidden h-14 w-14 opacity-70 sm:block" />
      </header>

      <div className="space-y-3">
        <form
          onSubmit={handleSubmit}
          className="wood-grain-panel flex gap-2.5 rounded-2xl border border-[#8C6239] p-2 shadow-lg"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#F3D5A5]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask anything across your swept tabs..."
              className="h-11 w-full rounded-full border border-[#8C6239]/70 bg-[#432A19]/45 pl-10 pr-4 text-sm text-[#FAF3E6] shadow-inner placeholder:text-[#F3D5A5]/75 focus:border-[#C97A2B] focus:outline-none focus:ring-2 focus:ring-[#F3D5A5]/30"
            />
          </div>
          <Button type="submit" disabled={loading || !query.trim()} className="h-11 px-6">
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
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#6A5B49]">
              <Leaf className="h-3.5 w-3.5 text-[#3F6240]" />
              Try:
            </span>
            {starterQuestions.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => handleStarterClick(q)}
                className="rounded-full border border-[#D1BC9E] bg-[#EFE4D2] px-3.5 py-1.5 text-xs font-medium text-[#593A24] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#3F6240] hover:bg-[#E3ECE1] hover:text-[#3B2C20] active:scale-[0.98] disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-2xl border border-[#8C6239]/40 bg-[#EFE4D2] px-4 py-3 text-xs font-medium text-[#593A24]">
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-5">
          <Card className="border-[#D6C3A5] bg-[#FAF4E8]">
            <CardContent className="pt-6">
              <div className="space-y-3 font-sans text-[15px] leading-relaxed text-[#3B2C20]">
                {renderAnswerWithCitations(result.answer, handleCitationClick)}
              </div>
            </CardContent>
          </Card>

          {result.sources.length > 0 && (
            <div className="space-y-3">
              <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#6A5B49]">
                <Leaf className="h-3.5 w-3.5 text-[#3F6240]" />
                Sources ({result.sources.length})
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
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
                      className={`group flex flex-col justify-between gap-2 rounded-2xl border p-4 shadow-sm transition-all ${
                        isHighlighted
                          ? "border-[#3F6240] bg-[#E3ECE1]"
                          : "border-[#D6C3A5] bg-[#FAF4E8] hover:border-[#3F6240]"
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            <span className="rounded-full border border-[#C97A2B]/35 bg-[#F3D5A5] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#593A24]">
                              [{src.citationIndex}]
                            </span>
                            <SourceFavicon
                              src={src.favIconUrl}
                              domain={src.domain}
                            />
                            <span className="truncate text-xs font-semibold text-[#3B2C20] group-hover:text-[#3F6240]">
                              {src.title}
                            </span>
                          </div>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#6A5B49] group-hover:text-[#3F6240]" />
                        </div>

                        {src.excerpt && (
                          <p className="line-clamp-2 text-xs leading-relaxed text-[#6A5B49]">
                            {src.excerpt}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="truncate font-mono text-[11px] text-[#6A5B49]">
                          {src.domain}
                        </span>
                        <Badge variant="completed" className="text-[10px]">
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
