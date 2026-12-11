"use client";
// Shown instead of a page when something on it crashes. Next.js needs this
// to be a Client Component. In this version of Next.js the "try again"
// function is called retry (older tutorials call it reset): it loads the
// page again and redraws it.

import Link from "next/link";
import { useEffect } from "react";
import { buttonPrimary, buttonSecondary } from "@/components/ui";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    // Shows up in the browser console to help debugging.
    console.error(error);
  }, [error]);

  return (
    <div className="py-12 text-center">
      <h1 className="text-3xl font-semibold">Something went wrong</h1>
      <p className="mt-2 text-muted">
        What you already saved is safe. A check-in you were typing may need to be saved again.
      </p>
      <div className="mt-6 space-y-3">
        <button type="button" onClick={() => retry()} className={buttonPrimary}>
          Try again
        </button>
        <Link href="/" className={buttonSecondary}>
          Back home
        </Link>
      </div>
    </div>
  );
}
