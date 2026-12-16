export function cosineSimilarity(a: number[], b: number[]): number {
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

export interface EmbeddedItem<T> {
  item: T;
  embedding: number[];
}

function computeCentroid(vectors: number[][]): number[] {
  const dims = vectors[0]?.length ?? 0;
  if (dims === 0) return [];

  const centroid = new Array<number>(dims).fill(0);
  for (const vec of vectors) {
    for (let d = 0; d < dims; d++) {
      centroid[d] = (centroid[d] ?? 0) + (vec[d] ?? 0);
    }
  }

  for (let d = 0; d < dims; d++) {
    centroid[d] = (centroid[d] ?? 0) / vectors.length;
  }
  return centroid;
}

/**
 * Groups tabs into topic clusters using pairwise cosine similarity.
 * - Spirals with <= 2 tabs form a single cluster.
 * - Larger spirals group tabs connected by pairwise similarity >= threshold.
 */
export function clusterByCosineSimilarity<T>(
  entries: EmbeddedItem<T>[],
  threshold = 0.72
): Array<{ items: T[]; centroid: number[] }> {
  if (entries.length === 0) return [];

  if (entries.length <= 2) {
    return [
      {
        items: entries.map((e) => e.item),
        centroid: computeCentroid(entries.map((e) => e.embedding)),
      },
    ];
  }

  const n = entries.length;
  const adjacency: number[][] = Array.from({ length: n }, () => []);

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const sim = cosineSimilarity(
        entries[i]!.embedding,
        entries[j]!.embedding
      );
      if (sim >= threshold) {
        adjacency[i]!.push(j);
        adjacency[j]!.push(i);
      }
    }
  }

  const visited = new Array<boolean>(n).fill(false);
  const components: number[][] = [];

  for (let start = 0; start < n; start++) {
    if (visited[start]) continue;
    visited[start] = true;
    const queue = [start];
    const component: number[] = [];

    while (queue.length > 0) {
      const curr = queue.shift()!;
      component.push(curr);
      for (const neighbor of adjacency[curr]!) {
        if (!visited[neighbor]) {
          visited[neighbor] = true;
          queue.push(neighbor);
        }
      }
    }

    component.sort((a, b) => a - b);
    components.push(component);
  }

  return components.map((indices) => ({
    items: indices.map((idx) => entries[idx]!.item),
    centroid: computeCentroid(indices.map((idx) => entries[idx]!.embedding)),
  }));
}
