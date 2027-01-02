// "Restore my lists": reads back the second file of Settings > Backup
// (listsToCsv in lib/export/log-csv.ts). Same idea as backup.ts, for lists.
// Pure functions, tested in lists.test.ts.

import { LIST_DESCRIPTION_MAX, LIST_TITLE_MAX } from "../media/lists";
import { mediaItemKey, mediaResultKey } from "../media/recommend";
import type { ListWithItems, MediaResult, NewListInput } from "../media/types";
import { plainText, readMedia } from "./backup";
import { parseCsv } from "./csv";

export type SavedList = NewListInput & { items: MediaResult[] };

/** Null when it isn't our lists file. `skipped` = rows whose title we couldn't read. */
export function parseListsCsv(text: string): { lists: SavedList[]; skipped: number } | null {
  const [header, ...rows] = parseCsv(text);
  if (!header) return null;
  const column = new Map(header.map((name, index) => [name.trim(), index]));
  if (!["List", "List id", "Type", "Title", "Source", "Source id"].every((name) => column.has(name))) return null;

  const lists = new Map<string, SavedList>(); // by "List id". A Map remembers the order things were added in.
  let skipped = 0;
  for (const row of rows) {
    const cell = (name: string) => row[column.get(name) ?? -1] ?? "";
    const title = plainText(cell("List")).trim().slice(0, LIST_TITLE_MAX);
    if (!title) {
      skipped++;
      continue;
    }
    const key = cell("List id") || title;
    let list = lists.get(key);
    if (!list) {
      // Anything but a clear "yes" stays private: never publish a list by accident.
      const isPublic = cell("Public").trim().toLowerCase() === "yes";
      list = { title, description: plainText(cell("Description")).slice(0, LIST_DESCRIPTION_MAX), isPublic, items: [] };
      lists.set(key, list);
    }
    if (!cell("Title") && !cell("Type")) continue; // an empty list: only its name
    const media = readMedia(cell);
    if (!media) skipped++;
    // A list holds each title once.
    else if (!list.items.some((item) => mediaResultKey(item) === mediaResultKey(media))) list.items.push(media);
  }
  return { lists: [...lists.values()], skipped };
}

/** What to do for one list: `listId` null = make it first. Then add `items` at the end. */
export type ListToRestore = { listId: string | null; list: SavedList; items: MediaResult[] };

/**
 * A list you still have (same name) only gets the titles it's missing. Nothing is
 * removed or moved, and doing it twice adds nothing the second time.
 */
export function planLists(saved: readonly SavedList[], mine: readonly ListWithItems[]): ListToRestore[] {
  const free = [...mine].reverse(); // oldest first, like the file
  return saved.flatMap((list): ListToRestore[] => {
    const at = free.findIndex((own) => own.title === list.title);
    if (at === -1) return [{ listId: null, list, items: list.items }];
    // splice takes it out of `free`: two lists with the same name pair with two different ones.
    const [own] = free.splice(at, 1);
    const have = new Set(own.items.map((item) => mediaItemKey(item.media)));
    const items = list.items.filter((media) => !have.has(mediaResultKey(media)));
    return items.length > 0 ? [{ listId: own.id, list, items }] : [];
  });
}
