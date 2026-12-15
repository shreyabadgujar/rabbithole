import { NextResponse } from "next/server";
import { desc, getDb, clusters, spirals, tabRelations, tabs } from "@rabbithole/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();

  try {
    const [spiralRows, clusterRows, tabRows, relationRows] = await Promise.all([
      db.select().from(spirals).orderBy(desc(spirals.sweptAt)).limit(15),
      db.select().from(clusters),
      db
        .select({
          id: tabs.id,
          spiralId: tabs.spiralId,
          clusterId: tabs.clusterId,
          title: tabs.title,
          domain: tabs.domain,
          url: tabs.url,
          wordCount: tabs.wordCount,
        })
        .from(tabs)
        .limit(150),
      db.select().from(tabRelations).limit(300),
    ]);

    const nodes: Array<Record<string, unknown>> = [];
    const edges: Array<Record<string, unknown>> = [];

    const clusterIds = new Set(clusterRows.map((c) => c.id));

    if (clusterRows.length > 0) {
      clusterRows.forEach((cluster, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        nodes.push({
          id: `cluster-${cluster.id}`,
          type: "default",
          position: { x: col * 380 + 80, y: row * 320 + 40 },
          data: {
            label: `${cluster.clusterTitle} (${cluster.estimatedMinutesSaved}m saved)`,
            kind: "cluster",
          },
          style: {
            background: "#18181b",
            color: "#fafafa",
            border: "1px solid #8b5cf6",
            borderRadius: "10px",
            padding: "10px 14px",
            fontSize: "12px",
            fontWeight: 600,
          },
        });
      });
    } else {
      spiralRows.forEach((spiral, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        nodes.push({
          id: `spiral-${spiral.id}`,
          type: "default",
          position: { x: col * 380 + 80, y: row * 320 + 40 },
          data: {
            label:
              spiral.title ??
              `Spiral (${spiral.tabCount} tabs · ${spiral.status})`,
            kind: "spiral",
          },
          style: {
            background: "#18181b",
            color: "#fafafa",
            border: "1px solid #f59e0b",
            borderRadius: "10px",
            padding: "10px 14px",
            fontSize: "12px",
            fontWeight: 600,
          },
        });
      });
    }

    tabRows.forEach((tab, idx) => {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      nodes.push({
        id: `tab-${tab.id}`,
        position: { x: col * 240 + 40, y: row * 120 + 180 },
        data: {
          label: `${tab.domain}: ${tab.title.slice(0, 42)}${tab.title.length > 42 ? "..." : ""}`,
          url: tab.url,
          kind: "tab",
        },
        style: {
          background: "#09090b",
          color: "#d4d4d8",
          border: "1px solid #27272a",
          borderRadius: "8px",
          padding: "8px 12px",
          fontSize: "11px",
          width: 210,
        },
      });

      if (tab.clusterId && clusterIds.has(tab.clusterId)) {
        edges.push({
          id: `edge-cluster-${tab.clusterId}-${tab.id}`,
          source: `cluster-${tab.clusterId}`,
          target: `tab-${tab.id}`,
          style: { stroke: "#52525b" },
        });
      } else {
        edges.push({
          id: `edge-spiral-${tab.spiralId}-${tab.id}`,
          source: `spiral-${tab.spiralId}`,
          target: `tab-${tab.id}`,
          style: { stroke: "#3f3f46" },
        });
      }
    });

    for (const rel of relationRows) {
      edges.push({
        id: `edge-rel-${rel.id}`,
        source: `tab-${rel.sourceTabId}`,
        target: `tab-${rel.targetTabId}`,
        animated: true,
        style: { stroke: "#8b5cf6", strokeWidth: 1.5 },
        label: `${Math.round(rel.similarity * 100)}%`,
      });
    }

    return NextResponse.json({ nodes, edges });
  } catch (error) {
    console.error("[GET /api/graph] Error:", error);
    return NextResponse.json(
      { error: "Failed to load graph" },
      { status: 500 }
    );
  }
}
