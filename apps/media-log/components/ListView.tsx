"use client";
// /lists/[id]: one list, in order. Its owner can reorder it three ways:
// - drag and drop with the mouse (the browser's built-in "HTML drag and drop"),
// - the ↑ / ↓ buttons (phones, where native drag doesn't work well, and the keyboard),
// and can remove items, add new ones, or delete the whole list.
// The order math is in the pure functions of lib/media/reorder.ts.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getMediaStore, type ListWithItems } from "@/lib/media";
import { TYPE_LABELS } from "@/lib/media/display";
import { displayName } from "@/lib/media/feed";
import { mediaItemPath } from "@/lib/media/links";
import { itemCountLabel } from "@/lib/media/lists";
import { moveDown, moveItem, moveUp } from "@/lib/media/reorder";
import { focusAfterMove, focusAfterRemoval, focusStillIdle, moveAnnouncement } from "@/lib/ui/a11y";
import type { ListItemWithMedia } from "@/lib/media/types";
import { useAuth } from "./AuthProvider";
import { ListAddSearch } from "./ListAddSearch";
import { Poster } from "./Poster";
import { EmptyState } from "./EmptyState";
import { SkeletonRows } from "./Skeleton";

type Loaded = { listId: string; list: ListWithItems | null; error: string | null };

