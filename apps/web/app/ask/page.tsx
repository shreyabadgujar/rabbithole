import { desc, getDb, clusters, spirals } from "@rabbithole/db";
import { AskRabbithole } from "@/components/ask-rabbithole";

export const dynamic = "force-dynamic";

async function getDynamicStarterQuestions(): Promise<string[]> {
  try {
    const db = getDb();
    const recentClusters = await db
      .select({
        clusterTitle: clusters.clusterTitle,
      })
      .from(clusters)
      .orderBy(desc(clusters.createdAt))
      .limit(3);

    if (recentClusters.length > 0) {
      const questions = recentClusters.map(
        (c) => `What are the key takeaways on ${c.clusterTitle}?`
      );
      if (questions.length < 3 && recentClusters[0]) {
        questions.push(
          `What trade-offs or contradictions came up in ${recentClusters[0].clusterTitle}?`
        );
      }
      if (questions.length < 3) {
        questions.push("What common themes connect my recent spirals?");
      }
      return questions.slice(0, 3);
    }

    const recentSpirals = await db
      .select({ title: spirals.title })
      .from(spirals)
      .orderBy(desc(spirals.sweptAt))
      .limit(1);

    if (recentSpirals[0]?.title) {
      return [
        `Summarize ${recentSpirals[0].title}`,
        "What are the main recommendations across my saved tabs?",
        "Which saved articles disagree with each other?",
      ];
    }
  } catch {
    // Fall back to default starter chips if DB is unavailable
  }

  return [
    "What are the key takeaways from my recent spirals?",
    "Compare the main trade-offs discussed in my saved tabs",
    "Which sources mention performance or architecture patterns?",
  ];
}

export default async function AskPage() {
  const starterQuestions = await getDynamicStarterQuestions();
  return <AskRabbithole starterQuestions={starterQuestions} />;
}
