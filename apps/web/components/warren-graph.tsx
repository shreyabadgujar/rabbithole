"use client";

import { useEffect, useState } from "react";
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Loader2, Network } from "lucide-react";

export function WarrenGraph() {
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadGraph() {
      try {
        const res = await fetch("/api/graph", { cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { nodes: Node[]; edges: Edge[] };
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
            Interactive knowledge graph connecting spirals, topic clusters, and
            tabs.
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
      </div>
    </div>
  );
}
