"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  RefreshCw,
  RotateCcw,
  Scale,
  Sparkles,
  Terminal,
} from "lucide-react";
import type { SpiralDto, SpiralTabDto } from "@rabbithole/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { formatRelativeTime } from "@/lib/utils";

interface SpiralsFeedProps {
  initialSpirals: SpiralDto[];
  dbError: string | null;
}

function TabFavicon({
  src,
  domain,
}: {
  src: string | null;
  domain: string;
}) {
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

function SourceTabPill({
  tab,
  highlighted,
}: {
  tab: SpiralTabDto;
  highlighted: boolean;
}) {
  const [showExcerpt, setShowExcerpt] = useState(false);

  return (
    <div
      id={`spiral-${tab.spiralId}-tab-${tab.tabIndex + 1}`}
      className={`rounded-lg border transition-colors ${
        highlighted
          ? "border-violet-500/70 bg-violet-500/10"
          : "border-zinc-800/80 bg-zinc-900/50 hover:border-zinc-700"
      }`}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <button
          type="button"
          onClick={() => setShowExcerpt((prev) => !prev)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <span className="rounded bg-zinc-800/90 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-violet-300">
            [{tab.tabIndex + 1}]
          </span>
          <TabFavicon src={tab.favIconUrl} domain={tab.domain} />
          <span className="truncate text-xs font-medium text-zinc-200">
            {tab.title}
          </span>
          <span className="hidden shrink-0 rounded bg-zinc-800/80 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 sm:inline">
            {tab.domain}
          </span>
          {tab.wordCount > 0 && (
            <span className="hidden shrink-0 text-[11px] text-zinc-500 md:inline">
              {tab.wordCount.toLocaleString()} words
            </span>
          )}
        </button>

        <a
          href={tab.url}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 rounded p-1 text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-200"
          title={tab.url}
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      {showExcerpt && tab.excerpt && (
        <div className="border-t border-zinc-800/70 px-3 py-2 text-xs leading-relaxed text-zinc-400">
          {tab.excerpt}
        </div>
      )}
    </div>
  );
}

function CitationPill({
  index,
  onClick,
}: {
  index: number;
  onClick: (tabNumber: number) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onClick(index)}
      className="mx-0.5 inline-flex items-center rounded border border-violet-500/30 bg-violet-500/15 px-1.5 py-0.2 font-mono text-[10px] font-semibold text-violet-300 transition-colors hover:border-violet-400 hover:bg-violet-500/25 hover:text-violet-100"
      title={`Jump to source tab [${index}]`}
    >
      [{index}]
    </button>
  );
}

function renderTakeawayWithCitations(
  point: string,
  citations: number[],
  onCitationClick: (tabNumber: number) => void
) {
  const inlineSeen = new Set<number>();
  const pattern = /\[(\d+(?:\s*,\s*\d+)*)\]/g;
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;

  for (const match of point.matchAll(pattern)) {
    const matchIndex = match.index ?? 0;
    if (matchIndex > lastIndex) {
      nodes.push(
        <Fragment key={`txt-${lastIndex}`}>
          {point.slice(lastIndex, matchIndex)}
        </Fragment>
      );
    }

    const nums = (match[1] ?? "")
      .split(",")
      .map((s) => Number.parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n) && n > 0);

    for (const num of nums) {
      inlineSeen.add(num);
      nodes.push(
        <CitationPill
          key={`cit-${matchIndex}-${num}`}
          index={num}
          onClick={onCitationClick}
        />
      );
    }

    lastIndex = matchIndex + match[0].length;
  }

  if (lastIndex < point.length) {
    nodes.push(
      <Fragment key={`txt-end`}>{point.slice(lastIndex)}</Fragment>
    );
  }

  const extraCitations = citations.filter((c) => !inlineSeen.has(c));

  return (
    <>
      {nodes}
      {extraCitations.length > 0 && (
        <span className="ml-1 inline-flex items-center">
          {extraCitations.map((c) => (
            <CitationPill
              key={`extra-${c}`}
              index={c}
              onClick={onCitationClick}
            />
          ))}
        </span>
      )}
    </>
  );
}

