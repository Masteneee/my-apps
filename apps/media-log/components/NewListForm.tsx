"use client";
// The "New list" form on your lists page. The rules (title needed, lengths)
// are checked by the store with validateListInput() (lib/media/lists.ts).

import { useState } from "react";
import { getMediaStore } from "@/lib/media";
import { LIST_DESCRIPTION_MAX, LIST_TITLE_MAX, validateListInput } from "@/lib/media/lists";
import type { LogField } from "@/lib/media/validation";
import type { MediaList } from "@/lib/media/types";

export function NewListForm({ onCreated }: { onCreated: (list: MediaList) => void }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Which box the error is about ("title" or "description"), so it gets marked.
  const [errorField, setErrorField] = useState<LogField | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault(); // stop the browser from reloading the page
    if (busy) return;
    // Same check as the store, done first so we know which box to point at.
    const check = validateListInput({ title, description, isPublic });
    if (!check.ok) {
      setError(check.error);
      setErrorField(check.field ?? null);
      document.getElementById(check.field === "description" ? "list-description" : "list-title")?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    setErrorField(null);
    try {
      const list = await getMediaStore().createList({ title, description, isPublic });
      setTitle("");
      setDescription("");
      onCreated(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the list.");
    } finally {
      setBusy(false);
    }
  }

  const input =
    "mt-1 w-full rounded-md border border-line-strong bg-page px-3 py-2 outline-none placeholder:text-muted focus:border-accent";

  return (
    <form onSubmit={handleSubmit} className="rounded-lg border border-line bg-card p-4 sm:p-5">
      <h2 className="text-lg font-semibold">New list</h2>
      <label htmlFor="list-title" className="mt-3 block text-sm font-medium text-ink">
        Title
      </label>
      <input
        id="list-title"
        value={title}
        maxLength={LIST_TITLE_MAX}
        onChange={(e) => setTitle(e.target.value)}
        // Not `required`: the browser's own bubble would replace our message.
        // aria-required still tells screen readers it's needed.
        aria-required="true"
        aria-invalid={errorField === "title" || undefined}
        aria-describedby={errorField === "title" ? "list-error" : undefined}
        placeholder="Best anime for people who don't watch anime"
        className={input}
      />
      <label htmlFor="list-description" className="mt-3 block text-sm font-medium text-ink">
        Description <span className="text-muted">(optional)</span>
      </label>
      <textarea
        id="list-description"
        rows={2}
        value={description}
        maxLength={LIST_DESCRIPTION_MAX}
        onChange={(e) => setDescription(e.target.value)}
        aria-invalid={errorField === "description" || undefined}
        aria-describedby={errorField === "description" ? "list-error" : undefined}
        className={input}
      />
      <label className="mt-3 flex items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          checked={isPublic}
          onChange={(e) => setIsPublic(e.target.checked)}
          className="h-4 w-4 accent-accent"
        />
        Public (anyone can see it). Unticked = only you.
      </label>
      {error && (
        <p id="list-error" role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
      <button
        type="submit"
        aria-disabled={busy}
        className="mt-4 rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-hover aria-disabled:opacity-60"
      >
        {busy ? "Creating..." : "Create list"}
      </button>
    </form>
  );
}
