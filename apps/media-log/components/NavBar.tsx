"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { getAuthService } from "@/lib/auth";
import { useAuth } from "./AuthProvider";
import { useToast } from "./Toaster";

export function NavBar() {
  const { status, profile, profileLoading } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const pathname = usePathname();
  // aria-current="page" tells screen readers which link is the page you're on
  // (sighted users see it from the page itself, so the look doesn't change).
  const here = (href: string) => (pathname === href ? ("page" as const) : undefined);

  async function logOut() {
    // "Log deleted, Undo" on screen? The real delete is still waiting, and it needs you logged in.
    await toast.finish();
    await getAuthService().signOut();
    router.push("/");
  }

  return (
    <header className="border-b border-line bg-page/80">
      {/* flex-wrap lets the links drop to a second line on very narrow phones.
          Each link is 44px tall (min-h-11) so a finger hits it; the bar's own
          padding is smaller (py-2) so the header stays the same height. */}
      <nav className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2">
        {/* The logo, set in the marquee font like the letters on a cinema sign. */}
        <Link href="/" className="font-display text-2xl font-extrabold uppercase tracking-wide">
          Media<span className="text-accent">Log</span>
        </Link>

        {/* -ml-2 on phones: the links sit under the logo there, so their words line up with it. */}
        <div className={`flex items-center gap-0.5 text-sm ${status === "signed-in" ? "-ml-2 sm:ml-0" : ""}`}>
          {/* Search works for everyone; logging a result needs an account. */}
          <Link href="/search" aria-current={here("/search")} className="inline-flex min-h-11 items-center rounded-md px-2 whitespace-nowrap text-ink hover:bg-raised hover:text-ink">
            Search
          </Link>
          {/* While loading we show nothing, so the buttons don't flicker. */}
          {status === "signed-out" && (
            <>
              <Link href="/login" aria-current={here("/login")} className="inline-flex min-h-11 items-center rounded-md px-2 whitespace-nowrap text-ink hover:bg-raised hover:text-ink">
                Log in
              </Link>
              <Link
                href="/signup"
                aria-current={here("/signup")}
                className="inline-flex min-h-11 items-center rounded-md bg-accent px-3 font-medium text-accent-ink hover:bg-accent-hover"
              >
                Sign up
              </Link>
            </>
          )}

          {status === "signed-in" && !profileLoading && (
            <>
              {profile && (
                <>
                  <Link href="/feed" aria-current={here("/feed")} className="inline-flex min-h-11 items-center rounded-md px-2 whitespace-nowrap text-ink hover:bg-raised hover:text-ink">
                    Feed
                  </Link>
                  <Link href="/import" aria-current={here("/import")} className="inline-flex min-h-11 items-center rounded-md px-2 whitespace-nowrap text-ink hover:bg-raised hover:text-ink">
                    Import
                  </Link>
                </>
              )}
              <Link
                href={profile ? `/u/${profile.username}` : "/onboarding"}
                aria-current={here(profile ? `/u/${profile.username}` : "/onboarding")}
                className="inline-flex min-h-11 items-center rounded-md px-2 whitespace-nowrap text-ink hover:bg-raised hover:text-ink"
              >
                {profile ? "My profile" : "Pick a username"}
              </Link>
              <button
                type="button"
                onClick={logOut}
                className="inline-flex min-h-11 items-center rounded-md px-2 whitespace-nowrap text-muted hover:bg-raised hover:text-ink"
              >
                Log out
              </button>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