function SpiralStatusBadge({ status }: { status: SpiralDto["status"] }) {
  if (status === "pending" || status === "synthesizing") {
    return (
      <Badge variant="synthesizing">
        <Loader2 className="h-3 w-3 animate-spin" />
        Synthesizing...
      </Badge>
    );
  }
  if (status === "completed") {
    return (
      <Badge variant="completed">
        <Sparkles className="h-3 w-3" />
        Synthesized
      </Badge>
    );
  }
  return (
    <Badge variant="failed">
      <AlertCircle className="h-3 w-3" />
      Failed
    </Badge>
  );
}

function formatSpiralAsMarkdown(spiral: SpiralDto, displayTitle: string): string {
  const lines: string[] = [`# ${displayTitle}`, ""];

  if (spiral.estimatedMinutesSaved > 0) {
    lines.push(`*Estimated reading time saved: ${spiral.estimatedMinutesSaved} min*`, "");
  }

  for (const cluster of spiral.clusters) {
    lines.push(`## ${cluster.clusterTitle}`, "");
    lines.push(`> **TL;DR:** ${cluster.tldr}`, "");
    if (cluster.keyTakeaways.length > 0) {
      lines.push("### Key Takeaways");
      for (const item of cluster.keyTakeaways) {
        lines.push(`- ${item.point}`);
      }
      lines.push("");
    }
    if (cluster.contradictionsOrNuance) {
      lines.push(`**Contradictions & Nuance:** ${cluster.contradictionsOrNuance}`, "");
    }
  }

  if (spiral.tabs.length > 0) {
    lines.push("### Sources");
    for (const tab of spiral.tabs) {
      lines.push(`- [${tab.tabIndex + 1}] [${tab.title}](${tab.url})`);
    }
    lines.push("");
  }

  return lines.join("\n");
}

