// The mistake notebook of a course: the cards you got wrong and haven't learned since.
import { MistakesView } from "@/components/MistakesView";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MistakesView courseId={id} />;
}
