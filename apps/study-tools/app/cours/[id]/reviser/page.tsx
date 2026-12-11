// PLAN 5.4: mixed review of a course. ?paquets=a,b picks the decks (all of
// them if missing); ?tout=1 reviews every card, not only today's.
// ?cartes=a,b (the mistake notebook) reviews just those cards.
import { ReviewView } from "@/components/ReviewView";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tout?: string; paquets?: string; cartes?: string }>;
}) {
  const { id } = await params;
  const { tout, paquets, cartes } = await searchParams;
  const deckIds = (paquets ?? "").split(",").filter(Boolean).slice(0, 50);
  const cardIds = (cartes ?? "").split(",").filter(Boolean).slice(0, 50);
  return <ReviewView source={{ kind: "mixed", courseId: id, deckIds, cardIds }} all={tout === "1"} />;
}
