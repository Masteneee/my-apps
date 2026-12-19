"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { getAuthService } from "@/lib/auth";
import { useAuth } from "./AuthProvider";

export function NavBar() {
  const { status, profile, profileLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  // aria-current="page" tells screen readers which link is the page you're on
  // (sighted users see it from the page itself, so the look doesn't change).
  const here = (href: string) => (pathname === href ? ("page" as const) : undefined);

  async function logOut() {
    await getAuthService().signOut();
    router.push("/");
  }

  return (
    <header className="border-b border-line bg-page/80">
      {/* flex-wrap lets the links drop to a second line on very narrow phones. */}
      <nav className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        {/* The logo, set in the marquee font like the letters on a cinema sign. */}
        <Link href="/" className="font-display text-2xl font-extrabold uppercase tracking-wide">
          Media<span className="text-accent">Log</span>
        </Link>

        <div className="flex items-center gap-0.5 text-sm">
          {/* Search works for everyone; logging a result needs an account. */}
          <Link href="/search" aria-current={here("/search")} className="rounded-md px-2 py-2 whitespace-nowrap text-ink hover:bg-raised hover:text-ink">
            Search
          </Link>
          {/* While loading we show nothing, so the buttons don't flicker. */}
          {status === "signed-out" && (
            <>
              <Link href="/login" aria-current={here("/login")} className="rounded-md px-2 py-2 whitespace-nowrap text-ink hover:bg-raised hover:text-ink">
                Log in
              </Link>
              <Link
                href="/signup"
                aria-current={here("/signup")}
                className="rounded-md bg-accent px-3 py-2 font-medium text-accent-ink hover:bg-accent-hover"
              >
                Sign up
              </Link>
            </>
          )}

          {status === "signed-in" && !profileLoading && (
            <>
              {profile && (
                <>
                  <Link href="/feed" aria-current={here("/feed")} className="rounded-md px-2 py-2 whitespace-nowrap text-ink hover:bg-raised hover:text-ink">
                    Feed
                  </Link>
                  <Link href="/import" aria-current={here("/import")} className="rounded-md px-2 py-2 whitespace-nowrap text-ink hover:bg-raised hover:text-ink">
                    Import
                  </Link>
                </>
              )}
              <Link
                href={profile ? `/u/${profile.username}` : "/onboarding"}
                aria-current={here(profile ? `/u/${profile.username}` : "/onboarding")}
                className="rounded-md px-2 py-2 whitespace-nowrap text-ink hover:bg-raised hover:text-ink"
              >
                {profile ? "My profile" : "Pick a username"}
              </Link>
              <button
                type="button"
                onClick={logOut}
                className="rounded-md px-2 py-2 whitespace-nowrap text-muted hover:bg-raised hover:text-ink"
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
