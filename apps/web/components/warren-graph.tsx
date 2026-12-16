"use client";

import { useEffect, useState } from "react";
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
  Loader2,
  Network,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface ClusterNodeData extends Record<string, unknown> {
  kind: "cluster";
  clusterTitle: string;
  tldr: string;
  tabCount: number;
  estimatedMinutesSaved: number;
}

interface TabNodeData extends Record<string, unknown> {
  kind: "tab";
  title: string;
  domain: string;
  url: string;
  favIconUrl: string | null;
  excerpt: string | null;
  wordCount: number;
}

type WarrenNodeData = ClusterNodeData | TabNodeData;

function NodeFavicon({ src, domain }: { src: string | null; domain: string }) {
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

function ClusterNode({ data, selected }: NodeProps<Node<ClusterNodeData>>) {
  return (
    <div
      className={`min-w-[200px] max-w-[240px] rounded-xl border bg-zinc-900 px-3.5 py-2.5 shadow-md transition-colors ${
        selected ? "border-violet-400 ring-1 ring-violet-400/50" : "border-violet-500/50"
      }`}
    >
      <Handle type="source" position={Position.Bottom} className="!bg-violet-400" />
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-violet-400">
          <Layers className="h-3 w-3" />
          Cluster
        </span>
        <span className="rounded-full bg-zinc-800 px-2 py-0.5 font-mono text-[10px] text-zinc-300">
          {data.tabCount} {data.tabCount === 1 ? "tab" : "tabs"}
        </span>
      </div>
      <p className="mt-1 line-clamp-2 text-xs font-semibold text-zinc-100">
        {data.clusterTitle}
      </p>
    </div>
  );
}

function TabNode({ data, selected }: NodeProps<Node<TabNodeData>>) {
  return (
    <div
      className={`w-[200px] rounded-lg border bg-zinc-950 px-3 py-2 shadow-sm transition-colors ${
        selected ? "border-violet-400 ring-1 ring-violet-400/40" : "border-zinc-800"
      }`}
    >
      <Handle type="target" position={Position.Top} className="!bg-zinc-600" />
      <Handle type="source" position={Position.Bottom} className="!bg-violet-500" />
      <div className="flex items-center gap-2">
        <NodeFavicon src={data.favIconUrl} domain={data.domain} />
        <p className="truncate text-[11px] font-medium text-zinc-200">
          {data.title}
        </p>
      </div>
      <p className="mt-1 truncate font-mono text-[10px] text-zinc-500">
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] =
    useState<Node<WarrenNodeData> | null>(null);

  useEffect(() => {
    let active = true;
    async function loadGraph() {
      try {
        const res = await fetch("/api/graph", { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {
          nodes: Node<WarrenNodeData>[];
          edges: Edge[];
        };
        if (active) {
          setNodes(data.nodes);
          setEdges(data.edges);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load graph"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadGraph();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col md:h-screen">
      <header className="flex items-center justify-between border-b border-zinc-800/80 px-6 py-4">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-zinc-100">
            Warren
          </h1>
          <p className="text-xs text-zinc-400">
            Interactive knowledge graph connecting topic clusters, tabs, and
            cross-cluster semantic links.
          </p>
        </div>
        <span className="font-mono text-xs text-zinc-500">
          {nodes.length} nodes &middot; {edges.length} edges
        </span>
      </header>

      <div className="relative flex-1 bg-zinc-950">
        {loading && (
          <div className="flex h-full items-center justify-center gap-2 text-sm text-zinc-400">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading graph from Postgres...
          </div>
        )}

        {!loading && error && (
          <div className="flex h-full items-center justify-center p-6 text-sm text-amber-300">
            Could not load graph ({error}). Ensure PostgreSQL is running.
          </div>
        )}

        {!loading && !error && nodes.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <Network className="h-8 w-8 text-zinc-600" />
            <p className="mt-3 text-sm font-medium text-zinc-300">
              Your Warren is empty
            </p>
            <p className="mt-1 max-w-sm text-xs text-zinc-500">
              Sweep tabs with the Chrome extension to populate your knowledge
              graph.
            </p>
          </div>
        )}

        {!loading && !error && nodes.length > 0 && (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={NODE_TYPES}
            onNodeClick={(_event, node) => setSelectedNode(node)}
            onPaneClick={() => setSelectedNode(null)}
            fitView
            colorMode="dark"
            proOptions={{ hideAttribution: true }}
          >
            <Background color="#27272a" gap={20} />
            <Controls />
            <MiniMap
              nodeColor="#8b5cf6"
              maskColor="rgba(9, 9, 11, 0.75)"
              style={{ backgroundColor: "#09090b" }}
            />
          </ReactFlow>
        )}

        {/* Right-hand slide-over detail drawer */}
        {selectedNode && (
          <aside className="absolute right-0 top-0 z-20 flex h-full w-80 flex-col border-l border-zinc-800 bg-zinc-950/95 p-5 shadow-2xl backdrop-blur">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <span className="font-mono text-xs uppercase tracking-wider text-violet-400">
                {selectedNode.data.kind === "cluster"
                  ? "Topic Cluster"
                  : "Captured Tab"}
              </span>
              <button
                type="button"
                onClick={() => setSelectedNode(null)}
                className="rounded p-1 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
                aria-label="Close detail drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {selectedNode.data.kind === "cluster" ? (
              <div className="mt-4 flex-1 space-y-4 overflow-y-auto">
                <h2 className="text-base font-semibold text-zinc-100">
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
                <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    TL;DR
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-300">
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
                    <h2 className="text-sm font-semibold leading-snug text-zinc-100">
                      {selectedNode.data.title}
                    </h2>
                    <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
                      {selectedNode.data.domain}
                    </p>
                  </div>
                </div>

                {selectedNode.data.wordCount > 0 && (
                  <Badge variant="secondary">
                    {selectedNode.data.wordCount.toLocaleString()} words
                  </Badge>
                )}

                {selectedNode.data.excerpt && (
                  <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                      Excerpt
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                      {selectedNode.data.excerpt}
                    </p>
                  </div>
                )}

                <a
                  href={selectedNode.data.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-violet-500"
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