function SpiralCard({
  spiral,
  onRetry,
  retrying,
}: {
  spiral: SpiralDto;
  onRetry: (spiralId: string) => Promise<void>;
  retrying: boolean;
}) {
  const [tabsExpanded, setTabsExpanded] = useState(
    spiral.clusters.length === 0
  );
  const [highlightedTabNumber, setHighlightedTabNumber] = useState<
    number | null
  >(null);
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);

  const uniqueDomains = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tab of spiral.tabs) {
      counts.set(tab.domain, (counts.get(tab.domain) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([domain]) => domain);
  }, [spiral.tabs]);

  const displayTitle =
    spiral.title ??
    (uniqueDomains.length > 0
      ? `Spiral across ${uniqueDomains.join(", ")}`
      : `Browser spiral (${spiral.tabCount} tabs)`);

  function handleCitationClick(tabNumber: number) {
    setTabsExpanded(true);
    setHighlightedTabNumber(tabNumber);
    setTimeout(() => {
      const el = document.getElementById(
        `spiral-${spiral.id}-tab-${tabNumber}`
      );
      el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 60);
  }

  async function handleCopyMarkdown() {
    const md = formatSpiralAsMarkdown(spiral, displayTitle);
    await navigator.clipboard.writeText(md);
    setCopiedMarkdown(true);
    setTimeout(() => setCopiedMarkdown(false), 2_000);
  }

  return (
    <Card className="overflow-hidden border-zinc-800/80 bg-zinc-950/80">
      <CardHeader className="border-b border-zinc-800/60 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold tracking-tight text-zinc-100">
                {displayTitle}
              </h2>
              <SpiralStatusBadge status={spiral.status} />
              {spiral.status === "completed" &&
                spiral.estimatedMinutesSaved > 0 && (
                  <Badge variant="completed">
                    <Clock className="h-3 w-3" />
                    {spiral.estimatedMinutesSaved} min saved
                  </Badge>
                )}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500">
              <span>{formatRelativeTime(spiral.sweptAt)}</span>
              <span>&middot;</span>
              <span>
                {spiral.tabCount} {spiral.tabCount === 1 ? "tab" : "tabs"}
              </span>
              {spiral.clusters.length > 0 && (
                <>
                  <span>&middot;</span>
                  <span>
                    {spiral.clusters.length}{" "}
                    {spiral.clusters.length === 1 ? "cluster" : "clusters"}
                  </span>
                </>
              )}
              <span className="hidden font-mono text-[11px] text-zinc-600 sm:inline">
                {spiral.id.slice(0, 8)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {spiral.clusters.length > 0 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleCopyMarkdown()}
              >
                {copiedMarkdown ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Markdown
                  </>
                )}
              </Button>
            )}

            {spiral.status === "failed" && (
              <Button
                variant="secondary"
                size="sm"
                disabled={retrying}
                onClick={() => void onRetry(spiral.id)}
                className="border-rose-500/30 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20"
              >
                {retrying ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" />
                )}
                Retry Synthesis
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        {spiral.errorMessage && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {spiral.errorMessage}
          </div>
        )}

        {spiral.clusters.length > 0 && (
          <div className="space-y-4">
            {spiral.clusters.map((cluster) => (
              <div
                key={cluster.id}
                className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-zinc-100">
                    {cluster.clusterTitle}
                  </h3>
                  {cluster.estimatedMinutesSaved > 0 && (
                    <Badge variant="secondary">
                      <Clock className="h-3 w-3 text-emerald-400" />
                      {cluster.estimatedMinutesSaved} min saved
                    </Badge>
                  )}
                </div>

                {/* TL;DR Callout Box */}
                <div className="rounded-lg border border-violet-500/20 bg-violet-500/5 px-3.5 py-2.5">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-violet-400">
                    TL;DR
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-zinc-200">
                    {cluster.tldr}
                  </p>
                </div>

                {/* Key Takeaways */}
                {cluster.keyTakeaways.length > 0 && (
                  <ul className="space-y-2">
                    {cluster.keyTakeaways.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-xs leading-relaxed text-zinc-300"
                      >
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" />
                        <span>
                          {renderTakeawayWithCitations(
                            item.point,
                            item.citations,
                            handleCitationClick
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {/* Contradictions or Nuance */}
                {cluster.contradictionsOrNuance && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2.5 text-xs text-zinc-300">
                    <Scale className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                    <div>
                      <span className="font-semibold text-amber-300">
                        Contradictions &amp; Nuance:{" "}
                      </span>
                      <span className="text-zinc-300">
                        {cluster.contradictionsOrNuance}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <div>
          <button
            type="button"
            onClick={() => setTabsExpanded((prev) => !prev)}
            className="flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition-colors hover:text-zinc-200"
          >
            {tabsExpanded ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
            <BookOpen className="h-3.5 w-3.5" />
            <span>
              {tabsExpanded ? "Hide" : "Show"} captured source tabs (
              {spiral.tabs.length})
            </span>
          </button>

          {tabsExpanded && (
            <div className="mt-2.5 grid gap-2">
              {spiral.tabs.map((tab) => (
                <SourceTabPill
                  key={tab.id}
                  tab={tab}
                  highlighted={highlightedTabNumber === tab.tabIndex + 1}
                />
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function SpiralsFeed({ initialSpirals, dbError }: SpiralsFeedProps) {
  const [spiralsList, setSpiralsList] = useState<SpiralDto[]>(initialSpirals);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [retryingIds, setRetryingIds] = useState<Set<string>>(new Set());
  const [fetchError, setFetchError] = useState<string | null>(dbError);

  const hasActiveJobs = spiralsList.some(
    (s) => s.status === "pending" || s.status === "synthesizing"
  );

  const refreshSpirals = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch("/api/spirals", { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as { spirals: SpiralDto[] };
      setSpiralsList(data.spirals);
      setFetchError(null);
    } catch (err) {
      setFetchError(
        err instanceof Error ? err.message : "Failed to fetch spirals"
      );
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  const handleRetrySpiral = useCallback(
    async (spiralId: string) => {
      setRetryingIds((prev) => new Set(prev).add(spiralId));
      try {
        const res = await fetch(`/api/spirals/${spiralId}/retry`, {
          method: "POST",
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(body.error ?? `HTTP ${res.status}`);
        }
        setSpiralsList((prev) =>
          prev.map((s) =>
            s.id === spiralId
              ? { ...s, status: "synthesizing", errorMessage: null }
              : s
          )
        );
        await refreshSpirals();
      } catch (err) {
        setFetchError(
          err instanceof Error ? err.message : "Failed to retry synthesis"
        );
      } finally {
        setRetryingIds((prev) => {
          const next = new Set(prev);
          next.delete(spiralId);
          return next;
        });
      }
    },
    [refreshSpirals]
  );

  useEffect(() => {
    if (!hasActiveJobs) return;
    const timer = setInterval(() => {
      void refreshSpirals();
    }, 4_000);
    return () => clearInterval(timer);
  }, [hasActiveJobs, refreshSpirals]);

  const totalTabs = spiralsList.reduce((acc, s) => acc + s.tabCount, 0);
  const totalMinutesSaved = spiralsList.reduce(
    (acc, s) => acc + s.estimatedMinutesSaved,
    0
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6 md:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800/80 pb-5">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
            Spirals Feed
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Swept tab sessions clustered and synthesized into structured
            research briefs.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 text-xs text-zinc-400 sm:flex">
            <span className="rounded-md border border-zinc-800 bg-zinc-900/60 px-2.5 py-1">
              {spiralsList.length}{" "}
              {spiralsList.length === 1 ? "spiral" : "spirals"}
            </span>
            <span className="rounded-md border border-zinc-800 bg-zinc-900/60 px-2.5 py-1">
              {totalTabs} tabs
            </span>
            {totalMinutesSaved > 0 && (
              <span className="rounded-md border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-emerald-300">
                {totalMinutesSaved} min saved
              </span>
            )}
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => void refreshSpirals()}
            disabled={isRefreshing}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        </div>
      </header>

      {fetchError && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
          <div className="flex items-center gap-2 font-medium">
            <Terminal className="h-4 w-4 text-amber-400" />
            Database connection required
          </div>
          <p className="mt-1 text-xs text-amber-200/80">
            Could not query PostgreSQL ({fetchError}). Start Postgres &amp;
            Redis with{" "}
            <code className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px]">
              docker compose up -d
            </code>{" "}
            and run{" "}
            <code className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px]">
              npm run db:migrate
            </code>
            .
          </p>
        </div>
      )}

      {!fetchError && spiralsList.length === 0 && (
        <Card className="border-dashed border-zinc-800 bg-zinc-950/40">
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900 text-violet-400">
              <Sparkles className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-medium text-zinc-100">
              No spirals swept yet
            </h2>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-400">
              Build{" "}
              <code className="rounded bg-zinc-900 px-1 py-0.5 font-mono text-zinc-300">
                apps/extension
              </code>
              , load{" "}
              <code className="rounded bg-zinc-900 px-1 py-0.5 font-mono text-zinc-300">
                apps/extension/dist
              </code>{" "}
              as an unpacked extension in{" "}
              <code className="rounded bg-zinc-900 px-1 py-0.5 font-mono text-zinc-300">
                chrome://extensions
              </code>
              , and click <strong>Sweep Spiral</strong> to capture your open
              tabs.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        {spiralsList.map((spiral) => (
          <SpiralCard
            key={spiral.id}
            spiral={spiral}
            onRetry={handleRetrySpiral}
            retrying={retryingIds.has(spiral.id)}
          />
        ))}
      </div>
    </div>
  );
}
