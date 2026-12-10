// PLAN 5.4: mixed review of a course. ?paquets=a,b picks the decks (all of
// them if missing); ?tout=1 reviews every card, not only today's.
import { ReviewView } from "@/components/ReviewView";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tout?: string; paquets?: string }>;
}) {
  const { id } = await params;
  const { tout, paquets } = await searchParams;
  const deckIds = (paquets ?? "").split(",").filter(Boolean).slice(0, 50);
  return <ReviewView source={{ kind: "mixed", courseId: id, deckIds }} all={tout === "1"} />;
}
