"use client";
// The import page: five panels (AniList, Steam, Letterboxd, Goodreads, your own backup) that work the same way.
// 1. Preview: your list is read and converted (lib/import/*). AniList and Steam
//    go through our server; a Letterboxd or Goodreads file is read in the
//    browser, and only the titles go to our server to find them in a catalog.
//    Your own backup file (Settings > Download my log) is read in the browser too.
// 2. We compare it with your diary (planImport): new titles vs already logged.
// 3. Import: each new title is saved with addLogs(), with the same checks as the
//    "Log it" form. One failure doesn't stop the rest.

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getMediaStore } from "@/lib/media";
import { statusLabel, TYPE_LABELS } from "@/lib/media/display";
import { mediaItemPath } from "@/lib/media/links";
import { countLabel, planImport, toLogInput, type ImportEntry, type ImportPlan } from "@/lib/import/plan";
import { GOODREADS_DEMO_CSV, matchGoodreadsRows, parseGoodreadsCsv } from "@/lib/import/goodreads";
import { LETTERBOXD_DEMO_CSV, matchLetterboxdRows, parseLetterboxdCsv } from "@/lib/import/letterboxd";
import { CSV_ROWS_MAX, parseCsv } from "@/lib/import/csv";
import { parseBackupCsv, planRestore } from "@/lib/import/backup";
import { readMatchAnswer, type MatchBatch, type MatchType } from "@/lib/import/match";
import { useAuth } from "./AuthProvider";
import { RestoreLists } from "./RestoreLists";
import { SkeletonRows } from "./Skeleton";
import { StarsText } from "./StarRating";
import { fetchWithRetry } from "@/lib/retry";
import { focusStillIdle, importProgressAnnouncement } from "@/lib/ui/a11y";

type Answer = { entries?: ImportEntry[]; unmatched?: string[]; demo?: boolean; note?: string; error?: string; missingKeys?: string[] };

type Stage =
  | { step: "idle" }
  | { step: "loading"; note?: string }
  | { step: "error"; message: string }
  | { step: "missing-keys"; keys: string[] }
  | { step: "preview"; entries: ImportEntry[]; plan: ImportPlan; unmatched: string[]; note?: string; demo: boolean }
  | { step: "importing"; done: number; total: number }
  | { step: "finished"; added: number; failed: { title: string; reason: string }[] };

/**
 * The one short sentence a screen reader hears for each stage (Accessibility
 * pass 2). Before, the whole panel was a live region: it read the full preview
 * list aloud, and "Importing 1 of 300, 2 of 300..." for every single title.
 */
function stageAnnouncement(stage: Stage): string {
  switch (stage.step) {
    case "loading":
      return "Reading the list...";
    case "missing-keys":
      return "This import needs keys on the server first.";
    case "preview": {
      const { toAdd, alreadyLogged } = stage.plan;
      const skipped = alreadyLogged.length > 0 ? ` ${alreadyLogged.length} already in your diary.` : "";
      const unmatched = stage.unmatched.length > 0 ? ` ${stage.unmatched.length} couldn't be matched.` : "";
      return `${toAdd.length} new ${toAdd.length === 1 ? "title" : "titles"} ready to import.${skipped}${unmatched}`;
    }
    case "importing":
      return importProgressAnnouncement(stage.done, stage.total);
    default:
      return ""; // errors use role="alert"; "finished" gets focus, so it's read anyway
  }
}

/** How many preview lines we show before "...and N more". */
const PREVIEW_LINES = 12;

/** What a panel does when you press Preview: get the list, in our words. */
type Loader = (input: { text: string; file: File | null; demo: boolean }, report: (note: string) => void) => Promise<Answer>;

/** For AniList and Steam: one GET to our server does everything. */
function fromUrl(buildUrl: (text: string, demo: boolean) => string): Loader {
  return async ({ text, demo }) => {
    const response = await fetch(buildUrl(text, demo));
    const answer = (await response.json()) as Answer;
    // Read as (ok OR error OR missingKeys) ? answer : generic. Our routes put a
    // sentence for people in `error` (or the missing keys) even on a failed status,
    // so we pass those on; only an answer with nothing useful becomes the generic text.
    return response.ok || answer.error || answer.missingKeys ? answer : { error: "Something went wrong." };
  };
}

