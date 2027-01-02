import { describe, expect, it } from "vitest";
import { logsToCsv } from "../export/log-csv";
import type { LogWithMedia } from "../media/types";
import { localToday, validateLogInput } from "../media/validation";
import { parseBackupCsv, planRestore } from "./backup";
import { toLogInput } from "./plan";

function log(id: string, extra: Partial<LogWithMedia> = {}, media: Partial<LogWithMedia["media"]> = {}): LogWithMedia {
  return {
    id,
    user_id: "me",
    media_item_id: "m",
    status: "completed",
    rating: 4.5,
    progress: null,
    progress_unit: null,
    review_text: null,
    started_at: null,
    finished_at: "2026-03-10",
    rewatch: false,
    created_at: "2026-03-10T17:00:00.000Z",
    media: {
      id: "m",
      type: "movie",
      source: "tmdb",
      source_id: "438631",
      title: "Dune",
      year: 2021,
      cover_url: "https://image.tmdb.org/t/p/w342/dune.jpg",
      creators: ["Denis Villeneuve", "Someone Else"],
      total_units: null,
      genres: ["Science Fiction"],
      cached_at: "2026-03-10T17:00:00.000Z",
      ...media,
    },
    ...extra,
  };
}

/** Download, read back, and check every row passes the rules of a normal save. */
function roundTrip(logs: LogWithMedia[]) {
  const file = parseBackupCsv(logsToCsv(logs))!;
  const saved = file.entries.map((entry) => {
    const input = toLogInput(entry);
    const checked = validateLogInput(input, localToday());
    if (!checked.ok) throw new Error(checked.error);
    return { ...checked.value, media: input.media };
  });
  return { ...file, saved };
}

describe("parseBackupCsv", () => {
  it("brings back what was downloaded", () => {
    const { saved, unmatched } = roundTrip([log("a", { review_text: '- slow, but "wow"\nAgain!', rewatch: true }), log("b", { review_text: "'-ish" })]);
    expect(unmatched).toEqual([]);
    expect(saved[1].review_text).toBe("'-ish");
    expect(saved[0]).toMatchObject({
      status: "completed",
      rating: 4.5,
      review_text: '- slow, but "wow"\nAgain!',
      finished_at: "2026-03-10",
      rewatch: true,
      media: {
        type: "movie",
        source: "tmdb",
        sourceId: "438631",
        title: "Dune",
        year: 2021,
        coverUrl: "https://image.tmdb.org/t/p/w342/dune.jpg",
        creators: ["Denis Villeneuve", "Someone Else"],
        genres: ["Science Fiction"],
      },
    });
  });

  it("keeps a percentage a percentage, even past the book's page count", () => {
    const comic = log("a", { status: "in_progress", progress: 45, progress_unit: "percent", finished_at: null }, { type: "book", source: "openlibrary", source_id: "OL1W", total_units: 30 });
    expect(roundTrip([comic]).saved[0]).toMatchObject({ progress: 45, progress_unit: "percent", media: { totalUnits: 30 } });
  });

  it("keeps when it was logged, so the diary and 'your latest log' come back the same", () => {
    const [entry] = parseBackupCsv(logsToCsv([log("a", { finished_at: null })]))!.entries;
    expect(toLogInput(entry)).toMatchObject({ finishedAt: null, loggedAt: "2026-03-10T17:00:00.000Z" });
    // A day in the future, or no day at all: the save uses today.
    const odd = parseBackupCsv(logsToCsv([log("a", { created_at: "2999-01-01T00:00:00Z" }), log("b", { created_at: "" })]))!;
    expect(odd.entries.map((e) => e.loggedAt)).toEqual([null, null]);
  });

  it("reads a file that a French spreadsheet saved again", () => {
    const french = [
      "Type;Title;Status;Rating;Progress;Finished;Logged at;Source;Source id;Creators",
      'movie;Dune;completed;4,5;;10/03/2026;2026-03-12T17:00:00.000Z;tmdb;438631;"Denis Villeneuve; Someone Else"',
    ].join("\r\n");
    const { entries, note } = parseBackupCsv(french)!;
    // 10/03 could be March or October, so we use the day it was logged, and say so.
    expect(entries[0]).toMatchObject({ rating: 4.5, finishedAt: "2026-03-12", media: { creators: ["Denis Villeneuve", "Someone Else"] } });
    expect(note).toContain("1 finished date couldn't be read");
    expect(parseBackupCsv(logsToCsv([log("a")]))!.note).toBeUndefined();
  });

  it("reads files saved before the cover, genre and total columns existed", () => {
    const old = "Type,Title,Year,Creators,Status,Rating,Progress,Progress unit,Started,Finished,Rewatch,Review,Logged at,Source,Source id\r\nmovie,Dune,2021,,planned,,,,,,no,,2026-03-10T17:00:00.000Z,tmdb,438631\r\n";
    expect(parseBackupCsv(old)!.entries[0].media).toMatchObject({ coverUrl: null, genres: [], totalUnits: null });
  });

  it("refuses other files, and reports rows it can't use", () => {
    expect(parseBackupCsv("")).toBeNull();
    expect(parseBackupCsv("Date,Name,Year\n2026-01-01,Dune,2021")).toBeNull();
    const text = logsToCsv([log("a")]);
    expect(parseBackupCsv(text.replace("\r\nmovie,", "\r\npodcast,"))).toEqual({ entries: [], unmatched: ["Dune"] });
  });

  it("drops a cover that isn't on one of our picture sites", () => {
    const bad = log("a", {}, { cover_url: "https://evil.example/x.png" });
    expect(parseBackupCsv(logsToCsv([bad]))!.entries[0].media.coverUrl).toBeNull();
  });
});

describe("planRestore", () => {
  const first = log("first", { finished_at: "2024-01-01" });
  const second = log("second", { finished_at: "2025-01-01", rewatch: true });
  const { entries } = parseBackupCsv(logsToCsv([second, first]))!; // the file is newest first

  it("keeps every log of the same title, oldest first", () => {
    const plan = planRestore(entries, []);
    expect(plan.toAdd.map((e) => e.finishedAt)).toEqual(["2024-01-01", "2025-01-01"]);
  });

  it("adds only what is missing, and nothing the second time", () => {
    expect(planRestore(entries, [first]).toAdd.map((e) => e.finishedAt)).toEqual(["2025-01-01"]);
    // The older one is missing (its save failed, or you deleted it): that one comes back.
    expect(planRestore(entries, [second]).toAdd.map((e) => e.finishedAt)).toEqual(["2024-01-01"]);
    // A different, newer log of the same film doesn't hide the two old ones.
    expect(planRestore(entries, [log("new", { finished_at: "2026-01-01" })]).toAdd).toHaveLength(2);
    expect(planRestore(entries, [second, first])).toMatchObject({ toAdd: [], alreadyLogged: [{}, {}] });
  });

  it("pairs a log without a finished date by the day it was logged", () => {
    const noDate = log("n", { finished_at: null });
    expect(planRestore(parseBackupCsv(logsToCsv([noDate]))!.entries, [noDate]).toAdd).toEqual([]);
  });

  it("doesn't bring back an old 'Watching' once you've finished it", () => {
    const watching = parseBackupCsv(logsToCsv([log("w", { status: "in_progress", finished_at: null })]))!.entries;
    expect(planRestore(watching, [first]).toAdd).toEqual([]);
    expect(planRestore(watching, []).toAdd).toHaveLength(1);
  });
});
