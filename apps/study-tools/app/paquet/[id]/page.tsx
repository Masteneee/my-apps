// In Next.js 16, params is a Promise: "await" it to read the [id] from the address.
import { DeckView } from "@/components/DeckView";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DeckView deckId={id} />;
}