/** Asks our server to find up to 20 titles. Too many at once (429)? It waits and tries again. */
function matchOnServer(type: MatchType): MatchBatch {
  return async (items) => {
    const response = await fetchWithRetry(() =>
      fetch("/api/import/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, items }),
      }),
    );
    if (response.status === 429) throw new Error("The server is busy. Wait a minute and try again.");
    return readMatchAnswer(response); // throws a sentence for people on any error
  };
}

type FileMatch = (text: string, fileName: string, report: (done: number, total: number) => void) => Promise<Answer> | null;

/** For a file import: read the CSV here (or the demo), then match it in batches. */
function fromFile(demoCsv: string, demoName: string, match: FileMatch, notAFile: string): Loader {
  return async ({ file, demo }, report) => {
    let text: string;
    try {
      text = demo ? demoCsv : await file!.text();
    } catch {
      // Reading the file on this computer failed (moved, deleted, no permission), so the server was never called.
      return { error: "Couldn't read that file. Pick it again and retry." };
    }
    try {
      const answer = match(text, demo ? demoName : file!.name, (done, total) => report(`Finding titles: ${done} of ${total}...`));
      if (!answer) return { error: notAFile };
      const tooLong = parseCsv(text).length - 1 > CSV_ROWS_MAX; // - 1: the header
      const note = tooLong ? `Only the first ${CSV_ROWS_MAX} rows were read. Split the file to import the rest.` : undefined;
      return { ...(await answer), demo, note };
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Couldn't match the titles." };
    }
  };
}

const fromLetterboxdFile = fromFile(
  LETTERBOXD_DEMO_CSV,
  "diary.csv",
  (text, name, report) => {
    const rows = parseLetterboxdCsv(text, name);
    return rows && matchLetterboxdRows(rows, matchOnServer("movie"), report);
  },
  "That isn't a Letterboxd file. Pick diary.csv, ratings.csv, watched.csv or watchlist.csv from the export.",
);

const fromGoodreadsFile = fromFile(
  GOODREADS_DEMO_CSV,
  "goodreads_library_export.csv",
  (text, _name, report) => {
    const rows = parseGoodreadsCsv(text);
    return rows && matchGoodreadsRows(rows, matchOnServer("book"), report);
  },
  "That isn't a Goodreads export. Pick goodreads_library_export.csv.",
);

/** Your own backup already has every title's id, so the server isn't needed. */
const fromBackupFile: Loader = async ({ file }) => {
  try {
    return parseBackupCsv(await file!.text()) ?? { error: "That isn't a Media Log file. Pick the CSV from Settings, unchanged." };
  } catch {
    return { error: "Couldn't read that file. Pick it again and retry." };
  }
};

/** "(Dune, Alien and 40 more)": the titles that failed for this reason. */
function titlesFor(failed: { title: string; reason: string }[], reason: string): string {
  const titles = failed.filter((f) => f.reason === reason).map((f) => f.title);
  const rest = titles.length - PREVIEW_LINES;
  return `(${titles.slice(0, PREVIEW_LINES).join(", ")}${rest > 0 ? ` and ${rest} more` : ""})`;
}

