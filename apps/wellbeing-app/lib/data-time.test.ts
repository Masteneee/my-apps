// Bug hunt 3 (Dec 2026): data and time.
// Export files read back, a year (and more) of check-ins, habits archived in
// the middle of a streak, old saved data, and the app left open across midnight.

import { describe, expect, it } from "vitest";
import { createMemoryStorage } from "./auth/mock";
import { createMockCheckinStore, MOCK_CHECKIN_STORAGE_KEY } from "./checkin/mock";
import { addDays } from "./checkin/date";
import type { Checkin, CheckinDay, Habit, HabitEntry } from "./checkin/types";
import { buildExport, csvRow, exportToCsv, exportToJson, CSV_BASE_COLUMNS } from "./export";
import { buildWeeklySummary } from "./insights";
import { bounceBack, weekdayPattern } from "./patterns";
import { summarizeStreaks } from "./streaks";
import { pixelYears, yearPixels } from "./year-pixels";

const ME = "me";

/** A small CSV reader (RFC 4180), written separately from the export, to read its file back. */
function readCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    }
    else if (ch === "\r" && text[i + 1] === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      i++;
    } else cell += ch;
  }
  return rows;
}

/** Days from `from`, `count` of them. */
const days = (from: string, count: number) => Array.from({ length: count }, (_, i) => addDays(from, i));

async function demoStoreWithAYear() {
  const storage = createMemoryStorage();
  let n = 0;
  let clock = new Date("2026-01-01T15:00:00.000Z");
  const store = createMockCheckinStore({ storage, getCurrentUserId: async () => ME, makeId: () => `id-${++n}`, now: () => clock });
  const read = await store.createHabit({ name: "Read", type: "checkbox" });
  const water = await store.createHabit({ name: "Water", type: "number", target: 8 });
  for (const [i, date] of days("2026-01-01", 365).entries()) {
    clock = new Date(`${date}T15:00:00.000Z`);
    await store.saveCheckin(date, {
      mood: (i % 5) + 1,
      mood_tags: i % 2 ? ["calm"] : [],
      screen_time_minutes: i % 7 === 0 ? 0 : 90,
      gratitude: ["tea, warm", i % 3 ? "" : 'a "good" talk', "sun"],
      journal_text: i % 4 ? null : `Day ${i}\r\nline two, with a comma; and é 🙂\n- a list item`,
    });
    if (i % 2) await store.saveHabitEntry(read, date, 1);
    await store.saveHabitEntry(water, date, (i % 10) + 1);
  }
  return { storage, store, read, water };
}

describe("bug hunt 3: export files read back exactly", () => {
  it("CSV: every answer of a year of check-ins comes back from the file", async () => {
    const { store, read, water } = await demoStoreWithAYear();
    const checkins = await store.listCheckins("2000-01-01", "9999-12-31");
    const entries = await store.listHabitEntries("2000-01-01", "9999-12-31");
    const habits = await store.listHabits({ includeArchived: true });
    const data = buildExport({ account: { id: ME, email: "me@example.com", username: "me", display_name: null }, habits, checkins, habitEntries: entries, exportedAt: new Date(), timeZone: "America/Toronto" });
    const [header, ...rows] = readCsv(exportToCsv(data).slice(1)); // slice(1): the BOM
    expect(header).toEqual([...CSV_BASE_COLUMNS, "Read", "Water"]);
    expect(rows).toHaveLength(365);
    const col = (name: string) => header.indexOf(name);
    for (const [i, c] of checkins.entries()) {
      const row = rows[i];
      expect(row[col("date")]).toBe(c.date);
      expect(Number(row[col("mood")])).toBe(c.mood);
      expect(row[col("mood_tags")]).toBe(c.mood_tags.join("; "));
      expect(row[col("screen_time_minutes")]).toBe(String(c.screen_time_minutes)); // 0 stays "0", not empty
      expect([row[col("gratitude_1")], row[col("gratitude_2")], row[col("gratitude_3")]]).toEqual(c.gratitude);
      expect(row[col("journal")]).toBe(c.journal_text ?? "");
      const value = (h: Habit) => entries.find((e) => e.habit_id === h.id && e.date === c.date)?.value;
      expect(row[col("Read")]).toBe(value(read) ? "yes" : "");
      expect(row[col("Water")]).toBe(String(value(water)));
    }
  });

  it("JSON: the file parses back to the very same data", async () => {
    const { store } = await demoStoreWithAYear();
    const data = buildExport({
      account: { id: ME, email: "me@example.com", username: "me", display_name: "Me" },
      habits: await store.listHabits({ includeArchived: true }),
      checkins: await store.listCheckins("2000-01-01", "9999-12-31"),
      habitEntries: await store.listHabitEntries("2000-01-01", "9999-12-31"),
      exportedAt: new Date("2026-12-31T23:00:00Z"),
      timeZone: "America/Toronto",
    });
    expect(JSON.parse(exportToJson(data))).toEqual(data);
  });

  it("an archived habit (stopped in the middle of a streak) keeps its column and its days", async () => {
    const { store, read } = await demoStoreWithAYear();
    await store.setHabitArchived(read.id, true);
    const habits = await store.listHabits({ includeArchived: true });
    const csv = exportToCsv(buildExport({ account: { id: ME, email: "", username: null, display_name: null }, habits, checkins: [], habitEntries: await store.listHabitEntries("2000-01-01", "9999-12-31"), exportedAt: new Date(), timeZone: "UTC" }));
    const [header, ...rows] = readCsv(csv.slice(1));
    expect(header).toContain("Read (archived)");
    expect(rows.filter((r) => r[header.indexOf("Read (archived)")] === "yes")).toHaveLength(182);
  });
});

