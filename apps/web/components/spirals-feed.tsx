"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowRight,
  AlertCircle,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Leaf,
  Loader2,
  RefreshCw,
  RotateCcw,
  Scale,
  Sparkles,
  Terminal,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import type { SpiralDto, SpiralTabDto } from "@rabbithole/shared";
import {
  BotanicalSprig,
  BurrowBunnyMascot,
  CloverAccent,
  LanternGlowBadge,
} from "@/components/WoodlandArt";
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
      className={`rounded-2xl border transition-all ${
        highlighted
          ? "border-[#3F6240] bg-[#E3ECE1]"
          : "border-[#D6C3A5] bg-[#EFE5D5]/70 hover:border-[#3F6240]"
      }`}
    >
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
        <button
          type="button"
          onClick={() => setShowExcerpt((prev) => !prev)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <span className="rounded-full border border-[#C97A2B]/35 bg-[#F3D5A5] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#593A24]">
            [{tab.tabIndex + 1}]
          </span>
          <TabFavicon src={tab.favIconUrl} domain={tab.domain} />
          <span className="truncate text-xs font-semibold text-[#3B2C20]">
            {tab.title}
          </span>
          <span className="hidden shrink-0 rounded-full border border-[#D6C3A5] bg-[#FAF4E8] px-2 py-0.5 font-mono text-[10px] text-[#6A5B49] sm:inline">
            {tab.domain}
          </span>
          {tab.wordCount > 0 && (
            <span className="hidden shrink-0 text-[11px] text-[#6A5B49] md:inline">
              {tab.wordCount.toLocaleString()} words
            </span>
          )}
        </button>

        <a
          href={tab.url}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 rounded-full p-1.5 text-[#6A5B49] transition-colors hover:bg-[#E3ECE1] hover:text-[#3F6240]"
          title={tab.url}
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      {showExcerpt && tab.excerpt && (
        <div className="border-t border-[#D6C3A5] px-3.5 py-2.5 text-xs leading-relaxed text-[#6A5B49]">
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
      className="mx-0.5 inline-flex items-center rounded-full border border-[#C97A2B]/35 bg-[#F3D5A5] px-1.5 py-0.2 font-mono text-[10px] font-semibold text-[#593A24] transition-colors hover:bg-[#F3D5A5]/80"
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
      <Fragment key="txt-end">{point.slice(lastIndex)}</Fragment>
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

function formatSpiralAsMarkdown(
  spiral: SpiralDto,
  displayTitle: string
): string {
  const lines: string[] = [`# ${displayTitle}`, ""];

  if (spiral.estimatedMinutesSaved > 0) {
    lines.push(
      `*Estimated reading time saved: ${spiral.estimatedMinutesSaved} min*`,
      ""
    );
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
      lines.push(
        `**Contradictions & Nuance:** ${cluster.contradictionsOrNuance}`,
        ""
      );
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
  index,
  onRetry,
  onDelete,
  retrying,
  deleting,
  deleteDisabled,
}: {
  spiral: SpiralDto;
  index: number;
  onRetry: (spiralId: string) => Promise<void>;
  onDelete: (spiralId: string) => Promise<boolean>;
  retrying: boolean;
  deleting: boolean;
  deleteDisabled: boolean;
}) {
  const [tabsExpanded, setTabsExpanded] = useState(
    spiral.clusters.length === 0
  );
  const [selectedClusterId, setSelectedClusterId] = useState(
    spiral.clusters[0]?.id ?? "all"
  );
  const hadClustersRef = useRef(spiral.clusters.length > 0);
  const [highlightedTabNumber, setHighlightedTabNumber] = useState<
    number | null
  >(null);
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const activeClusterId =
    selectedClusterId === "all" ||
    spiral.clusters.some((cluster) => cluster.id === selectedClusterId)
      ? selectedClusterId
      : spiral.clusters[0]?.id ?? "all";
  const visibleClusters =
    activeClusterId === "all"
      ? spiral.clusters
      : spiral.clusters.filter((cluster) => cluster.id === activeClusterId);
  const visibleTabs =
    activeClusterId === "all"
      ? spiral.tabs
      : (spiral.clusters.find((cluster) => cluster.id === activeClusterId)
          ?.tabs ?? []);

  useEffect(() => {
    if (spiral.clusters.length === 0) {
      hadClustersRef.current = false;
      setSelectedClusterId("all");
      return;
    }

    if (
      !hadClustersRef.current ||
      (selectedClusterId !== "all" &&
        !spiral.clusters.some((cluster) => cluster.id === selectedClusterId))
    ) {
      setSelectedClusterId(spiral.clusters[0]?.id ?? "all");
    }
    hadClustersRef.current = true;
  }, [selectedClusterId, spiral.clusters]);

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

  async function handleConfirmDelete() {
    if (await onDelete(spiral.id)) {
      setConfirmingDelete(false);
    }
  }

  return (
    <Card
      className="fade-slide-up overflow-hidden transition-all duration-200 hover:-translate-y-0.5"
      style={{ animationDelay: `${Math.min(index * 55, 330)}ms` }}
    >
      <CardHeader className="relative border-t-[5px] border-t-[#8C6239] border-b border-[#D6C3A5] pb-4">
        <BotanicalSprig className="pointer-events-none absolute right-4 top-3 h-11 w-11 opacity-25" />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-serif text-lg font-bold tracking-tight text-[#3B2C20]">
                {displayTitle}
              </h2>
              <SpiralStatusBadge status={spiral.status} />
              {spiral.status === "completed" &&
                spiral.estimatedMinutesSaved > 0 && (
                  <LanternGlowBadge className="text-[11px] font-semibold">
                    <Clock className="h-3 w-3" />
                    {spiral.estimatedMinutesSaved} min saved
                  </LanternGlowBadge>
                )}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#6A5B49]">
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
              <span className="hidden font-mono text-[11px] text-[#6A5B49] sm:inline">
                {spiral.id.slice(0, 8)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            {spiral.clusters.length > 0 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleCopyMarkdown()}
              >
                {copiedMarkdown ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#3F6240]" />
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

            {confirmingDelete ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={deleteDisabled}
                  onClick={() => void handleConfirmDelete()}
                  className="border-[#8C6239]/50 bg-[#EFE4D2] text-[#593A24] hover:bg-[#F3D5A5]"
                >
                  {deleting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  Confirm Delete?
                </Button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmingDelete(false)}
                  className="text-xs font-semibold text-[#6A5B49] hover:text-[#3B2C20] disabled:opacity-50"
                >
                  Cancel
                </button>
              </>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                disabled={deleteDisabled}
                onClick={() => setConfirmingDelete(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </Button>
            )}

            {spiral.status === "failed" && (
              <Button
                variant="secondary"
                size="sm"
                disabled={retrying}
                onClick={() => void onRetry(spiral.id)}
                className="border-[#8C6239]/50 bg-[#EFE4D2] text-[#593A24] hover:bg-[#F3D5A5]"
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

      <CardContent className="space-y-4 pt-5">
        {spiral.errorMessage && (
          <div className="rounded-2xl border border-[#8C6239]/40 bg-[#EFE4D2] px-4 py-2.5 text-xs font-medium text-[#593A24]">
            {spiral.errorMessage}
          </div>
        )}

        {spiral.clusters.length > 0 && (
          <div className="space-y-4">
            <div
              aria-label="Topic clusters"
              className="flex flex-wrap gap-2 border-b border-[#D6C3A5] pb-3"
            >
              <button
                type="button"
                aria-pressed={activeClusterId === "all"}
                onClick={() => setSelectedClusterId("all")}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] ${
                  activeClusterId === "all"
                    ? "scale-[1.02] border-[#325033] bg-[#3F6240] text-[#FAF3E6] shadow-sm"
                    : "border-[#D1BC9E] bg-[#EFE4D2] text-[#593A24] hover:border-[#3F6240] hover:bg-[#E3ECE1]"
                }`}
              >
                {activeClusterId === "all" && <Leaf className="mr-1 inline h-3 w-3" />}
                All Topics{" "}
                <span className="ml-1 opacity-70">{spiral.tabs.length}</span>
              </button>
              {spiral.clusters.map((cluster) => (
                <button
                  key={cluster.id}
                  type="button"
                  aria-pressed={activeClusterId === cluster.id}
                  onClick={() => setSelectedClusterId(cluster.id)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] ${
                    activeClusterId === cluster.id
                      ? "scale-[1.02] border-[#325033] bg-[#3F6240] text-[#FAF3E6] shadow-sm"
                      : "border-[#D1BC9E] bg-[#EFE4D2] text-[#593A24] hover:border-[#3F6240] hover:bg-[#E3ECE1]"
                  }`}
                >
                  {activeClusterId === cluster.id && <Leaf className="mr-1 inline h-3 w-3" />}
                  {cluster.clusterTitle}
                  <span className="ml-1 opacity-70">{cluster.tabs.length}</span>
                </button>
              ))}
            </div>
            <div className="space-y-4">
              {visibleClusters.map((cluster, index) => (
                <div
                  key={cluster.id}
                  className="fade-slide-up relative space-y-3.5 rounded-2xl border border-[#D6C3A5] bg-[#FAF4E8] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]"
                  style={{ animationDelay: `${index * 45}ms` }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 font-serif text-base font-bold text-[#3B2C20]">
                      <Leaf className="h-4 w-4 shrink-0 text-[#3F6240]" />
                      <span>{cluster.clusterTitle}</span>
                    </h3>
                    {cluster.estimatedMinutesSaved > 0 && (
                      <LanternGlowBadge className="text-[11px] font-semibold">
                        <Clock className="h-3 w-3" />
                        {cluster.estimatedMinutesSaved} min saved
                      </LanternGlowBadge>
                    )}
                  </div>

                  {/* TL;DR Callout Box */}
                  <div className="rounded-2xl border border-[#3F6240]/20 bg-[#E3ECE1] px-4 py-3">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#3F6240]">
                      Field Note · TL;DR
                    </p>
                    <p className="mt-1 font-sans text-[15px] leading-relaxed text-[#3B2C20]">
                      {cluster.tldr}
                    </p>
                  </div>

                  {/* Key Takeaways */}
                  {cluster.keyTakeaways.length > 0 && (
                    <ul className="space-y-2.5">
                      {cluster.keyTakeaways.map((item, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2.5 font-sans text-sm leading-relaxed text-[#3B2C20]"
                        >
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#3F6240]" />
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
                    <div className="flex items-start gap-2.5 rounded-2xl border border-[#8C6239]/25 bg-[#EFE4D2] px-4 py-3 text-xs text-[#6A5B49]">
                      <Scale className="mt-0.5 h-4 w-4 shrink-0 text-[#8C6239]" />
                      <div className="font-sans text-[13px] leading-relaxed">
                        <span className="font-sans font-semibold text-[#593A24]">
                          Contradictions &amp; Nuance:{" "}
                        </span>
                        <span className="text-[#3B2C20]">
                          {cluster.contradictionsOrNuance}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {visibleTabs.length > 0 && (
          <div>
            <button
              type="button"
              onClick={() => setTabsExpanded((prev) => !prev)}
              className="flex items-center gap-1.5 text-xs font-semibold text-[#6A5B49] transition-colors hover:text-[#3B2C20]"
            >
              {tabsExpanded ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
              <BookOpen className="h-3.5 w-3.5 text-[#3F6240]" />
              <span>
                {tabsExpanded ? "Hide" : "Show"} captured source tabs (
                {visibleTabs.length})
              </span>
            </button>

            {tabsExpanded && (
              <div className="mt-3 grid gap-2">
                {visibleTabs.map((tab) => (
                  <SourceTabPill
                    key={tab.id}
                    tab={tab}
                    highlighted={highlightedTabNumber === tab.tabIndex + 1}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function SpiralsFeed({ initialSpirals, dbError }: SpiralsFeedProps) {
  const [spiralsList, setSpiralsList] = useState<SpiralDto[]>(initialSpirals);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [retryingIds, setRetryingIds] = useState<Set<string>>(new Set());
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
  const deletingIdsRef = useRef<Set<string>>(new Set());
  const deletedIdsRef = useRef<Set<string>>(new Set());
  const [fetchError, setFetchError] = useState<string | null>(dbError);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [confirmingClearAll, setConfirmingClearAll] = useState(false);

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
      setSpiralsList(
        data.spirals.filter(
          (spiral) =>
            !deletingIdsRef.current.has(spiral.id) &&
            !deletedIdsRef.current.has(spiral.id)
        )
      );
      setFetchError(null);
    } catch (err) {
      setFetchError(
        err instanceof Error ? err.message : "Failed to fetch spirals"
      );
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  const handleDeleteSpirals = useCallback(
    async (spiralIds: string[]) => {
      const uniqueIds = Array.from(new Set(spiralIds));
      const selectedSpirals = spiralsList.filter((spiral) =>
        uniqueIds.includes(spiral.id) &&
        !deletingIdsRef.current.has(spiral.id) &&
        !deletedIdsRef.current.has(spiral.id)
      );
      if (selectedSpirals.length === 0) return false;

      const idsToDelete = selectedSpirals.map((spiral) => spiral.id);
      const pendingIds = new Set(deletingIdsRef.current);
      idsToDelete.forEach((id) => pendingIds.add(id));
      deletingIdsRef.current = pendingIds;
      setDeletingIds(pendingIds);
      setDeleteError(null);
      setSpiralsList((current) =>
        current.filter((spiral) => !idsToDelete.includes(spiral.id))
      );

      const results = await Promise.all(
        selectedSpirals.map(async (spiral) => {
          try {
            const response = await fetch(`/api/spirals/${spiral.id}`, {
              method: "DELETE",
            });
            if (!response.ok) {
              const body = (await response.json().catch(() => ({}))) as {
                error?: string;
              };
              throw new Error(body.error ?? `HTTP ${response.status}`);
            }
            return { id: spiral.id, error: null as string | null };
          } catch (error) {
            return {
              id: spiral.id,
              error:
                error instanceof Error ? error.message : "Request failed",
            };
          }
        })
      );

      const failures = results.filter(
        (result): result is { id: string; error: string } =>
          result.error !== null
      );
      results
        .filter((result) => result.error === null)
        .forEach((result) => deletedIdsRef.current.add(result.id));

      if (failures.length > 0) {
        const failedIds = new Set(failures.map((failure) => failure.id));
        const failedSpirals = selectedSpirals.filter((spiral) =>
          failedIds.has(spiral.id)
        );
        setSpiralsList((current) =>
          [...current, ...failedSpirals].sort(
            (a, b) => Date.parse(b.sweptAt) - Date.parse(a.sweptAt)
          )
        );
        setDeleteError(
          failures
            .map(({ id, error }) => `${id.slice(0, 8)}: ${error}`)
            .join("; ")
        );
      }

      const remainingPendingIds = new Set(deletingIdsRef.current);
      idsToDelete.forEach((id) => remainingPendingIds.delete(id));
      deletingIdsRef.current = remainingPendingIds;
      setDeletingIds(remainingPendingIds);
      return failures.length === 0;
    },
    [spiralsList]
  );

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
    <div className="mx-auto max-w-[1500px] px-4 py-6 md:px-8 md:py-10">
      <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="min-w-0 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D6C3A5] pb-5">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#D6C3A5] bg-[#E3ECE1] shadow-inner">
            <CloverAccent className="h-10 w-10" />
          </div>
          <div>
            <h1 className="flex items-center gap-2 font-serif text-3xl font-semibold tracking-tight text-[#3B2C20]">
              Spirals Feed
            </h1>
            <p className="mt-0.5 text-sm text-[#6A5B49]">
              Your woodland research journal of swept pages and field
              notes.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="hidden items-center gap-2 text-xs sm:flex">
            <span className="rounded-full border border-[#D6C3A5] bg-[#FAF4E8] px-3 py-1 font-medium text-[#6A5B49] shadow-sm">
              {spiralsList.length}{" "}
              {spiralsList.length === 1 ? "spiral" : "spirals"}
            </span>
            <span className="rounded-full border border-[#D6C3A5] bg-[#FAF4E8] px-3 py-1 font-medium text-[#6A5B49] shadow-sm">
              {totalTabs} tabs
            </span>
            {totalMinutesSaved > 0 && (
              <LanternGlowBadge className="text-[11px] font-semibold">
                {totalMinutesSaved} min saved
              </LanternGlowBadge>
            )}
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => void refreshSpirals()}
            disabled={isRefreshing || deletingIds.size > 0}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>

          {confirmingClearAll ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                disabled={deletingIds.size > 0 || spiralsList.length === 0}
                onClick={() => {
                  setConfirmingClearAll(false);
                  void handleDeleteSpirals(
                    spiralsList.map((spiral) => spiral.id)
                  );
                }}
                className="border-[#8C6239]/50 bg-[#EFE4D2] text-[#593A24] hover:bg-[#F3D5A5]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Confirm Clear All
              </Button>
              <button
                type="button"
                onClick={() => setConfirmingClearAll(false)}
                className="text-xs font-semibold text-[#6A5B49] hover:text-[#3B2C20]"
              >
                Cancel
              </button>
            </>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              disabled={deletingIds.size > 0 || spiralsList.length === 0}
              onClick={() => setConfirmingClearAll(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear All
            </Button>
          )}
        </div>
      </header>

      {fetchError && (
        <div className="rounded-2xl border border-[#8C6239]/30 bg-[#EFE4D2] p-4 text-sm text-[#593A24]">
          <div className="flex items-center gap-2 font-semibold">
            <Terminal className="h-4 w-4" />
            Database connection required
          </div>
          <p className="mt-1 text-xs">
            Could not query PostgreSQL ({fetchError}). Start Postgres &amp;
            Redis with{" "}
            <code className="rounded bg-[#FAF4E8] px-1.5 py-0.5 font-mono text-[11px]">
              docker compose up -d
            </code>{" "}
            and run{" "}
            <code className="rounded bg-[#FAF4E8] px-1.5 py-0.5 font-mono text-[11px]">
              npm run db:migrate
            </code>
            .
          </p>
        </div>
      )}

      {deleteError && (
        <div
          role="alert"
          className="rounded-2xl border border-[#8C6239]/40 bg-[#EFE4D2] p-4 text-sm text-[#593A24]"
        >
          Could not delete one or more spirals: {deleteError}
        </div>
      )}

      {!fetchError && spiralsList.length === 0 && (
        <Card className="border-dashed border-[#D6C3A5] bg-[#FAF4E8]">
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <BurrowBunnyMascot className="h-24 w-28" />
            <h2 className="mt-4 font-serif text-lg font-bold text-[#3B2C20]">
              Your Burrow Index is empty
            </h2>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#6A5B49]">
              Load{" "}
              <code className="rounded bg-[#EFE4D2] px-1.5 py-0.5 font-mono text-[#593A24]">
                apps/extension/dist
              </code>{" "}
              in{" "}
              <code className="rounded bg-[#EFE4D2] px-1.5 py-0.5 font-mono text-[#593A24]">
                chrome://extensions
              </code>
              , then choose <strong>Gather Pages</strong> to
              sweep your open tabs.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="space-y-5">
        {spiralsList.map((spiral, index) => (
          <SpiralCard
            key={spiral.id}
            spiral={spiral}
            index={index}
            onRetry={handleRetrySpiral}
            retrying={retryingIds.has(spiral.id)}
            onDelete={(spiralId) => handleDeleteSpirals([spiralId])}
            deleting={deletingIds.has(spiral.id)}
            deleteDisabled={deletingIds.size > 0}
          />
        ))}
      </div>
        </section>

        <aside className="hidden xl:block">
          <Card className="sticky top-6 overflow-hidden border-[#8C6239]">
            <div className="wood-grain-panel relative flex h-56 items-end justify-center overflow-hidden px-6 pt-5">
              <div className="absolute inset-x-7 bottom-0 top-5 rounded-t-[999px] border-[7px] border-[#8C6239] bg-[#432A19]/65 shadow-inner" />
              <BotanicalSprig className="absolute bottom-4 left-3 z-10 h-14 w-14 -rotate-12 opacity-80" />
              <LanternGlowBadge className="absolute right-7 top-8 z-20 border-[#C97A2B]/50 bg-[#F3D5A5] p-2 shadow-[0_0_24px_rgba(243,213,165,0.5)]" />
              <BurrowBunnyMascot
                reading
                className="relative z-10 h-40 w-44"
              />
            </div>
            <CardContent className="space-y-4 p-5 pt-5">
              <div>
                <h2 className="font-serif text-xl font-semibold text-[#3B2C20]">
                  Your Burrow
                </h2>
                <p className="mt-1 text-xs text-[#6A5B49]">
                  A little map of what you have gathered.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-[#D6C3A5] bg-[#EFE4D2] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6A5B49]">
                    Spirals
                  </p>
                  <p className="mt-1 font-serif text-2xl font-semibold text-[#593A24]">
                    {spiralsList.length}
                  </p>
                </div>
                <div className="rounded-xl border border-[#D6C3A5] bg-[#EFE4D2] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6A5B49]">
                    Tabs Swept
                  </p>
                  <p className="mt-1 font-serif text-2xl font-semibold text-[#593A24]">
                    {totalTabs}
                  </p>
                </div>
                <div className="col-span-2 rounded-xl border border-[#C97A2B]/30 bg-[#F3D5A5]/60 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[#593A24]">
                    Minutes Saved
                  </p>
                  <p className="mt-1 font-serif text-2xl font-semibold text-[#593A24]">
                    {totalMinutesSaved}
                  </p>
                </div>
              </div>

              <Link
                href="/warren"
                className="flex items-center justify-center gap-2 rounded-full bg-[#3F6240] px-4 py-3 text-sm font-semibold text-[#FAF3E6] shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#325033] active:scale-[0.98]"
              >
                Explore Warren <ArrowRight className="h-4 w-4" />
              </Link>

              <div className="flex items-start gap-2 rounded-xl border border-[#D6C3A5] bg-[#FAF4E8] p-3">
                <CloverAccent className="h-8 w-7 shrink-0" />
                <p className="text-[11px] leading-relaxed text-[#6A5B49]">
                  <span className="font-semibold text-[#593A24]">Quick Tip:</span>{" "}
                  Choose a topic pill to focus on one cluster, or gather more
                  pages to deepen your map.
                </p>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
