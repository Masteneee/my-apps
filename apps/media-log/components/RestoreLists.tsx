"use client";
// The last panel of the import page: puts the lists from Settings > Backup back.
// It has its own small component because a list isn't a log: you first make the
// list, then add its titles one after the other (the order matters).
// What to add is decided by planLists() in lib/import/lists.ts.

import { useState } from "react";
import { getMediaStore } from "@/lib/media";
import { parseListsCsv, planLists, type ListToRestore, type SavedList } from "@/lib/import/lists";
import { useAuth } from "./AuthProvider";

type Stage =
  | { step: "idle" }
  | { step: "preview"; saved: SavedList[]; plan: ListToRestore[]; skipped: number }
  | { step: "working"; text: string }
  | { step: "done"; text: string; isError: boolean };

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "2 new lists, 14 titles to add" */
function planLabel(plan: ListToRestore[]): string {
  const fresh = plan.filter((part) => part.listId === null).length;
  const titles = plan.reduce((sum, part) => sum + part.items.length, 0);
  return `${count(fresh, "new list")}, ${count(titles, "title")} to add`;
}

export function RestoreLists() {
  const { user } = useAuth();
  const [stage, setStage] = useState<Stage>({ step: "idle" });

  const fail = (err: unknown) =>
    setStage({ step: "done", isError: true, text: err instanceof Error ? err.message : "Something went wrong. Try again." });

  async function pick(file: File | undefined) {
    if (!user || !file) return setStage({ step: "idle" });
    try {
      const answer = parseListsCsv(await file.text());
      if (!answer) throw new Error("That isn't a lists file. Pick the CSV from Settings, unchanged.");
      const mine = await getMediaStore().getListsForUser(user.id);
      setStage({ step: "preview", saved: answer.lists, plan: planLists(answer.lists, mine), skipped: answer.skipped });
    } catch (err) {
      fail(err);
    }
  }

  async function restore(saved: SavedList[]) {
    if (!user) return;
    setStage({ step: "working", text: "Restoring..." });
    try {
      const store = getMediaStore();
      // Compared again: another tab may have restored the same file since the preview.
      const plan = planLists(saved, await store.getListsForUser(user.id));
      for (const [index, { listId, list, items }] of plan.entries()) {
        setStage({ step: "working", text: `List ${index + 1} of ${plan.length}: ${list.title}` });
        const id = listId ?? (await store.createList(list)).id;
        for (const media of items) await store.addToList(id, media);
      }
      setStage({ step: "done", isError: false, text: plan.length > 0 ? `Done: ${planLabel(plan).replace(" to add", " added")}.` : "You already have all of it." });
    } catch (err) {
      fail(err); // what was added stays; pressing again adds only the rest
    }
  }

  return (
    <section aria-labelledby="restore-lists" className="rounded-lg border border-line bg-card p-5">
      <h2 id="restore-lists" className="text-xl font-semibold">
        Your lists backup
      </h2>
      <p className="mt-1 text-sm text-muted">The file from Settings › Backup › Download my lists. A list you still have only gets what it is missing.</p>
      <input
        type="file"
        accept=".csv,text/csv"
        aria-label="Lists CSV file"
        disabled={stage.step === "working"}
        onChange={(event) => void pick(event.target.files?.[0])}
        className="mt-4 w-full min-w-0 rounded-md border border-line-strong bg-page px-3 py-2 text-sm text-ink file:mr-3 file:rounded file:border-0 file:bg-line file:px-2 file:py-1 file:text-ink"
      />
      <div role="status" className="mt-3 text-sm text-muted">
        {stage.step === "preview" && (
          <>
            <p className="text-ink">{stage.plan.length > 0 ? `${planLabel(stage.plan)}.` : "You already have all of it."}</p>
            {stage.skipped > 0 && <p className="text-warn">{count(stage.skipped, "row")} couldn&apos;t be read.</p>}
          </>
        )}
        {stage.step === "working" && <p>{stage.text}</p>}
        {stage.step === "done" && !stage.isError && <p className="text-ok">{stage.text}</p>}
      </div>
      {stage.step === "done" && stage.isError && (
        <p role="alert" className="text-sm text-danger">
          {stage.text}
        </p>
      )}
      {stage.step === "preview" && stage.plan.length > 0 && (
        <button
          type="button"
          onClick={() => void restore(stage.saved)}
          className="mt-3 rounded-md bg-accent px-4 py-2 font-medium text-accent-ink hover:bg-accent-hover"
        >
          Restore
        </button>
      )}
    </section>
  );
}
