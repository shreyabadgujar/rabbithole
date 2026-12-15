export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }

  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export interface EmbeddedItem<T> {
  item: T;
  embedding: number[];
}

export function clusterByCosineSimilarity<T>(
  entries: EmbeddedItem<T>[],
  threshold = 0.72
): Array<{ items: T[]; centroid: number[] }> {
  const clusters: Array<{ items: T[]; vectors: number[][]; centroid: number[] }> =
    [];

  for (const entry of entries) {
    let bestIndex = -1;
    let bestSim = -1;

    for (let i = 0; i < clusters.length; i++) {
      const cluster = clusters[i];
      if (!cluster) continue;
      const sim = cosineSimilarity(entry.embedding, cluster.centroid);
      if (sim >= threshold && sim > bestSim) {
        bestSim = sim;
        bestIndex = i;
      }
    }

    if (bestIndex === -1) {
      clusters.push({
        items: [entry.item],
        vectors: [entry.embedding],
        centroid: [...entry.embedding],
      });
    } else {
      const target = clusters[bestIndex]!;
      target.items.push(entry.item);
      target.vectors.push(entry.embedding);
      target.centroid = target.centroid.map(
        (_, dim) =>
          target.vectors.reduce((sum, vec) => sum + (vec[dim] ?? 0), 0) /
          target.vectors.length
      );
    }
  }

  return clusters.map(({ items, centroid }) => ({ items, centroid }));
}
