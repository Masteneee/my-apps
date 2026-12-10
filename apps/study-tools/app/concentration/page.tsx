// Stage 3: the focus timer. ?cours=<id> picks that course in the list.
import { FocusView } from "@/components/FocusView";
export default async function Page({ searchParams }: { searchParams: Promise<{ cours?: string }> }) {
  const { cours } = await searchParams;
  return <FocusView initialCourseId={cours ?? null} />;
}
