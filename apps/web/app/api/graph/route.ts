import { NextResponse } from "next/server";
import { desc, getDb, clusters, spirals, tabs } from "@rabbithole/db";

export const dynamic = "force-dynamic";

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;

  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export async function GET() {
  const db = getDb();

  try {
    const [spiralRows, clusterRows, tabRows] = await Promise.all([
      db.select().from(spirals).orderBy(desc(spirals.sweptAt)).limit(20),
      db.select().from(clusters).orderBy(desc(clusters.createdAt)),
      db
        .select({
          id: tabs.id,
          spiralId: tabs.spiralId,
          clusterId: tabs.clusterId,
          title: tabs.title,
          domain: tabs.domain,
          url: tabs.url,
          favIconUrl: tabs.favIconUrl,
          excerpt: tabs.excerpt,
          wordCount: tabs.wordCount,
          embedding: tabs.embedding,
        })
        .from(tabs)
        .limit(200),
    ]);

    const nodes: Array<Record<string, unknown>> = [];
    const edges: Array<Record<string, unknown>> = [];

    const tabsByCluster = new Map<string, typeof tabRows>();
    for (const tab of tabRows) {
      if (tab.clusterId) {
        const list = tabsByCluster.get(tab.clusterId) ?? [];
        list.push(tab);
        tabsByCluster.set(tab.clusterId, list);
      }
    }

    const clusterIds = new Set(clusterRows.map((c) => c.id));
    const positionedTabs = new Set<string>();

    if (clusterRows.length > 0) {
      clusterRows.forEach((cluster, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        const hubX = col * 520 + 220;
        const hubY = row * 420 + 60;
        const memberTabs = tabsByCluster.get(cluster.id) ?? [];

        nodes.push({
          id: `cluster-${cluster.id}`,
          type: "clusterNode",
          position: { x: hubX, y: hubY },
          data: {
            kind: "cluster",
            clusterTitle: cluster.clusterTitle,
            tldr: cluster.tldr,
            tabCount: memberTabs.length,
            estimatedMinutesSaved: cluster.estimatedMinutesSaved,
          },
        });

        memberTabs.forEach((tab, tIdx) => {
          positionedTabs.add(tab.id);
          const angle =
            (tIdx / Math.max(1, memberTabs.length)) * Math.PI * 2 -
            Math.PI / 2;
          const radius = 175;
          const leafX = hubX + Math.cos(angle) * radius;
          const leafY = hubY + 120 + Math.sin(angle) * (radius * 0.65);

          nodes.push({
            id: `tab-${tab.id}`,
            type: "tabNode",
            position: { x: leafX, y: leafY },
            data: {
              kind: "tab",
              title: tab.title,
              domain: tab.domain,
              url: tab.url,
              favIconUrl: tab.favIconUrl,
              excerpt: tab.excerpt,
              wordCount: tab.wordCount,
            },
          });

          edges.push({
            id: `edge-cluster-${cluster.id}-${tab.id}`,
            source: `cluster-${cluster.id}`,
            target: `tab-${tab.id}`,
            style: { stroke: "#3f3f46", strokeWidth: 1.25 },
          });
        });
      });
    } else {
      spiralRows.forEach((spiral, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        nodes.push({
          id: `spiral-${spiral.id}`,
          type: "clusterNode",
          position: { x: col * 420 + 120, y: row * 340 + 40 },
          data: {
            kind: "cluster",
            clusterTitle:
              spiral.title ?? `Spiral (${spiral.tabCount} tabs)`,
            tldr: `Status: ${spiral.status}`,
            tabCount: spiral.tabCount,
            estimatedMinutesSaved: spiral.estimatedMinutesSaved,
          },
        });
      });
    }

    // Place any unclustered tabs cleanly below
    const unclusteredTabs = tabRows.filter((t) => !positionedTabs.has(t.id));
    unclusteredTabs.forEach((tab, idx) => {
      const col = idx % 4;
      const row = Math.floor(idx / 4);
      nodes.push({
        id: `tab-${tab.id}`,
        type: "tabNode",
        position: { x: col * 240 + 40, y: row * 110 + 380 },
        data: {
          kind: "tab",
          title: tab.title,
          domain: tab.domain,
          url: tab.url,
          favIconUrl: tab.favIconUrl,
          excerpt: tab.excerpt,
          wordCount: tab.wordCount,
        },
      });

      if (!tab.clusterId || !clusterIds.has(tab.clusterId)) {
        edges.push({
          id: `edge-spiral-${tab.spiralId}-${tab.id}`,
          source: `spiral-${tab.spiralId}`,
          target: `tab-${tab.id}`,
          style: { stroke: "#3f3f46", strokeWidth: 1 },
        });
      }
    });

    // Cross-cluster semantic similarity edges (cosine similarity >= 0.78)
    const embeddedTabs = tabRows.filter(
      (t) => Array.isArray(t.embedding) && t.embedding.length > 0 && t.clusterId
    );

    for (let i = 0; i < embeddedTabs.length; i++) {
      const tabA = embeddedTabs[i]!;
      for (let j = i + 1; j < embeddedTabs.length; j++) {
        const tabB = embeddedTabs[j]!;
        if (tabA.clusterId === tabB.clusterId) continue;

        const sim = cosineSimilarity(tabA.embedding!, tabB.embedding!);
        if (sim >= 0.78) {
          edges.push({
            id: `edge-semantic-${tabA.id}-${tabB.id}`,
            source: `tab-${tabA.id}`,
            target: `tab-${tabB.id}`,
            animated: true,
            style: {
              stroke: "#8b5cf6",
              strokeWidth: 1.5,
              strokeDasharray: "5 5",
            },
            label: `${Math.round(sim * 100)}%`,
            labelStyle: { fill: "#c4b5fd", fontSize: 10 },
            labelBgStyle: { fill: "#09090b", fillOpacity: 0.85 },
          });
        }
      }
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
