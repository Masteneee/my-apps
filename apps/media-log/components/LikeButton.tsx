"use client";
// The heart under a review. Shows the like count; clicking likes or unlikes.
// Your own reviews (and visitors who aren't logged in) see the count only.

import { useState } from "react";
import { getMediaStore, type SocialLog } from "@/lib/media";
import { likeProblem } from "@/lib/media/feed";
import { useAuth } from "./AuthProvider";

type Props = {
  log: SocialLog;
  /** Called with the new count and state, so the parent can update its copy. */
  onChange: (change: { likeCount: number; likedByMe: boolean }) => void;
};

export function LikeButton({ log, onChange }: Props) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Same rule as the stores (and the database policy): no liking your own review.
  const canLike = likeProblem(log, user?.id ?? null) === null;
  const label = `${log.likeCount} ${log.likeCount === 1 ? "like" : "likes"}`;

  if (!canLike) {
    return (
      // aria-label on a plain <span> is ignored by most screen readers, so the
      // words go in a hidden span and the heart is hidden from them instead.
      <span className="text-sm text-muted">
        <span aria-hidden="true">{/* Full heart only once someone liked it: "♥ 0" looked already liked. */}
          {log.likeCount > 0 ? "♥" : "♡"} {log.likeCount}
        </span>
        <span className="sr-only">{label}</span>
      </span>
    );
  }

  async function toggle() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const liked = log.likedByMe;
    // "Optimistic update": show the change right away, and undo it if saving fails.
    onChange({ likeCount: log.likeCount + (liked ? -1 : 1), likedByMe: !liked });
    try {
      const store = getMediaStore();
      if (liked) await store.unlikeReview(log.id);
      else await store.likeReview(log.id);
    } catch (err) {
      onChange({ likeCount: log.likeCount, likedByMe: liked }); // put it back
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={toggle}
        aria-disabled={busy}
        aria-pressed={log.likedByMe}
        // The name stays "Like" either way: aria-pressed already says whether it's on.
        // ("Unlike, pressed" sounded like the opposite of what was true.)
        aria-label={`Like this review (${label})`}
        className={`-ml-2 min-h-11 min-w-11 rounded-md px-2 text-left text-sm hover:bg-raised aria-disabled:opacity-60 ${
          log.likedByMe ? "text-accent" : "text-muted"
        }`}
      >
        {log.likedByMe ? "♥" : "♡"} {log.likeCount}
      </button>
      {error && (
        <span role="alert" className="text-xs text-danger">
          {error}
        </span>
      )}
    </span>
  );
}
