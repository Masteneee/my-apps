// In Next.js 16, params is a Promise: "await" it to read the [id] from the address.
import { ReviewView } from "@/components/ReviewView";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ReviewView deckId={id} />;
}
