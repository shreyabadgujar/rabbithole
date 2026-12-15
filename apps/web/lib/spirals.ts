import { asc, desc, getDb, spirals, clusters, tabs } from "@rabbithole/db";
import type {
  SpiralClusterDto,
  SpiralDto,
  SpiralTabDto,
} from "@rabbithole/shared";

export async function fetchAllSpirals(): Promise<SpiralDto[]> {
  const db = getDb();

  const [spiralRows, clusterRows, tabRows] = await Promise.all([
    db.select().from(spirals).orderBy(desc(spirals.sweptAt)),
    db.select().from(clusters).orderBy(asc(clusters.clusterIndex)),
    db
      .select({
        id: tabs.id,
        spiralId: tabs.spiralId,
        clusterId: tabs.clusterId,
        tabIndex: tabs.tabIndex,
        url: tabs.url,
        domain: tabs.domain,
        title: tabs.title,
        favIconUrl: tabs.favIconUrl,
        excerpt: tabs.excerpt,
        byline: tabs.byline,
        siteName: tabs.siteName,
        wordCount: tabs.wordCount,
        createdAt: tabs.createdAt,
      })
      .from(tabs)
      .orderBy(asc(tabs.tabIndex)),
  ]);

  const tabsBySpiral = new Map<string, SpiralTabDto[]>();
  const tabsByCluster = new Map<string, SpiralTabDto[]>();

  for (const row of tabRows) {
    const dto: SpiralTabDto = {
      id: row.id,
      spiralId: row.spiralId,
      clusterId: row.clusterId,
      tabIndex: row.tabIndex,
      url: row.url,
      domain: row.domain,
      title: row.title,
      favIconUrl: row.favIconUrl,
      excerpt: row.excerpt,
      byline: row.byline,
      siteName: row.siteName,
      wordCount: row.wordCount,
      createdAt: row.createdAt.toISOString(),
    };

    const spiralList = tabsBySpiral.get(row.spiralId) ?? [];
    spiralList.push(dto);
    tabsBySpiral.set(row.spiralId, spiralList);

    if (row.clusterId) {
      const clusterList = tabsByCluster.get(row.clusterId) ?? [];
      clusterList.push(dto);
      tabsByCluster.set(row.clusterId, clusterList);
    }
  }

  const clustersBySpiral = new Map<string, SpiralClusterDto[]>();
  for (const cluster of clusterRows) {
    const dto: SpiralClusterDto = {
      id: cluster.id,
      spiralId: cluster.spiralId,
      clusterIndex: cluster.clusterIndex,
      clusterTitle: cluster.clusterTitle,
      tldr: cluster.tldr,
      keyTakeaways: cluster.keyTakeaways ?? [],
      contradictionsOrNuance: cluster.contradictionsOrNuance,
      estimatedMinutesSaved: cluster.estimatedMinutesSaved,
      createdAt: cluster.createdAt.toISOString(),
      tabs: tabsByCluster.get(cluster.id) ?? [],
    };
    const list = clustersBySpiral.get(cluster.spiralId) ?? [];
    list.push(dto);
    clustersBySpiral.set(cluster.spiralId, list);
  }

  return spiralRows.map((spiral) => ({
    id: spiral.id,
    title: spiral.title,
    status: spiral.status,
    source: spiral.source,
    tabCount: spiral.tabCount,
    estimatedMinutesSaved: spiral.estimatedMinutesSaved,
    errorMessage: spiral.errorMessage,
    sweptAt: spiral.sweptAt.toISOString(),
    completedAt: spiral.completedAt ? spiral.completedAt.toISOString() : null,
    createdAt: spiral.createdAt.toISOString(),
    clusters: clustersBySpiral.get(spiral.id) ?? [],
    tabs: tabsBySpiral.get(spiral.id) ?? [],
  }));
}
