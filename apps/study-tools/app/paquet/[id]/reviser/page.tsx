// In Next.js 16, params and searchParams are Promises: "await" them.
// ?tout=1 reviews every card instead of only the ones due today.
import { ReviewView } from "@/components/ReviewView";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tout?: string }>;
}) {
  const { id } = await params;
  const { tout } = await searchParams;
  return <ReviewView deckId={id} all={tout === "1"} />;
}
