import Link from "next/link";
import { HomePicks } from "@/components/HomePicks";

const MEDIA_TYPES = ["Movies", "Series", "Anime", "Manga", "Books", "Games"];

// The home page. It has no "use client", so it's a Server Component: Next.js
// turns it into plain HTML. Only <HomePicks /> (Stage 6) runs in the browser:
// it needs your login and your logs, which live there in demo mode.
export default function HomePage() {
  return (
    // <>...</> is a "fragment": two blocks side by side without an extra <div>.
    <>
      <section className="py-10 text-center sm:py-20">
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl">
          Everything you watch, read <span className="text-accent">and play.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-muted">
          One diary, one profile, one taste. Log and rate movies next to anime, manga, books and games.
        </p>

        <ul className="mt-8 flex flex-wrap justify-center gap-2">
          {MEDIA_TYPES.map((type) => (
            <li key={type} className="rounded-full border border-line-strong px-3 py-1 text-sm text-ink">
              {type}
            </li>
          ))}
        </ul>

        <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/signup"
            className="rounded-md bg-accent px-6 py-3 font-medium text-accent-ink hover:bg-accent-hover"
          >
            Create your profile
          </Link>
          <Link href="/login" className="rounded-md border border-line-strong px-6 py-3 font-medium hover:bg-raised">
            I have an account
          </Link>
        </div>
      </section>

      {/* Stage 6: bridge picks + more picks. Shows nothing for visitors who aren't logged in. */}
      <HomePicks />
    </>
  );
}
