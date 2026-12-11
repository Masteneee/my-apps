// /u/<username>/year/<year>: someone's year in review, laid out like the end
// credits of a film. Same pattern as the stats page: the server only checks the
// address, the browser loads the logs (demo data lives in localStorage).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { YearReviewView } from "@/components/YearReviewView";

type Props = { params: Promise<{ username: string; year: string }> };

/** "2026" -> 2026. Anything else ("abc", "99999", "2026.5") -> null, which shows the 404 page. */
function parseYear(text: string): number | null {
  if (!/^\d{4}$/.test(text)) return null;
  return Number(text);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username, year } = await params;
  return { title: `@${decodeURIComponent(username)}'s ${year} in review` };
}

export default async function YearPage({ params }: Props) {
  const { username, year } = await params;
  const parsed = parseYear(year);
  if (parsed === null) notFound();
  return <YearReviewView username={decodeURIComponent(username)} year={parsed} />;
}
