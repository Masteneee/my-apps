import { PracticeView } from "@/components/PracticeView";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ graine?: string }> }) {
  const { id } = await params;
  const { graine } = await searchParams;
  const seed = Number(graine);
  return <PracticeView id={id} seed={Number.isInteger(seed) && seed >= 0 ? seed : null} />;
}