export function ListView({ listId }: { listId: string }) {
  const { user, status } = useAuth();
  const router = useRouter();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Drag and drop: which row is being dragged, and which row it's over.
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const viewer = user?.id ?? null;
  // Keyboard users (Accessibility pass 2): after ↑ ↓ ✕ the row moves or goes
  // away, so we say where focus should land next (a button's id) and what to
  // read out ("Dune is now number 2 of 5."). The effect below does the focusing.
  const focusNext = useRef<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  // Runs after every render; only acts when a move or remove asked for it.
  useEffect(() => {
    if (!focusNext.current) return;
    const element = document.getElementById(focusNext.current);
    focusNext.current = null;
    element?.focus();
  });

  useEffect(() => {
    if (status === "loading") return; // wait to know who is looking (private lists)
    let cancelled = false;
    getMediaStore()
      .getList(listId)
      .then((list) => {
        if (!cancelled) setLoaded({ listId, list, error: null });
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : "Could not load this list.";
        if (!cancelled) setLoaded({ listId, list: null, error: message });
      });
    return () => {
      cancelled = true;
    };
    // `viewer` isn't used inside, but it's in the list on purpose: logging in or
    // out changes whether a PRIVATE list is visible, so we load it again then.
  }, [listId, viewer, status]);

  if (!loaded || loaded.listId !== listId) return <SkeletonRows label="Loading list" />;
  if (loaded.error) {
    return (
      <p role="alert" className="text-danger">
        {loaded.error}
      </p>
    );
  }
  const list = loaded.list;
  if (!list) {
    return (
      <div className="py-16 text-center">
        <h1 className="text-2xl font-bold">List not found</h1>
        <p className="mt-2 text-muted">This list doesn&apos;t exist, or it&apos;s private.</p>
      </div>
    );
  }
  const isOwner = viewer === list.user_id;
  const items = list.items;

  const showList = (next: ListWithItems) => setLoaded({ listId, list: next, error: null });

  /**
   * Saves a new order. The screen changes right away ("optimistic"), then we
   * save; if saving fails, the old order comes back with the reason.
   */
  async function saveOrder(next: ListItemWithMedia[], moved?: { id: string; pressed: "up" | "down" }) {
    if (saving) return; // the buttons stay focusable while saving (aria-disabled), so check here
    if (!list || next.every((item, i) => item.media_item_id === items[i].media_item_id)) return; // nothing moved
    if (moved) {
      const newIndex = next.findIndex((item) => item.media_item_id === moved.id);
      // Keep focus on the moved row's button (or its other one, at the top or bottom).
      focusNext.current = `move-${focusAfterMove(newIndex, next.length, moved.pressed)}-${moved.id}`;
      setAnnouncement(moveAnnouncement(next[newIndex].media.title, newIndex, next.length));
    }
    const before = list;
    showList({ ...list, items: next });
    setSaving(true);
    setError(null);
    try {
      showList(await getMediaStore().reorderList(list.id, next.map((item) => item.media_item_id)));
    } catch (err) {
      showList(before);
      setError(err instanceof Error ? err.message : "Could not save the new order.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(item: ListItemWithMedia) {
    if (!list || saving) return;
    // Where focus goes once the row is gone: the next row's ✕ (or the one
    // before), or the search box when the list is empty.
    const ids = items.map((i) => i.media_item_id);
    const neighbour = focusAfterRemoval(ids, ids.indexOf(item.media_item_id));
    // `saving` disables every ↑ ↓ ✕ button (and dragging) until the remove is done.
    // Without it, a move pressed during the remove still listed the removed
    // title, so the store refused it with "This list changed somewhere else".
    // The ✕ you pressed (React hands it to us here, so we look it up by id).
    const pressed = document.getElementById(`remove-${item.media_item_id}`);
    setSaving(true);
    setError(null);
    try {
      const updated = await getMediaStore().removeFromList(list.id, item.media_item_id);
      // Review fix: the save can take a while. If you moved on meanwhile (Tabbed
      // to another row, typed in the search box), don't pull focus back.
      if (focusStillIdle(document.activeElement, document.body, [pressed])) {
        focusNext.current = neighbour ? `remove-${neighbour}` : "list-add-search";
      }
      showList(updated);
      setAnnouncement(`Removed ${item.media.title}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove it.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteList() {
    if (!list) return;
    // confirm() shows the browser's own "OK / Cancel" box. Deleting can't be undone.
    if (!window.confirm(`Delete the list "${list.title}"? This can't be undone.`)) return;
    try {
      await getMediaStore().deleteList(list.id);
      router.push(`/u/${list.author.username}/lists`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the list.");
    }
  }

  function endDrag() {
    setDragIndex(null);
    setOverIndex(null);
  }

  return (
    <div>
      <p className="text-sm">
        <Link href={`/u/${list.author.username}/lists`} className="text-accent hover:underline">
          ← {isOwner ? "My lists" : `${displayName(list.author)}'s lists`}
        </Link>
      </p>
      <h1 className="mt-2 text-4xl leading-tight sm:text-5xl">{list.title}</h1>
      <p className="mt-1 text-sm text-muted">
        by{" "}
        <Link href={`/u/${list.author.username}`} className="text-ink hover:underline">
          {displayName(list.author)}
        </Link>{" "}
        · {itemCountLabel(items.length)} · {list.is_public ? "Public" : "Private (only you)"}
      </p>
      {list.description && <p className="mt-3 max-w-prose whitespace-pre-line text-ink">{list.description}</p>}

      {isOwner && (
        <div className="mt-6">
          <ListAddSearch list={list} onAdded={showList} />
          {items.length > 1 && (
            <p className="mt-3 text-sm text-muted">
              Drag a row to move it, or use the ↑ ↓ buttons. {saving && <span className="text-accent">Saving...</span>}
            </p>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {error}
        </p>
      )}
      {/* Read out after a move or a remove; hidden on screen (the list itself shows it). */}
      <p role="status" className="sr-only">
        {announcement}
      </p>

      {items.length === 0 ? (
        <EmptyState picture="shelf" title="This list is waiting" className="mt-8">
          {isOwner ? "Search above to add the first title." : "Nothing on it yet."}
        </EmptyState>
      ) : (
        <ol className="mt-6 divide-y divide-line">
          {items.map((item, index) => (
            <li
              key={item.media_item_id}
              // Only the owner can drag, and not while a save is running.
              draggable={isOwner && !saving}
              onDragStart={(event) => {
                setDragIndex(index);
                event.dataTransfer.effectAllowed = "move";
                // Firefox only starts a drag if some data is attached.
                event.dataTransfer.setData("text/plain", item.media.title);
              }}
              onDragOver={(event) => {
                if (dragIndex === null) return; // something else is dragged (a file, text...)
                // By default a page refuses drops; preventDefault() says "you can drop here".
                event.preventDefault();
                setOverIndex(index);
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (dragIndex !== null) saveOrder(moveItem(items, dragIndex, index));
                endDrag();
              }}
              onDragEnd={endDrag}
              className={`flex items-center gap-3 py-3 ${isOwner ? "cursor-grab active:cursor-grabbing" : ""} ${
                dragIndex === index ? "opacity-40" : ""
              } ${overIndex === index && dragIndex !== index ? "border-t-2 border-t-accent" : ""}`}
            >
              <span className="w-7 shrink-0 text-center text-lg font-bold text-muted">{index + 1}</span>
              <Link href={mediaItemPath(item.media)} className="w-12 shrink-0" draggable={false}>
                <Poster src={item.media.cover_url} title={item.media.title} sizes="48px" />
              </Link>
              <div className="min-w-0 flex-1">
                <Link href={mediaItemPath(item.media)} className="font-medium hover:underline" draggable={false}>
                  {item.media.title}
                </Link>
                {item.media.year && <span className="text-sm text-muted"> {item.media.year}</span>}
                <p className="text-sm text-accent">{TYPE_LABELS[item.media.type].one}</p>
                {item.note && <p className="mt-1 text-sm text-ink">{item.note}</p>}
              </div>
              {isOwner && (
                <div className="flex shrink-0 items-center gap-1">
                  {/* disabled only at the ends; while saving it's aria-disabled, so a
                      button you're on keeps keyboard focus. */}
                  <button
                    id={`move-up-${item.media_item_id}`}
                    type="button"
                    onClick={() => saveOrder(moveUp(items, index), { id: item.media_item_id, pressed: "up" })}
                    disabled={index === 0}
                    aria-disabled={saving}
                    aria-label={`Move ${item.media.title} up`}
                    className="rounded-md border border-line-strong px-2.5 py-1.5 text-sm hover:bg-raised disabled:opacity-30 aria-disabled:opacity-30"
                  >
                    ↑
                  </button>
                  <button
                    id={`move-down-${item.media_item_id}`}
                    type="button"
                    onClick={() => saveOrder(moveDown(items, index), { id: item.media_item_id, pressed: "down" })}
                    disabled={index === items.length - 1}
                    aria-disabled={saving}
                    aria-label={`Move ${item.media.title} down`}
                    className="rounded-md border border-line-strong px-2.5 py-1.5 text-sm hover:bg-raised disabled:opacity-30 aria-disabled:opacity-30"
                  >
                    ↓
                  </button>
                  <button
                    id={`remove-${item.media_item_id}`}
                    type="button"
                    onClick={() => remove(item)}
                    aria-disabled={saving}
                    aria-label={`Remove ${item.media.title} from the list`}
                    className="rounded-md px-2.5 py-1.5 text-sm text-muted hover:bg-raised hover:text-danger aria-disabled:opacity-30"
                  >
                    ✕
                  </button>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}

      {isOwner && (
        <button
          type="button"
          onClick={deleteList}
          className="mt-10 rounded-md border border-danger/40 px-4 py-2 text-sm text-danger hover:bg-danger/10"
        >
          Delete this list
        </button>
      )}
    </div>
  );
}
