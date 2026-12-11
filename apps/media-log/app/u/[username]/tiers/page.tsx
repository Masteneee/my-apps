// /u/<username>/tiers: rated titles in S, A, B, C, D rows. Same pattern as the stats page.
import type { Metadata } from "next";
import { TierListView } from "@/components/TierListView";

type Props = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  return { title: `@${decodeURIComponent(username)}'s tier list` };
}

export default async function TiersPage({ params }: Props) {
  const { username } = await params;
  // Loaded in the browser (TierListView), like the profile.
  return <TierListView username={decodeURIComponent(username)} />;
}