function ImportPanel({
  id,
  title,
  intro,
  label,
  placeholder,
  extra,
  fileAccept,
  hasDemo = true,
  plan = planImport,
  load,
}: {
  id: string;
  title: string;
  intro: React.ReactNode;
  label: string;
  placeholder: string;
  extra?: React.ReactNode;
  /** Set it (like ".csv") to pick a file instead of typing a name. */
  fileAccept?: string;
  /** False hides "Try a demo list". */
  hasDemo?: boolean;
  /** Decides what is new and what you already have. */
  plan?: typeof planImport;
  load: Loader;
}) {
  const { user } = useAuth();
  const [value, setValue] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<Stage>({ step: "idle" });
  // While a list loads or an import runs, BOTH buttons wait (Preview always
  // did; "Try a demo list" didn't). A demo preview started during an import
  // read your diary half-way through, so its Import button could save the
  // same titles a second time. During a slow AniList preview, the two answers
  // raced and the slower one won, whichever you asked for last.
  const working = stage.step === "loading" || stage.step === "importing";
  // The Import button vanishes when the import starts, so focus moves to the
  // progress line, then to the result when it's done (not the top of the page).
  const progressLine = useRef<HTMLParagraphElement>(null);
  const resultLine = useRef<HTMLParagraphElement>(null);
  const importStarted = useRef(false);
  // Review fix: this effect runs once per imported title (each one changes
  // `stage`). It used to focus the progress line EVERY time, pulling focus back
  // from wherever you'd gone. Now: focus it once, when the import starts.
  const previousStep = useRef<Stage["step"]>("idle");
  useEffect(() => {
    const wasStep = previousStep.current;
    previousStep.current = stage.step;
    if (!importStarted.current) return;
    if (stage.step === "importing" && wasStep !== "importing") progressLine.current?.focus();
    if (stage.step === "finished") {
      importStarted.current = false;
      // Only if you're still on the progress line (or nowhere, when it vanished).
      if (focusStillIdle(document.activeElement, document.body, [progressLine.current])) resultLine.current?.focus();
    }
  }, [stage]);

  // Each preview gets a number: changing the file makes an older, still loading one out of date.
  const latestPreview = useRef(0);

  /** Another file, name or option: the preview on screen isn't about it any more. */
  function inputChanged() {
    if (stage.step === "importing") return; // let a running import finish
    latestPreview.current++;
    setStage({ step: "idle" });
  }

  async function preview(demo: boolean) {
    if (!user || working) return; // buttons stay focusable while working (aria-disabled)
    const request = ++latestPreview.current;
    const show = (next: Stage) => {
      if (request === latestPreview.current) setStage(next);
    };
    show({ step: "loading" });
    try {
      const answer = await load({ text: value, file, demo }, (note) => show({ step: "loading", note }));
      if (answer.missingKeys) return show({ step: "missing-keys", keys: answer.missingKeys });
      if (!answer.entries) return show({ step: "error", message: answer.error ?? "Something went wrong." });
      const myLogs = await getMediaStore().getLogsForUser(user.id);
      const { entries, unmatched = [], note } = answer;
      show({ step: "preview", entries, plan: plan(entries, myLogs), unmatched, note, demo: !!answer.demo });
    } catch {
      show({ step: "error", message: "Couldn't reach the server. Check that the app is running and try again." });
    }
  }

  async function runImport(entries: ImportEntry[]) {
    if (!user || importStarted.current) return; // a double tap
    importStarted.current = true;
    const store = getMediaStore();
    // Compare with your diary AGAIN: another tab may have imported the same list since the preview.
    let toAdd: ImportEntry[];
    try {
      toAdd = plan(entries, await store.getLogsForUser(user.id)).toAdd;
    } catch {
      importStarted.current = false;
      return setStage({ step: "error", message: "Couldn't read your diary. Try again." });
    }
    // Demo mode saves in this browser, where many at once is much faster. Online, one by one.
    const size = store.mode === "mock" ? 100 : 1;
    const failed: { title: string; reason: string }[] = [];
    for (let done = 0; done < toAdd.length; done += size) {
      setStage({ step: "importing", done, total: toAdd.length });
      // Give the browser a moment to draw the progress line (otherwise the page looks frozen).
      await new Promise((resolve) => setTimeout(resolve));
      const batch = toAdd.slice(done, done + size);
      const answers = await store
        .addLogs(batch.map((entry) => toLogInput(entry)))
        .catch((err: unknown) => batch.map(() => (err instanceof Error ? err.message : "Couldn't save it.")));
      answers.forEach((reason, index) => {
        if (reason) failed.push({ title: batch[index].media.title, reason });
      });
    }
    setStage({ step: "finished", added: toAdd.length - failed.length, failed });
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
        {fileAccept ? (
          <input
            id={`${id}-input`}
            type="file"
            accept={fileAccept}
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null);
              inputChanged();
            }}
            aria-invalid={stage.step === "error" || undefined}
            aria-describedby={stage.step === "error" ? `${id}-error` : undefined}
            className="min-w-0 flex-1 rounded-md border border-line-strong bg-page px-3 py-2 text-sm text-ink file:mr-3 file:rounded file:border-0 file:bg-line file:px-2 file:py-1 file:text-ink"
          />
        ) : (
          <input
            id={`${id}-input`}
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              inputChanged();
            }}
            placeholder={placeholder}
            // A user name or a link: no capital letter or spell check from the phone.
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={stage.step === "error" || undefined}
            aria-describedby={stage.step === "error" ? `${id}-error` : undefined}
            className="min-w-0 flex-1 rounded-md border border-line-strong bg-page px-3 py-2 text-ink"
          />
        )}
        <button
          type="submit"
          disabled={fileAccept ? !file : !value.trim()}
          // While working: aria-disabled, so a focused button keeps keyboard focus.
          aria-disabled={working}
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-hover disabled:opacity-50 aria-disabled:opacity-50"
        >
          Preview
        </button>
      </form>
      {/* A change inside (a checkbox) "bubbles" up to this div. */}
      {extra && <div onChange={inputChanged}>{extra}</div>}
      {hasDemo && (
        <button
          type="button"
          onClick={() => void preview(true)}
          aria-disabled={working}
          className="mt-1 min-h-11 text-sm text-accent hover:underline aria-disabled:opacity-50 aria-disabled:no-underline"
        >
          Try a demo list
        </button>
      )}

      <p role="status" className="sr-only">
        {stageAnnouncement(stage)}
      </p>
      <div className="mt-4">
        {stage.step === "loading" && <p className="text-sm text-muted">{stage.note ?? "Reading the list..."}</p>}
        {stage.step === "error" && (
          <p id={`${id}-error`} role="alert" className="text-sm text-danger">
            {stage.message}
          </p>
        )}
        {stage.step === "missing-keys" && (
          <div className="rounded-md border border-warn/40 bg-warn/10 p-3 text-sm text-warn">
            <p className="font-semibold">This import needs keys on the server first.</p>
            <p className="mt-1">
              Add{" "}
              {stage.keys.map((key, index) => (
                <span key={key}>
                  {index > 0 && ", "}
                  <code>{key}</code>
                </span>
              ))}{" "}
              to <code>.env.local</code>{" "}
              (steps in the README, &quot;Import from Steam&quot;), then restart the app. Meanwhile, try the demo list.
            </p>
          </div>
        )}
        {stage.step === "preview" && (
          <Preview
            plan={stage.plan}
            unmatched={stage.unmatched}
            note={stage.note}
            demo={stage.demo}
            onImport={() => void runImport(stage.entries)}
          />
        )}
        {stage.step === "importing" && (
          <p ref={progressLine} tabIndex={-1} className="text-sm text-ink outline-none">
            Importing {stage.done + 1} of {stage.total}...
          </p>
        )}
        {stage.step === "finished" && (
          <div className="text-sm">
            <p ref={resultLine} tabIndex={-1} className={`${stage.added === 0 && stage.failed.length > 0 ? "text-danger" : "text-ok"} outline-none`}>
              {stage.added === 0
                ? stage.failed.length > 0
                  ? "Nothing was added."
                  : "You already have all of it."
                : `Added ${stage.added} ${stage.added === 1 ? "title" : "titles"} to your diary.`}
            </p>
            {stage.failed.length > 0 && (
              <details open={stage.added === 0} className="mt-2 text-muted">
                <summary className="cursor-pointer">{stage.failed.length} couldn&apos;t be added</summary>
                <ul className="mt-1 list-disc pl-5">
                  {/* Each reason once: a full browser gives the same one for every title. */}
                  {[...new Set(stage.failed.map((f) => f.reason))].map((reason) => (
                    <li key={reason}>
                      {reason} {titlesFor(stage.failed, reason)}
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

function Preview({
  plan,
  unmatched,
  note,
  demo,
  onImport,
}: {
  plan: ImportPlan;
  unmatched: string[];
  note?: string;
  demo: boolean;
  onImport: () => void;
}) {
  const { toAdd, alreadyLogged } = plan;
  return (
    <div className="text-sm">
      {demo && <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-warn">Demo list (made up)</p>}
      <p className="text-ink">
        <strong>{toAdd.length}</strong> new: {countLabel(toAdd)}.
        {alreadyLogged.length > 0 && <span className="text-muted"> {alreadyLogged.length} already in your diary (skipped).</span>}
      </p>
      {note && <p className="mt-1 text-warn">{note}</p>}
      {toAdd.length > 0 && (
        <ul className="mt-3 divide-y divide-line rounded-md border border-line bg-page">
          {toAdd.slice(0, PREVIEW_LINES).map((entry, index) => {
            const clean = toLogInput(entry);
            return (
              <li key={`${index}-${entry.media.sourceId}`} className="flex flex-wrap items-baseline gap-x-2 px-3 py-2">
                <Link
                  href={mediaItemPath({ type: entry.media.type, source: entry.media.source, source_id: entry.media.sourceId })}
                  className="font-medium text-ink hover:underline"
                >
                  {entry.media.title}
                </Link>
                <span className="text-xs text-muted">{TYPE_LABELS[entry.media.type].one}</span>
                <span className="ml-auto text-xs text-muted">
                  {statusLabel(clean.status, entry.media.type)}
                  {clean.progress !== null && clean.progress !== undefined && ` · ${clean.progress}${entry.media.type === "game" ? " h" : clean.progressUnit === "percent" ? "%" : ""}`}
                  {clean.rating !== null && (
                    <span className="text-ink">
                      {" "}
                      · <StarsText rating={clean.rating} />
                    </span>
                  )}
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

  if (status === "loading" || profileLoading) return <SkeletonRows label="Loading import" rows={3} />;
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
        <h1 className="text-4xl leading-tight sm:text-5xl">Import</h1>
        <p className="mt-1 text-muted">Preview first. Nothing is saved twice.</p>
      </header>

      <ImportPanel
        id="anilist"
        title="AniList (anime and manga)"
        intro={
          <>
            <p>Your lists must be public.</p>
            <p>
              <strong className="text-ink">Mihon:</strong> sync to AniList first (manga › Tracking).
            </p>
          </>
        }
        label="AniList username"
        placeholder="Your AniList username"
        load={fromUrl((value, demo) => (demo ? "/api/import/anilist?demo=1" : `/api/import/anilist?user=${encodeURIComponent(value.trim())}`))}
      />

      <ImportPanel
        id="steam"
        title="Steam (games)"
        intro={
          <p>
            Profile and &quot;Game details&quot; must be public. Recent games come in as Playing, older ones as Paused.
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
        load={fromUrl((value, demo) =>
          demo ? "/api/import/steam?demo=1" : `/api/import/steam?profile=${encodeURIComponent(value.trim())}${unplayed ? "&unplayed=1" : ""}`,
        )}
      />

      <ImportPanel
        id="letterboxd"
        title="Letterboxd (movies)"
        intro={
          <>
            <p>
              On Letterboxd: Settings › Import &amp; Export › Export your data. Unzip it and pick <code>diary.csv</code> (keeps your
              watch dates), <code>ratings.csv</code>, <code>watched.csv</code> or <code>watchlist.csv</code>.
            </p>
            <p>The file stays on your device. Only film names and years are sent, to find each one on TMDB.</p>
          </>
        }
        label="Letterboxd CSV file"
        placeholder=""
        fileAccept=".csv,text/csv"
        load={fromLetterboxdFile}
      />

      <ImportPanel
        id="goodreads"
        title="Goodreads (books)"
        intro={
          <>
            <p>
              On Goodreads: My Books › Import and export › Export Library, then download <code>goodreads_library_export.csv</code>.
              Read, Currently reading and Want to read keep their shelf.
            </p>
            <p>The file stays on your device. Only titles, authors and years are sent, to find each book on Open Library.</p>
          </>
        }
        label="Goodreads CSV file"
        placeholder=""
        fileAccept=".csv,text/csv"
        load={fromGoodreadsFile}
      />

      <ImportPanel
        id="backup"
        title="Your Media Log backup"
        intro={
          <p>
            The file from Settings › Backup › Download my log. Brings back ratings, reviews, dates and progress.
          </p>
        }
        label="Media Log CSV file"
        placeholder=""
        fileAccept=".csv,text/csv"
        hasDemo={false}
        plan={planRestore}
        load={fromBackupFile}
      />

      <RestoreLists />
    </div>
  );
}
