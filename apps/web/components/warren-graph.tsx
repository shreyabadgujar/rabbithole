"use client";

import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import {
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  Clock,
  ExternalLink,
  Globe,
  Layers,
  Leaf,
  Loader2,
  Link2,
  Maximize2,
  Minimize2,
  Move,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { BotanicalSprig, BurrowBunnyMascot } from "@/components/WoodlandArt";

interface ClusterNodeData extends Record<string, unknown> {
  kind: "cluster";
  clusterTitle: string;
  tldr: string;
  tabCount: number;
  estimatedMinutesSaved: number;
}

interface RelatedTabData {
  title: string;
  domain: string;
  url: string;
  similarity: number;
}

interface TabNodeData extends Record<string, unknown> {
  kind: "tab";
  title: string;
  domain: string;
  url: string;
  favIconUrl: string | null;
  excerpt: string | null;
  wordCount: number;
  relatedTabs: RelatedTabData[];
}

type WarrenNodeData = ClusterNodeData | TabNodeData;

interface SpiralOption {
  id: string;
  title: string;
  createdAt: string;
  tabCount: number;
}

interface GraphResponse {
  nodes: Node<WarrenNodeData>[];
  edges: Edge[];
  spirals: SpiralOption[];
  selectedSpiralId: string;
}

interface HoveredEdge {
  similarity: number;
  sourceTitle: string;
  targetTitle: string;
  x: number;
  y: number;
}

function NodeFavicon({ src, domain }: { src: string | null; domain: string }) {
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

function ClusterNode({ data, selected }: NodeProps<Node<ClusterNodeData>>) {
  return (
    <div
      className={`min-w-[205px] max-w-[245px] rounded-2xl border bg-[#E3ECE1] px-4 py-3 shadow-md transition-all ${
        selected
          ? "border-[#C97A2B] ring-2 ring-[#C97A2B]/25"
          : "border-[#3F6240]/45"
      }`}
    >
      <Handle type="source" position={Position.Bottom} className="!bg-[#3F6240]" />
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#3F6240]">
          <Layers className="h-3 w-3" />
          Cluster
        </span>
        <span className="rounded-full bg-[#FAF4E8] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#3F6240]">
          {data.tabCount} {data.tabCount === 1 ? "tab" : "tabs"}
        </span>
      </div>
      <p className="mt-1.5 line-clamp-2 text-xs font-bold text-[#3B2C20]">
        {data.clusterTitle}
      </p>
    </div>
  );
}

function TabNode({ data, selected }: NodeProps<Node<TabNodeData>>) {
  return (
    <div
      className={`w-[205px] rounded-2xl border bg-[#FAF4E8] px-3.5 py-2.5 shadow-sm transition-all ${
        selected
          ? "border-[#C97A2B] ring-2 ring-[#C97A2B]/25"
          : "border-[#D6C3A5]"
      }`}
    >
      <Handle type="target" position={Position.Top} className="!bg-[#3F6240]" />
      <Handle type="source" position={Position.Bottom} className="!bg-[#8C6239]" />
      <div className="flex items-center gap-2">
        <NodeFavicon src={data.favIconUrl} domain={data.domain} />
        <p className="truncate text-[11px] font-semibold text-[#3B2C20]">
          {data.title}
        </p>
      </div>
      <p className="mt-1 truncate font-mono text-[10px] text-[#6A5B49]">
        {data.domain}
      </p>
    </div>
  );
}

const NODE_TYPES = {
  clusterNode: ClusterNode,
  tabNode: TabNode,
};

export function WarrenGraph() {
  const [nodes, setNodes] = useState<Node<WarrenNodeData>[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [spirals, setSpirals] = useState<SpiralOption[]>([]);
  const [selectedSpiralId, setSelectedSpiralId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] =
    useState<Node<WarrenNodeData> | null>(null);
  const [showCrossLinks, setShowCrossLinks] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hoveredEdge, setHoveredEdge] = useState<HoveredEdge | null>(null);
  const fitViewRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let active = true;
    async function loadGraph() {
      setLoading(true);
      setError(null);
      const query = selectedSpiralId
        ? `?spiralId=${encodeURIComponent(selectedSpiralId)}`
        : "";

      try {
        const res = await fetch(`/api/graph${query}`, { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as GraphResponse;
        if (active) {
          setNodes(data.nodes);
          setEdges(data.edges);
          setSpirals(data.spirals);
          if (!selectedSpiralId) {
            setSelectedSpiralId(data.selectedSpiralId);
          }
          setHoveredEdge(null);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load graph");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadGraph();
    return () => {
      active = false;
    };
  }, [selectedSpiralId]);

  useEffect(() => {
    if (!isFullscreen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsFullscreen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFullscreen]);

  useEffect(() => {
    if (loading || nodes.length === 0) return;

    const frame = window.requestAnimationFrame(() => {
      fitViewRef.current?.();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isFullscreen, loading, nodes]);

  const handleEdgeHover = (event: ReactMouseEvent, edge: Edge) => {
    const data = edge.data;
    if (
      !data ||
      data.kind !== "semantic" ||
      typeof data.similarity !== "number"
    ) {
      setHoveredEdge(null);
      return;
    }

    setHoveredEdge({
      similarity: data.similarity,
      sourceTitle: typeof data.sourceTitle === "string" ? data.sourceTitle : "",
      targetTitle: typeof data.targetTitle === "string" ? data.targetTitle : "",
      x: event.clientX,
      y: event.clientY,
    });
  };

  const visibleEdges = edges
    .filter((edge) => showCrossLinks || edge.data?.kind !== "semantic")
    .map((edge) => ({
      ...edge,
      style: {
        ...edge.style,
        stroke: edge.data?.kind === "semantic" ? "#8C6239" : "#D6C3A5",
      },
    }));
  const semanticEdgeCount = edges.filter(
    (edge) => edge.data?.kind === "semantic"
  ).length;

  return (
    <div
      className={
        isFullscreen
          ? "fixed inset-0 z-50 flex h-screen flex-col bg-[#EFE5D5]"
          : "flex h-[calc(100vh-3.5rem)] flex-col bg-[#EFE5D5] md:h-screen"
      }
    >
      <header className="flex flex-col gap-3 border-b border-[#D6C3A5] bg-[#FAF4E8]/95 px-4 py-3 backdrop-blur-sm md:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="flex items-center gap-2 font-serif text-xl font-semibold tracking-tight text-[#3B2C20]">
            <BotanicalSprig className="h-9 w-9" />
            Warren
          </h1>
          <p className="text-xs text-[#6A5B49]">
            A meadow map of your swept pages and related ideas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="warren-spiral" className="sr-only">
            Select a swept session
          </label>
          <select
            id="warren-spiral"
            value={selectedSpiralId}
            onChange={(event) => {
              setSelectedNode(null);
              setSelectedSpiralId(event.target.value);
            }}
            className="wood-grain-panel min-w-[220px] rounded-xl border border-[#8C6239] px-3 py-2 text-sm font-semibold text-[#FAF3E6] shadow-md outline-none focus:border-[#C97A2B] focus:ring-2 focus:ring-[#F3D5A5]/25"
          >
            {!selectedSpiralId && (
              <option value="" disabled>
                Loading swept sessions...
              </option>
            )}
            <option value="all">All Sweeps</option>
            {spirals.map((spiral) => (
              <option key={spiral.id} value={spiral.id}>
                {spiral.title} · {spiral.tabCount}{" "}
                {spiral.tabCount === 1 ? "tab" : "tabs"}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowCrossLinks((show) => !show)}
            aria-pressed={showCrossLinks}
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
              showCrossLinks
                ? "border-[#3F6240]/35 bg-[#E3ECE1] text-[#3F6240]"
                  : "border-[#D6C3A5] bg-[#FAF4E8] text-[#6A5B49]"
            }`}
          >
            <Link2 className="h-4 w-4" />
            Show Cross-Links
          </button>

          <button
            type="button"
            onClick={() => fitViewRef.current?.()}
            disabled={nodes.length === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-[#8C6239]/60 bg-[#EFE4D2] px-3 py-2 text-xs font-semibold text-[#593A24] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#F3D5A5] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Move className="h-4 w-4" />
            Fit View
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((fullscreen) => !fullscreen)}
            aria-label={
              isFullscreen ? "Minimize Full Screen" : "Maximize Full Screen"
            }
            className="inline-flex items-center gap-2 rounded-xl bg-[#3F6240] px-3.5 py-2 text-xs font-semibold text-[#FAF3E6] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#325033] active:scale-[0.98]"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
            {isFullscreen ? "Minimize" : "Maximize Full Screen"}
          </button>

          <span className="rounded-full border border-[#D6C3A5] bg-[#FAF4E8] px-3 py-2 font-mono text-[11px] text-[#6A5B49]">
            {nodes.length} nodes ·{" "}
            {showCrossLinks ? edges.length : edges.length - semanticEdgeCount}{" "}
            edges
          </span>
          <BurrowBunnyMascot className="hidden h-10 w-12 opacity-90 xl:block" />
        </div>
      </header>

      <div className="relative min-h-0 flex-1 overflow-hidden bg-[#EFE5D5]">
        {loading && (
          <div className="absolute inset-0 z-30 flex items-center justify-center gap-2 bg-[#EFE5D5]/80 text-sm text-[#6A5B49]">
            <Loader2 className="h-4 w-4 animate-spin text-[#3F6240]" />
            Mapping your warren...
          </div>
        )}

        {!loading && error && (
          <div className="flex h-full items-center justify-center p-6 text-sm text-[#593A24]">
            Could not load graph ({error}). Ensure PostgreSQL is running.
          </div>
        )}

        {!loading && !error && nodes.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <BurrowBunnyMascot className="h-24 w-28" />
            <p className="mt-3 font-serif text-lg font-bold text-[#3B2C20]">
              Your Warren is empty
            </p>
            <p className="mt-1 max-w-sm text-xs text-[#6A5B49]">
              Complete a sweep with the Chrome extension to grow your meadow.
            </p>
          </div>
        )}

        {!loading && !error && nodes.length > 0 && (
          <ReactFlow
            nodes={nodes}
            edges={visibleEdges}
            nodeTypes={NODE_TYPES}
            onNodeClick={(_event, node) => setSelectedNode(node)}
            onPaneClick={() => setSelectedNode(null)}
            onEdgeMouseEnter={handleEdgeHover}
            onEdgeMouseMove={handleEdgeHover}
            onEdgeMouseLeave={() => setHoveredEdge(null)}
            onInit={(instance) => {
              fitViewRef.current = () => {
                void instance.fitView({ padding: 0.2 });
              };
            }}
            fitView
            fitViewOptions={{ padding: 0.2 }}
            colorMode="light"
            proOptions={{ hideAttribution: true }}
          >
            <Background color="#D6C3A5" gap={22} />
            <Controls />
            <MiniMap
              nodeColor={(node) =>
                node.type === "clusterNode" ? "#3F6240" : "#D6C3A5"
              }
              maskColor="rgba(239, 229, 213, 0.75)"
              style={{ backgroundColor: "#FAF4E8", border: "1px solid #D6C3A5" }}
            />
          </ReactFlow>
        )}

        <div className="absolute left-4 top-4 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-[#D6C3A5] bg-[#FAF4E8]/95 px-3.5 py-2.5 text-[11px] text-[#6A5B49] shadow-md backdrop-blur-sm">
          <span className="inline-flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-[#3F6240]" />
            Sage Hub = Topic Cluster
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-3 w-4 rounded-sm border border-[#D6C3A5] bg-[#FAF4E8]" />
            Cream Card = Saved Page
          </span>
          <span className="inline-flex items-center gap-2">
            <span
              className="w-5"
              style={{ borderTop: "2px dashed #8C6239" }}
            />
            Dashed Line = Related Concept
          </span>
        </div>

        {hoveredEdge && (
          <div
            className="pointer-events-none fixed z-[60] max-w-xs rounded-lg bg-[#593A24] px-3 py-2 text-[11px] text-[#FAF3E6] shadow-lg"
            style={{ left: hoveredEdge.x + 12, top: hoveredEdge.y + 12 }}
          >
            <p className="max-w-[240px] truncate font-semibold">
              {hoveredEdge.sourceTitle} ↔ {hoveredEdge.targetTitle}
            </p>
            <p className="mt-0.5 text-[#F3D5A5]">
              Similarity: {(hoveredEdge.similarity * 100).toFixed(2)}%
            </p>
          </div>
        )}

        {/* Right-hand slide-over detail drawer */}
        {selectedNode && (
          <aside className="absolute right-0 top-0 z-20 flex h-full w-80 max-w-[90vw] flex-col border-l border-[#D6C3A5] bg-[#FAF4E8]/95 p-5 shadow-2xl backdrop-blur">
            <div className="flex items-center justify-between border-b border-[#D6C3A5] pb-3">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#3F6240]">
                {selectedNode.data.kind === "cluster"
                  ? "Topic Cluster"
                  : "Captured Tab"}
              </span>
              <button
                type="button"
                onClick={() => setSelectedNode(null)}
                className="rounded-full p-1 text-[#6A5B49] hover:bg-[#E3ECE1] hover:text-[#3B2C20]"
                aria-label="Close detail drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {selectedNode.data.kind === "cluster" ? (
              <div className="mt-4 flex-1 space-y-4 overflow-y-auto">
                <h2 className="font-serif text-base font-bold text-[#3B2C20]">
                  {selectedNode.data.clusterTitle}
                </h2>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="secondary">
                    {selectedNode.data.tabCount}{" "}
                    {selectedNode.data.tabCount === 1 ? "tab" : "tabs"}
                  </Badge>
                  {selectedNode.data.estimatedMinutesSaved > 0 && (
                    <Badge variant="completed">
                      <Clock className="h-3 w-3" />
                      {selectedNode.data.estimatedMinutesSaved} min saved
                    </Badge>
                  )}
                </div>
                <div className="rounded-2xl border border-[#3F6240]/20 bg-[#E3ECE1] p-3.5">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#3F6240]">
                    TL;DR
                  </p>
                  <p className="mt-1 font-serif text-xs leading-relaxed text-[#3B2C20]">
                    {selectedNode.data.tldr}
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-4 flex-1 space-y-4 overflow-y-auto">
                <div className="flex items-start gap-2.5">
                  <NodeFavicon
                    src={selectedNode.data.favIconUrl}
                    domain={selectedNode.data.domain}
                  />
                  <div>
                    <h2 className="font-serif text-sm font-bold leading-snug text-[#3B2C20]">
                      {selectedNode.data.title}
                    </h2>
                    <p className="mt-0.5 font-mono text-[11px] text-[#6A5B49]">
                      {selectedNode.data.domain}
                    </p>
                  </div>
                </div>

                {selectedNode.data.wordCount > 0 && (
                  <Badge variant="secondary">
                    {selectedNode.data.wordCount.toLocaleString()} words
                  </Badge>
                )}

                {selectedNode.data.relatedTabs.length > 0 && (
                  <section className="rounded-2xl border border-[#D6C3A5] bg-[#FAF4E8] p-3.5">
                    <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#3F6240]">
                      Related concepts
                    </p>
                    <div className="space-y-2">
                      {selectedNode.data.relatedTabs.map((related, index) => (
                        <a
                          key={`${related.url}-${index}`}
                          href={related.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block rounded-xl bg-[#EFE5D5] p-2.5 transition-colors hover:bg-[#E3ECE1]"
                        >
                          <span className="flex items-start justify-between gap-2">
                            <span className="line-clamp-2 text-xs font-semibold text-[#3B2C20]">
                              {related.title}
                            </span>
                            <span className="shrink-0 rounded-full border border-[#C97A2B]/35 bg-[#F3D5A5] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#593A24]">
                              {(related.similarity * 100).toFixed(2)}%
                            </span>
                          </span>
                          <span className="mt-1 block font-mono text-[10px] text-[#6A5B49]">
                            {related.domain}
                          </span>
                        </a>
                      ))}
                    </div>
                  </section>
                )}

                {selectedNode.data.excerpt && (
                  <div className="rounded-2xl border border-[#D6C3A5] bg-[#EFE5D5] p-3.5">
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6A5B49]">
                      Excerpt
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#6A5B49]">
                      {selectedNode.data.excerpt}
                    </p>
                  </div>
                )}

                <a
                  href={selectedNode.data.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#3F6240] px-4 py-2.5 text-xs font-semibold text-[#FAF3E6] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#325033] active:scale-[0.98]"
                >
                  Open Original Tab
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
