"use client";
// The import page: two panels (AniList, Steam) that work the same way.
// 1. Preview: our server reads your list and converts it (lib/import/*).
// 2. We compare it with your diary (planImport): new titles vs already logged.
// 3. Import: each new title is saved with addLog(), one after the other, the
//    same way the "Log it" form saves (same checks). One failure doesn't stop the rest.

import Link from "next/link";
import { useState } from "react";
import { getMediaStore } from "@/lib/media";
import { ratingToStars, statusLabel, TYPE_LABELS } from "@/lib/media/display";
import { mediaItemPath } from "@/lib/media/links";
import { countLabel, planImport, toLogInput, type ImportEntry, type ImportPlan } from "@/lib/import/plan";
import { useAuth } from "./AuthProvider";

type Answer = { entries?: ImportEntry[]; unmatched?: string[]; demo?: boolean; error?: string; missingKeys?: string[] };

type Stage =
  | { step: "idle" }
  | { step: "loading" }
  | { step: "error"; message: string }
  | { step: "missing-keys"; keys: string[] }
  | { step: "preview"; plan: ImportPlan; unmatched: string[]; demo: boolean }
  | { step: "importing"; done: number; total: number }
  | { step: "finished"; added: number; failed: { title: string; reason: string }[] };

/** How many preview lines we show before "...and N more". */
const PREVIEW_LINES = 12;

