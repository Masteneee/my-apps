import Link from "next/link";
import { SkeletonBlock } from "@/components/Skeleton";

// Shown for any URL that doesn't match a page (and for titles or people that
// don't exist). A blank poster makes it look like part of the app, not a crash.
export default function NotFound() {
  return (
    <div className="flex flex-col items-center py-16 text-center">
      <SkeletonBlock className="aspect-2/3 w-28 animate-none" />
      <h1 className="mt-6 text-2xl font-bold">Nothing on this shelf</h1>
      <p className="mt-2 text-muted">This page doesn&apos;t exist, or the link has a typo.</p>
      <div className="mt-6 flex gap-4">
        <Link href="/search" className="text-accent hover:underline">
          Search instead
        </Link>
        <Link href="/" className="text-accent hover:underline">
          Back home
        </Link>
      </div>
    </div>
  );
}
