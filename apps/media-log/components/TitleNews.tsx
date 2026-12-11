"use client";

// "Recent news" on a title's page: up to 6 headlines from Google News, newest
// first, each opening the article on its own site. Loads on its own, after the
// rest of the page, so slow news never holds up the page.

import { useEffect, useState } from "react";
import { newsAge, type NewsResult } from "@/lib/sources/news";
import type { MediaType } from "@/lib/media/types";

export function TitleNews({ title, type }: { title: string; type: MediaType }) {
  const [news, setNews] = useState<NewsResult | null>(null);

  useEffect(() => {
    // "cancelled" stops an old answer from replacing a newer one when you jump between titles.
    let cancelled = false;
    const params = new URLSearchParams({ title, type });
    fetch(`/api/news?${params}`)
      // A 429 (too many calls, see lib/rate-limit.ts) or any other error: show no news.
      .then((response) => (response.ok ? (response.json() as Promise<NewsResult>) : ({ articles: [], mode: "offline" } as NewsResult)))
      .catch((): NewsResult => ({ articles: [], mode: "offline" }))
      .then((result) => {
        if (!cancelled) setNews(result);
      });
    return () => {
      cancelled = true;
    };
  }, [title, type]);

  // Samples forced (MEDIA_LOG_USE_SAMPLES=1): no news section at all.
  if (news?.mode === "off") return null;
  const now = new Date();

  return (
    <section aria-labelledby="news" className="mt-10">
      <h2 id="news" className="text-xl font-semibold">
        Recent news
      </h2>
      {news === null ? (
        <p className="mt-3 text-sm text-muted">Looking for news...</p>
      ) : news.mode === "offline" ? (
        <p className="mt-3 text-sm text-muted">Couldn&apos;t reach the news right now.</p>
      ) : news.articles.length === 0 ? (
        <p className="mt-3 text-sm text-muted">No news about it this year.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line rounded-lg border border-line bg-card">
          {news.articles.map((article) => (
            <li key={article.url}>
              <a
                href={article.url}
                target="_blank"
                rel="noreferrer"
                className="block px-4 py-3 hover:bg-page focus-visible:bg-page"
              >
                <p className="font-medium leading-snug text-ink">{article.title}</p>
                <p className="mt-0.5 text-xs text-muted">
                  {[article.source, article.publishedAt && newsAge(article.publishedAt, now)].filter(Boolean).join(" · ")}
                </p>
              </a>
            </li>
          ))}
        </ul>
      )}
      {news?.mode === "live" && <p className="mt-2 text-xs text-faint">Headlines from Google News.</p>}
    </section>
  );
}
