"use client";
// Shown instead of a page when something on it crashes (a bug, or a service
// that answered with nonsense). Next.js needs this to be a Client Component.
// In this version of Next.js the "try again" function is called retry: it
// loads the page's data again and redraws it.

import Link from "next/link";
import { useEffect } from "react";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    // Shows up in the browser console (and in Vercel's logs) to help debugging.
    console.error(error);
  }, [error]);

  return (
    <div className="py-16 text-center">
      <h1 className="text-2xl font-bold">This page hit a problem</h1>
      <p className="mt-2 text-muted">Your logs are safe. Try again, or go back home.</p>
      <div className="mt-6 flex justify-center gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className="rounded-md bg-accent px-4 py-2 font-medium text-accent-ink hover:bg-accent-hover"
        >
          Try again
        </button>
        <Link href="/" className="rounded-md border border-line-strong px-4 py-2 hover:bg-raised">
          Home
        </Link>
      </div>
    </div>
  );
}
