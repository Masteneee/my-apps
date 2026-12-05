// In Next.js 16, params and searchParams are Promises: "await" them.
// ?tout=1 reviews every card instead of only the ones due today.
// ?max=12 stops after 12 cards (the home screen's plan for today, PLAN 5.3).
import { ReviewView } from "@/components/ReviewView";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tout?: string; max?: string }>;
}) {
  const { id } = await params;
  const { tout, max } = await searchParams;
  const limit = Number(max);
  return <ReviewView source={{ kind: "deck", deckId: id }} all={tout === "1"} max={Number.isInteger(limit) && limit > 0 ? limit : null} />;
}