describe("bug hunt 3: a year of use and more", () => {
  it("measured: a full year at the maximum length of every answer fits in the 5 MB demo storage", async () => {
    // One real day through the store, then that day copied 365 times (saving
    // 4,000 times through the store takes a while in a test; same size on disk).
    const storage = createMemoryStorage();
    const store = createMockCheckinStore({ storage, getCurrentUserId: async () => ME });
    const habits = [];
    for (let h = 0; h < 10; h++) habits.push(await store.createHabit({ name: `Habit ${h}`, type: "minutes", target: 30 }));
    await store.saveCheckin("2026-01-01", { mood: 3, mood_tags: ["calm", "tired"], screen_time_minutes: 120, gratitude: ["g".repeat(200), "g".repeat(200), "g".repeat(200)], journal_text: "j".repeat(2000) });
    for (const h of habits) await store.saveHabitEntry(h, "2026-01-01", 30);
    const day = JSON.parse(storage.getItem(MOCK_CHECKIN_STORAGE_KEY)!);
    const year = {
      habits: day.habits,
      checkins: days("2026-01-01", 365).map((date) => ({ ...day.checkins[0], id: crypto.randomUUID(), date, created_at: `${date}T15:00:00.000Z`, updated_at: `${date}T15:00:00.000Z` })),
      habitEntries: days("2026-01-01", 365).flatMap((date) => day.habitEntries.map((e: HabitEntry) => ({ ...e, date }))),
    };
    const size = JSON.stringify(year).length;
    expect(size).toBeLessThan(5_000_000); // about 1.4 million characters: about 3 years of room
    expect(size).toBeGreaterThan(1_000_000);
  });

  it("five years of check-ins: year pixels, streaks and insights stay quick", () => {
    const all = days("2022-01-01", 5 * 365);
    const checkinDays: CheckinDay[] = all.map((date, i) => ({ date, mood: (i % 5) + 1 }));
    const habits: Habit[] = Array.from({ length: 10 }, (_, h) => ({ id: `h${h}`, user_id: ME, name: `H${h}`, icon: null, type: "checkbox", target: null, is_archived: false, created_at: "2022-01-01T12:00:00Z" }));
    const entries: HabitEntry[] = habits.flatMap((h, k) => all.filter((_, i) => (i + k) % 3).map((date) => ({ habit_id: h.id, user_id: ME, date, value: 1 })));
    const today = all.at(-1)!;
    const start = performance.now();
    for (const year of pixelYears(checkinDays, today)) yearPixels(checkinDays, year, today);
    const summary = summarizeStreaks(habits, checkinDays, entries, today);
    buildWeeklySummary({ habits, checkinDays, entries, today });
    weekdayPattern(checkinDays, today);
    bounceBack(checkinDays, today);
    const ms = performance.now() - start;
    expect(summary.checkin.current).toBe(5 * 365);
    expect(pixelYears(checkinDays, today)).toEqual([2026, 2025, 2024, 2023, 2022]);
    expect(ms).toBeLessThan(500); // measured: about 80 ms here, for all of them together
  });
});