function ImportPanel({
  id,
  title,
  intro,
  label,
  placeholder,
  extra,
  buildUrl,
}: {
  id: string;
  title: string;
  intro: React.ReactNode;
  label: string;
  placeholder: string;
  extra?: React.ReactNode;
  buildUrl: (value: string, demo: boolean) => string;
}) {
  const { user } = useAuth();
  const [value, setValue] = useState("");
  const [stage, setStage] = useState<Stage>({ step: "idle" });

  async function preview(demo: boolean) {
    if (!user) return;
    setStage({ step: "loading" });
    try {
      const response = await fetch(buildUrl(value, demo));
      const answer = (await response.json()) as Answer;
      if (answer.missingKeys) return setStage({ step: "missing-keys", keys: answer.missingKeys });
      if (!response.ok || !answer.entries) return setStage({ step: "error", message: answer.error ?? "Something went wrong." });
      const myLogs = await getMediaStore().getLogsForUser(user.id);
      setStage({ step: "preview", plan: planImport(answer.entries, myLogs), unmatched: answer.unmatched ?? [], demo: !!answer.demo });
    } catch {
      setStage({ step: "error", message: "Couldn't reach the server. Check that the app is running and try again." });
    }
  }

  async function runImport(entries: ImportEntry[]) {
    const store = getMediaStore();
    const failed: { title: string; reason: string }[] = [];
    let added = 0;
    for (const [index, entry] of entries.entries()) {
      setStage({ step: "importing", done: index, total: entries.length });
      try {
        // One at a time (not Promise.all): hundreds of saves at once could hit the database's limits.
        await store.addLog(toLogInput(entry));
        added += 1;
      } catch (err) {
        failed.push({ title: entry.media.title, reason: err instanceof Error ? err.message : "Couldn't save it." });
      }
    }
    setStage({ step: "finished", added, failed });
  }

  return (
    <section aria-labelledby={id} className="rounded-lg border border-line bg-card p-5">
      <h2 id={id} className="text-xl font-semibold">
        {title}
      </h2>
      <div className="mt-1 space-y-2 text-sm text-muted">{intro}</div>

      <form
        className="mt-4 flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault(); // stay on the page (a form would otherwise reload it)
          void preview(false);
        }}
      >
        <label htmlFor={`${id}-input`} className="sr-only">
          {label}
        </label>
        <input
          id={`${id}-input`}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={placeholder}
          className="min-w-0 flex-1 rounded-md border border-line-strong bg-page px-3 py-2 text-ink"
        />
        <button
          type="submit"
          disabled={!value.trim() || stage.step === "loading" || stage.step === "importing"}
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-50"
        >
          Preview
        </button>
      </form>
      {extra}
      <button type="button" onClick={() => void preview(true)} className="mt-2 text-xs text-accent hover:underline">
        Try a demo list instead (made-up, works without internet)
      </button>

      <div className="mt-4" aria-live="polite">
        {stage.step === "loading" && <p className="text-sm text-muted">Reading the list...</p>}
        {stage.step === "error" && (
          <p role="alert" className="text-sm text-danger">
            {stage.message}
          </p>
        )}
        {stage.step === "missing-keys" && (
          <div className="rounded-md border border-warn/40 bg-warn/10 p-3 text-sm text-warn">
            <p className="font-semibold">This import needs keys on the server first.</p>
            <p className="mt-1">
              Add {stage.keys.map((key) => <code key={key} className="mx-0.5">{key}</code>)} to <code>.env.local</code>{" "}
              (steps in the README, &quot;Import from Steam&quot;), then restart the app. Meanwhile, try the demo list.
            </p>
          </div>
        )}
        {stage.step === "preview" && (
          <Preview
            plan={stage.plan}
            unmatched={stage.unmatched}
            demo={stage.demo}
            onImport={() => void runImport(stage.plan.toAdd)}
          />
        )}
        {stage.step === "importing" && (
          <p className="text-sm text-ink">
            Importing {stage.done + 1} of {stage.total}...
          </p>
        )}
        {stage.step === "finished" && (
          <div className="text-sm">
            <p role="status" className="text-ok">
              Added {stage.added} {stage.added === 1 ? "title" : "titles"} to your diary.
            </p>
            {stage.failed.length > 0 && (
              <details className="mt-2 text-muted">
                <summary className="cursor-pointer">{stage.failed.length} couldn&apos;t be added</summary>
                <ul className="mt-1 list-disc pl-5">
                  {stage.failed.map((f) => (
                    <li key={f.title}>
                      {f.title}: {f.reason}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <Link href="/" className="mt-2 inline-block text-accent hover:underline">
              See your home screen
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}

function Preview({ plan, unmatched, demo, onImport }: { plan: ImportPlan; unmatched: string[]; demo: boolean; onImport: () => void }) {
  const { toAdd, alreadyLogged } = plan;
  return (
    <div className="text-sm">
      {demo && <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-warn">Demo list (made up)</p>}
      <p className="text-ink">
        <strong>{toAdd.length}</strong> new: {countLabel(toAdd)}.
        {alreadyLogged.length > 0 && <span className="text-muted"> {alreadyLogged.length} already in your diary (skipped).</span>}
      </p>
      {toAdd.length > 0 && (
        <ul className="mt-3 divide-y divide-line rounded-md border border-line bg-page">
          {toAdd.slice(0, PREVIEW_LINES).map((entry) => {
            const clean = toLogInput(entry);
            return (
              <li key={`${entry.media.type}:${entry.media.sourceId}`} className="flex flex-wrap items-baseline gap-x-2 px-3 py-2">
                <Link
                  href={mediaItemPath({ type: entry.media.type, source: entry.media.source, source_id: entry.media.sourceId })}
                  className="font-medium text-ink hover:underline"
                >
                  {entry.media.title}
                </Link>
                <span className="text-xs text-muted">{TYPE_LABELS[entry.media.type].one}</span>
                <span className="ml-auto text-xs text-muted">
                  {statusLabel(clean.status, entry.media.type)}
                  {clean.progress !== null && clean.progress !== undefined && ` · ${clean.progress}${entry.media.type === "game" ? " h" : ""}`}
                  {clean.rating !== null && <span className="text-ink"> · {ratingToStars(clean.rating)}</span>}
                </span>
              </li>
            );
          })}
          {toAdd.length > PREVIEW_LINES && <li className="px-3 py-2 text-muted">...and {toAdd.length - PREVIEW_LINES} more</li>}
        </ul>
      )}
      {unmatched.length > 0 && (
        <details className="mt-2 text-muted">
          <summary className="cursor-pointer">{unmatched.length} couldn&apos;t be matched (not imported)</summary>
          <p className="mt-1">{unmatched.join(", ")}. Search for them by hand if you want them.</p>
        </details>
      )}
      {toAdd.length > 0 && (
        <button
          type="button"
          onClick={onImport}
          className="mt-3 rounded-md bg-accent px-4 py-2 font-medium text-accent-ink hover:bg-accent-hover"
        >
          Import {toAdd.length} {toAdd.length === 1 ? "title" : "titles"}
        </button>
      )}
    </div>
  );
}

export function ImportView() {
  const { status, profile, profileLoading } = useAuth();
  const [unplayed, setUnplayed] = useState(false);

  if (status === "loading" || profileLoading) return <p className="text-muted">Loading...</p>;
  if (status === "signed-out" || !profile) {
    return (
      <p className="py-16 text-center text-muted">
        <Link href={status === "signed-out" ? "/login" : "/onboarding"} className="text-accent hover:underline">
          {status === "signed-out" ? "Log in" : "Pick a username"}
        </Link>{" "}
        to import your lists.
      </p>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <header>
        <h1 className="text-3xl font-bold">Import</h1>
        <p className="mt-1 text-muted">
          Bring in what you already tracked somewhere else. You see everything before it&apos;s saved, and titles already in
          your diary are skipped.
        </p>
      </header>

      <ImportPanel
        id="anilist"
        title="AniList (anime and manga)"
        intro={
          <>
            <p>Type your AniList username. Your lists must be public (they are by default). Scores become stars, episode and chapter counts become progress.</p>
            <p>
              <strong className="text-ink">Tachiyomi / Mihon:</strong> they have no online account, but Mihon can sync to AniList: open a manga,
              tap Tracking, add AniList. Then import from AniList here.
            </p>
          </>
        }
        label="AniList username"
        placeholder="Your AniList username"
        buildUrl={(value, demo) => (demo ? "/api/import/anilist?demo=1" : `/api/import/anilist?user=${encodeURIComponent(value.trim())}`)}
      />

      <ImportPanel
        id="steam"
        title="Steam (games)"
        intro={
          <p>
            Paste your Steam profile link. Your profile and &quot;Game details&quot; must be public. You get every game you played, with your
            hours. Steam has no ratings and doesn&apos;t know if you finished a game, so games played in the last 30 days come in as
            Playing and older ones as Paused: change them on each game&apos;s page.
          </p>
        }
        label="Steam profile link or SteamID"
        placeholder="https://steamcommunity.com/id/yourname"
        extra={
          <label className="mt-2 flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={unplayed} onChange={(event) => setUnplayed(event.target.checked)} />
            Also add games I never played (as &quot;Want to play&quot;)
          </label>
        }
        buildUrl={(value, demo) =>
          demo ? "/api/import/steam?demo=1" : `/api/import/steam?profile=${encodeURIComponent(value.trim())}${unplayed ? "&unplayed=1" : ""}`
        }
      />
    </div>
  );
}
