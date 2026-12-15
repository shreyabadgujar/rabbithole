"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  Globe,
  Loader2,
  RefreshCw,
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

function SourceTabPill({ tab }: { tab: SpiralTabDto }) {
  const [showExcerpt, setShowExcerpt] = useState(false);

  return (
    <div className="rounded-lg border border-zinc-800/80 bg-zinc-900/50 transition-colors hover:border-zinc-700">
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <button
          type="button"
          onClick={() => setShowExcerpt((prev) => !prev)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <span className="font-mono text-[10px] text-zinc-500">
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

function SpiralCard({ spiral }: { spiral: SpiralDto }) {
  const [tabsExpanded, setTabsExpanded] = useState(
    spiral.clusters.length === 0
  );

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

  return (
    <Card className="overflow-hidden border-zinc-800/80 bg-zinc-950/80">
      <CardHeader className="border-b border-zinc-800/60 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold tracking-tight text-zinc-100">
                {displayTitle}
              </h2>
              <SpiralStatusBadge status={spiral.status} />
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500">
              <span>{formatRelativeTime(spiral.sweptAt)}</span>
              <span>&middot;</span>
              <span>
                {spiral.tabCount} {spiral.tabCount === 1 ? "tab" : "tabs"}
              </span>
              {spiral.estimatedMinutesSaved > 0 && (
                <>
                  <span>&middot;</span>
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <Clock className="h-3 w-3" />
                    {spiral.estimatedMinutesSaved} min saved
                  </span>
                </>
              )}
              <span className="hidden font-mono text-[11px] text-zinc-600 sm:inline">
                {spiral.id.slice(0, 8)}
              </span>
            </div>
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
          <div className="space-y-3">
            {spiral.clusters.map((cluster) => (
              <div
                key={cluster.id}
                className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-zinc-100">
                    {cluster.clusterTitle}
                  </h3>
                  {cluster.estimatedMinutesSaved > 0 && (
                    <Badge variant="secondary">
                      <Clock className="h-3 w-3 text-emerald-400" />
                      {cluster.estimatedMinutesSaved}m saved
                    </Badge>
                  )}
                </div>

                <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                  {cluster.tldr}
                </p>

                {cluster.keyTakeaways.length > 0 && (
                  <ul className="mt-3 space-y-1.5">
                    {cluster.keyTakeaways.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-xs leading-relaxed text-zinc-300"
                      >
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-violet-400" />
                        <span>
                          {item.point}{" "}
                          {item.citations.length > 0 && (
                            <span className="font-mono text-[11px] text-violet-400">
                              {item.citations.map((c) => `[${c}]`).join("")}
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {cluster.contradictionsOrNuance && (
                  <div className="mt-3 rounded-md border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-xs text-zinc-400">
                    <span className="font-semibold text-zinc-300">
                      Nuance &amp; tensions:{" "}
                    </span>
                    {cluster.contradictionsOrNuance}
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
                <SourceTabPill key={tab.id} tab={tab} />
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
            Swept tab sessions persisted in PostgreSQL and queued for AI
            synthesis.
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
                {totalMinutesSaved}m saved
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
          <SpiralCard key={spiral.id} spiral={spiral} />
        ))}
      </div>
    </div>
  );
}
