import { NextResponse } from "next/server";
import { asc, desc, eq, getDb, inArray, clusters, spirals, tabs } from "@rabbithole/db";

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

export async function GET(request: Request) {
  try {
    const db = getDb();
    const completedSpirals = await db
      .select()
      .from(spirals)
      .where(eq(spirals.status, "completed"))
      .orderBy(desc(spirals.sweptAt));

    const requestedSpiralId = new URL(request.url).searchParams.get("spiralId");
    const selectedSpiralId =
      requestedSpiralId ?? completedSpirals[0]?.id ?? "all";

    if (
      selectedSpiralId !== "all" &&
      !completedSpirals.some((spiral) => spiral.id === selectedSpiralId)
    ) {
      return NextResponse.json({ error: "Completed spiral not found" }, { status: 404 });
    }

    const selectedSpirals =
      selectedSpiralId === "all"
        ? completedSpirals
        : completedSpirals.filter((spiral) => spiral.id === selectedSpiralId);
    const selectedSpiralIds = selectedSpirals.map((spiral) => spiral.id);

    const [clusterRows, tabRows] =
      selectedSpiralIds.length > 0
        ? await Promise.all([
            db
              .select()
              .from(clusters)
              .where(inArray(clusters.spiralId, selectedSpiralIds)),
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
              .where(inArray(tabs.spiralId, selectedSpiralIds)),
          ])
        : [[], []];

    const nodes: Array<Record<string, unknown>> = [];
    const edges: Array<Record<string, unknown>> = [];

    type GraphTab = (typeof tabRows)[number];
    type RelatedTab = {
      title: string;
      domain: string;
      url: string;
      similarity: number;
    };
    const relatedTabsById = new Map<string, RelatedTab[]>();

    const embeddedTabs = tabRows.filter(
      (tab) =>
        Array.isArray(tab.embedding) &&
        tab.embedding.length > 0 &&
        tab.clusterId !== null
    );
    const semanticCandidates: Array<{
      tabA: GraphTab;
      tabB: GraphTab;
      similarity: number;
    }> = [];

    for (let i = 0; i < embeddedTabs.length; i++) {
      const tabA = embeddedTabs[i]!;
      for (let j = i + 1; j < embeddedTabs.length; j++) {
        const tabB = embeddedTabs[j]!;
        if (
          tabA.clusterId === tabB.clusterId ||
          tabA.url === tabB.url
        ) {
          continue;
        }

        const similarity = cosineSimilarity(tabA.embedding!, tabB.embedding!);
        if (similarity >= 0.8) {
          semanticCandidates.push({ tabA, tabB, similarity });
        }
      }
    }

    semanticCandidates.sort(
      (a, b) =>
        b.similarity - a.similarity ||
        a.tabA.id.localeCompare(b.tabA.id) ||
        a.tabB.id.localeCompare(b.tabB.id)
    );

    const semanticEdges: Array<Record<string, unknown>> = [];
    const degreeByTabId = new Map<string, number>();
    for (const candidate of semanticCandidates) {
      const degreeA = degreeByTabId.get(candidate.tabA.id) ?? 0;
      const degreeB = degreeByTabId.get(candidate.tabB.id) ?? 0;
      if (degreeA >= 2 || degreeB >= 2) continue;

      degreeByTabId.set(candidate.tabA.id, degreeA + 1);
      degreeByTabId.set(candidate.tabB.id, degreeB + 1);

      const relatedA = relatedTabsById.get(candidate.tabA.id) ?? [];
      relatedA.push({
        title: candidate.tabB.title,
        domain: candidate.tabB.domain,
        url: candidate.tabB.url,
        similarity: candidate.similarity,
      });
      relatedTabsById.set(candidate.tabA.id, relatedA);

      const relatedB = relatedTabsById.get(candidate.tabB.id) ?? [];
      relatedB.push({
        title: candidate.tabA.title,
        domain: candidate.tabA.domain,
        url: candidate.tabA.url,
        similarity: candidate.similarity,
      });
      relatedTabsById.set(candidate.tabB.id, relatedB);

      semanticEdges.push({
        id: `edge-semantic-${candidate.tabA.id}-${candidate.tabB.id}`,
        source: `tab-${candidate.tabA.id}`,
        target: `tab-${candidate.tabB.id}`,
        data: {
          kind: "semantic",
          similarity: candidate.similarity,
          sourceTitle: candidate.tabA.title,
          targetTitle: candidate.tabB.title,
        },
        style: {
          stroke: "#E07A5F",
          strokeWidth: 1.5,
          strokeDasharray: "5 5",
        },
      });
    }

    const tabsByCluster = new Map<string, typeof tabRows>();
    for (const tab of tabRows) {
      if (tab.clusterId) {
        const list = tabsByCluster.get(tab.clusterId) ?? [];
        list.push(tab);
        tabsByCluster.set(tab.clusterId, list);
      }
    }

    const clusterIds = new Set(clusterRows.map((cluster) => cluster.id));
    const orderedSpiralIds = new Map(
      selectedSpirals.map((spiral, index) => [spiral.id, index])
    );
    const orderedClusters = [...clusterRows].sort(
      (a, b) =>
        (orderedSpiralIds.get(a.spiralId) ?? 0) -
          (orderedSpiralIds.get(b.spiralId) ?? 0) ||
        a.clusterIndex - b.clusterIndex
    );

    const hubs: Array<{
      id: string;
      clusterTitle: string;
      tldr: string;
      tabCount: number;
      estimatedMinutesSaved: number;
      memberTabs: GraphTab[];
    }> = orderedClusters.map((cluster) => ({
      id: cluster.id,
      clusterTitle: cluster.clusterTitle,
      tldr: cluster.tldr,
      tabCount: (tabsByCluster.get(cluster.id) ?? []).length,
      estimatedMinutesSaved: cluster.estimatedMinutesSaved,
      memberTabs: tabsByCluster.get(cluster.id) ?? [],
    }));

    for (const spiral of selectedSpirals) {
      const unclusteredTabs = tabRows.filter(
        (tab) =>
          tab.spiralId === spiral.id &&
          (!tab.clusterId || !clusterIds.has(tab.clusterId))
      );
      const hasClusters = orderedClusters.some(
        (cluster) => cluster.spiralId === spiral.id
      );

      if (unclusteredTabs.length > 0 || !hasClusters) {
        hubs.push({
          id: `spiral-${spiral.id}`,
          clusterTitle:
            unclusteredTabs.length > 0
              ? "Saved pages"
              : spiral.title ?? "Completed sweep",
          tldr:
            unclusteredTabs.length > 0
              ? "Pages not assigned to a topic cluster."
              : "This completed sweep has no topic clusters.",
          tabCount:
            unclusteredTabs.length > 0
              ? unclusteredTabs.length
              : spiral.tabCount,
          estimatedMinutesSaved: spiral.estimatedMinutesSaved,
          memberTabs: unclusteredTabs,
        });
      }
    }

    hubs.forEach((hub, hubIndex) => {
      const hubX = hubIndex * 480;
      nodes.push({
        id: `cluster-${hub.id}`,
        type: "clusterNode",
        position: { x: hubX, y: 40 },
        data: {
          kind: "cluster",
          clusterTitle: hub.clusterTitle,
          tldr: hub.tldr,
          tabCount: hub.tabCount,
          estimatedMinutesSaved: hub.estimatedMinutesSaved,
        },
      });

      hub.memberTabs.forEach((tab, index) => {
        nodes.push({
          id: `tab-${tab.id}`,
          type: "tabNode",
          position: {
            x: hubX + (index % 2 === 0 ? -120 : 120),
            y: 230 + Math.floor(index / 2) * 115,
          },
          data: {
            kind: "tab",
            title: tab.title,
            domain: tab.domain,
            url: tab.url,
            favIconUrl: tab.favIconUrl,
            excerpt: tab.excerpt,
            wordCount: tab.wordCount,
            relatedTabs: relatedTabsById.get(tab.id) ?? [],
          },
        });

        edges.push({
          id: `edge-cluster-${hub.id}-${tab.id}`,
          source: `cluster-${hub.id}`,
          target: `tab-${tab.id}`,
          style: { stroke: "#A9B9A8", strokeWidth: 1.25 },
        });
      });
    });

    edges.push(...semanticEdges);

    return NextResponse.json({
      nodes,
      edges,
      spirals: completedSpirals.map((spiral) => ({
        id: spiral.id,
        title: spiral.title ?? `Spiral (${spiral.tabCount} tabs)`,
        createdAt: spiral.createdAt.toISOString(),
        tabCount: spiral.tabCount,
      })),
      selectedSpiralId,
    });
  } catch (error) {
    console.error("[GET /api/graph] Error:", error);
    return NextResponse.json(
      { error: "Failed to load graph" },
      { status: 500 }
    );
  }
}
