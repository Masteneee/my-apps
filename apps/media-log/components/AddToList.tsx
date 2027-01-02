"use client";
// "Add to list" on an item page: pick one of your lists, press Add.

import Link from "next/link";
import { useEffect, useState } from "react";
import { getMediaStore, type ListWithItems, type MediaResult } from "@/lib/media";

type Props = { media: MediaResult; mediaItemId: string; userId: string; username: string };

export function AddToList({ media, mediaItemId, userId, username }: Props) {
  const [lists, setLists] = useState<ListWithItems[] | null>(null);
  const [chosen, setChosen] = useState("");
  const [message, setMessage] = useState<{ text: string; listId?: string; error?: boolean } | null>(null);
  // True while an add is saving. A double click used to send two adds; the
  // second one failed ("It's already in this list.") and its error replaced "Added".
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getMediaStore()
      .getListsForUser(userId)
      .then((mine) => {
        if (!cancelled) setLists(mine);
      })
      .catch(() => {
        if (!cancelled) setLists([]);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (lists === null) return null; // still loading: show nothing rather than flicker
  if (lists.length === 0) {
    return (
      <p className="text-sm text-muted">
        <Link href={`/u/${username}/lists`} className="text-accent hover:underline">
          Make a list
        </Link>{" "}
        to collect things like this one.
      </p>
    );
  }

  // Lists that already have this item can't take it again (the database's primary key).
  const hasIt = (list: ListWithItems) => list.items.some((item) => item.media_item_id === mediaItemId);
  // Default to the first list that doesn't have it yet.
  const selected = chosen || lists.find((list) => !hasIt(list))?.id || "";

  async function add() {
    if (!selected || adding) return;
    setAdding(true);
    try {
      const updated = await getMediaStore().addToList(selected, media);
      setLists((previous) => previous && previous.map((list) => (list.id === updated.id ? updated : list)));
      setChosen("");
      setMessage({ text: `Added to "${updated.title}".`, listId: updated.id });
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : "Could not add it.", error: true });
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <label htmlFor="add-to-list" className="text-ink">
        Add to list
      </label>
      <select
        id="add-to-list"
        value={selected}
        onChange={(e) => setChosen(e.target.value)}
        // max-w-full: a select is as wide as its longest option, and list titles go up to 100 letters.
        className="min-h-11 max-w-full rounded-md border border-line-strong bg-page px-2 py-1.5 outline-none focus:border-accent"
      >
        {lists.map((list) => (
          <option key={list.id} value={list.id} disabled={hasIt(list)}>
            {list.title}
            {hasIt(list) ? " (already in it)" : ""}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={add}
        // Review fix: "already in every list" is aria-disabled too, not disabled.
        // A truly disabled button loses focus, so after adding to your LAST list
        // focus fell to the top of the page. add() does nothing then anyway
        // (nothing is selected). Same for while saving.
        disabled={!selected && !lists.every(hasIt)}
        aria-disabled={adding || lists.every(hasIt)}
        className="min-h-11 rounded-md border border-line-strong px-3 py-1.5 hover:bg-raised disabled:opacity-50 aria-disabled:opacity-50"
      >
        Add
      </button>
      {message && (
        <span role={message.error ? "alert" : "status"} className={message.error ? "text-danger" : "text-ok"}>
          {message.text}{" "}
          {message.listId && (
            <Link href={`/lists/${message.listId}`} className="text-accent hover:underline">
              Open it
            </Link>
          )}
        </span>
      )}
    </div>
  );
}
