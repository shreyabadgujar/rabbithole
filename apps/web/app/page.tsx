import type { SpiralDto } from "@rabbithole/shared";
import { SpiralsFeed } from "@/components/spirals-feed";
import { fetchAllSpirals } from "@/lib/spirals";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let initialSpirals: SpiralDto[] = [];
  let dbError: string | null = null;

  try {
    initialSpirals = await fetchAllSpirals();
  } catch (error) {
    dbError =
      error instanceof Error ? error.message : "Unable to connect to Postgres";
  }

  return <SpiralsFeed initialSpirals={initialSpirals} dbError={dbError} />;
}
