import Link from "next/link";
import { buttonPrimary } from "@/components/ui";

// Shown for any URL that doesn't match a page.
export default function NotFound() {
  return (
    <div className="py-16 text-center">
      <h1 className="text-3xl font-semibold">This page isn&apos;t here</h1>
      <p className="mt-2 text-muted">The link may be old, or a letter is missing. Your check-ins are where you left them.</p>
      <Link href="/" className={`mt-6 ${buttonPrimary}`}>
        Back home
      </Link>
    </div>
  );
}