describe("bug hunt 3: old saved data and first runs", () => {
  it("a demo save from before mood tags and gratitude existed still loads and exports", async () => {
    const storage = createMemoryStorage();
    const old = { id: "c1", user_id: ME, date: "2026-03-01", mood: 4, created_at: "2026-03-01T15:00:00Z", updated_at: "2026-03-01T15:00:00Z" };
    storage.setItem(MOCK_CHECKIN_STORAGE_KEY, JSON.stringify({ checkins: [old] })); // no habits, no habitEntries either
    const store = createMockCheckinStore({ storage, getCurrentUserId: async () => ME });
    const checkins = await store.listCheckins("2000-01-01", "9999-12-31");
    expect(checkins[0]).toMatchObject({ mood: 4, mood_tags: [], gratitude: ["", "", ""], journal_text: null });
    expect(await store.listHabits()).toEqual([]);
    const csv = exportToCsv(buildExport({ account: { id: ME, email: "", username: null, display_name: null }, habits: [], checkins, habitEntries: [], exportedAt: new Date(), timeZone: "UTC" }));
    expect(readCsv(csv.slice(1))[1].slice(0, 3)).toEqual(["2026-03-01", "4", expect.any(String)]);
  });

  it("an empty account: no NaN anywhere in the weekly summary or year pixels", () => {
    const summary = buildWeeklySummary({ habits: [], checkinDays: [], entries: [], today: "2026-12-19" });
    expect(JSON.stringify(summary)).not.toMatch(/NaN|Infinity/);
    expect(summary.thisWeek.checkinDays).toBe(0);
    const pixels = yearPixels([], 2026, "2026-12-19");
    expect(pixels.moodDays).toBe(0);
    expect(JSON.stringify(pixels)).not.toMatch(/NaN/);
  });
});

describe("bug hunt 3: the app left open across midnight", () => {
  const habit: Habit = { id: "h", user_id: ME, name: "Read", icon: null, type: "checkbox", target: null, is_archived: false, created_at: "2026-12-01T12:00:00Z" };
  const checkins: CheckinDay[] = [{ date: "2026-12-18", mood: 4 }];
  const entries: HabitEntry[] = [{ habit_id: "h", user_id: ME, date: "2026-12-18", value: 1 }];

  it("evidence: what Home loaded on Dec 18 says 'done today', which is false on Dec 19", () => {
    // Home loaded its streaks once, with Dec 18 as "today". Left open (or the
    // phone's app kept in memory) until the next morning, it kept saying this:
    expect(summarizeStreaks([habit], checkins, entries, "2026-12-18").checkin.status).toBe("done-today");
    // The truth on Dec 19 (what a reload shows): not done yet today.
    expect(summarizeStreaks([habit], checkins, entries, "2026-12-19").checkin.status).toBe("pending");
    // The fix (components/useTodayKey.ts) notices the new day and reloads Home's cards.
  });

  it("a check-in started before midnight stays on the day it started", async () => {
    // CheckinFlow keeps the date it was opened with (on purpose): your
    // late-night journal belongs to that evening, not to the new day.
    const storage = createMemoryStorage();
    const store = createMockCheckinStore({ storage, getCurrentUserId: async () => ME });
    await store.saveCheckin("2026-12-18", { mood: 3 });
    await store.saveCheckin("2026-12-18", { journal_text: "written at 00:05" });
    const all: Checkin[] = await store.listCheckins("2000-01-01", "9999-12-31");
    expect(all.map((c) => [c.date, c.mood, c.journal_text])).toEqual([["2026-12-18", 3, "written at 00:05"]]);
  });
});

// Bug hunt 4: fuzzing (Dec 2026). Thousands of random cells (commas, quotes,
// line breaks, emoji, right-to-left text, lone surrogates) written by the
// export and read back by the separate reader above: nothing found, so this
// small seeded test stays to keep it that way.
describe("bug hunt 4: fuzzing the CSV export", () => {
  it("fuzz: any row of text reads back exactly", () => {
    let a = 3; // mulberry32, a seeded random generator: same inputs every run
    const rand = () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), a | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const pieces = ["", " ", ",", '"', '""', "\n", "\r\n", "\r", "é", "😀", "\u202e", "مرحبا", "\ud800", "=1+1", "-", "a"];
    const cell = () => Array.from({ length: Math.floor(rand() * 8) }, () => pieces[Math.floor(rand() * pieces.length)]).join("");
    for (let i = 0; i < 1000; i++) {
      const row = Array.from({ length: 1 + Math.floor(rand() * 5) }, cell);
      expect(readCsv(csvRow(row) + "\r\n")).toEqual([row]);
    }
  });
});
