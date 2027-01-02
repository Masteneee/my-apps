// "Prêt pour l'examen ?" and the review calendar ("calendrier de révision").
// Pure functions, like mastery.ts: give them counts or reviews, get answers.
//
// READINESS is the share of the course's cards that are "acquises" (answered
// well twice in a row on two different days, the same rule as the mastery map). With the exam date,
// it also says how many cards are left to firm up and about how many a day
// that means. No secret formula: you could check every number by hand.
//
// THE CALENDAR counts your answers per day over the last CALENDAR_WEEKS
// weeks, one square per day, darker when you reviewed more. Days use the
// local date (localDate), so a review at 11 PM still counts for today.

import { MASTERY_ORDER, type Mastery } from "./mastery";
import { addDays, daysBetween, localDate } from "./sm2";
import type { Review } from "./types";

// ---------------------------------------------------------------------------
// Readiness
// ---------------------------------------------------------------------------

export type Readiness = {
  total: number;
  acquired: number;
  /** 0 to 100, rounded down so "100 %" only shows when every card is acquise. */
  percent: number;
  /** Cards that aren't acquise yet. */
  left: number;
  /** Days until the exam (0 = today), or null without an exam. */
  daysLeft: number | null;
  /** About how many cards to firm up per day, or null without an exam or when nothing is left. */
  perDay: number | null;
};

/** Adds up several decks' counts into one. */
export function sumCounts(list: Record<Mastery, number>[]): Record<Mastery, number> {
  const total: Record<Mastery, number> = { nouvelle: 0, fragile: 0, "en-cours": 0, acquise: 0 };
  for (const counts of list) for (const m of MASTERY_ORDER) total[m] += counts[m];
  return total;
}

export function examReadiness(counts: Record<Mastery, number>, today: string, exam: string | null): Readiness {
  const total = MASTERY_ORDER.reduce((sum, m) => sum + counts[m], 0);
  const acquired = counts.acquise;
  const left = total - acquired;
  // Math.floor: 99.6 % stays 99 %. Saying 100 % with one card left would be a lie.
  // Multiply BEFORE dividing: 29 / 100 * 100 gives 28.999999999999996 in a computer
  // (floor would say 28 %), while 2900 / 100 is exactly 29.
  const percent = total === 0 ? 0 : Math.floor((acquired * 100) / total);
  const daysLeft = exam === null ? null : Math.max(0, daysBetween(today, exam));
  // The exam day itself is for the exam, so the days to study are the days BEFORE it (at least 1).
  const perDay = daysLeft === null || left === 0 ? null : Math.ceil(left / Math.max(1, daysLeft));
  return { total, acquired, percent, left, daysLeft, perDay };
}

/** One sentence in French for the card. */
export function readinessSentence(r: Readiness): string {
  if (r.total === 0) return "Ajoute des cartes pour voir où tu en es.";
  if (r.left === 0) return "Toutes tes cartes sont acquises. Une révision légère suffit.";
  const cartes = (n: number) => `${n} carte${n === 1 ? "" : "s"}`;
  if (r.daysLeft === null) return `${cartes(r.left)} à consolider. Ajoute la date d'examen pour un rythme par jour.`;
  if (r.daysLeft === 0) return `Examen aujourd'hui : relis tes ${cartes(r.left)} fragiles ou en cours, sans en ajouter.`;
  return `${cartes(r.left)} à consolider, environ ${r.perDay} par jour d'ici l'examen.`;
}

// ---------------------------------------------------------------------------
// The review calendar
// ---------------------------------------------------------------------------

export const CALENDAR_WEEKS = 12;

export type CalendarDay = { date: string; count: number; level: 0 | 1 | 2 | 3 | 4; future: boolean };

/** How dark a square is: 0 = nothing, then 1-9, 10-24, 25-49, 50+ answers. */
export function reviewLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count === 0) return 0;
  if (count < 10) return 1;
  if (count < 25) return 2;
  if (count < 50) return 3;
  return 4;
}

/** Day of the week with Monday = 0 ... Sunday = 6. */
function mondayIndex(date: string): number {
  return (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/**
 * Weeks of 7 days (Monday first), oldest week first; the last week holds
 * today. Days after today are marked `future` and drawn empty.
 * `dayOf` turns a review's time into a date; tests pass a fixed one.
 */
export function reviewCalendar(
  reviews: Review[],
  today: string,
  weeks: number = CALENDAR_WEEKS,
  dayOf: (iso: string) => string = localDate,
): CalendarDay[][] {
  const counts = new Map<string, number>();
  for (const r of reviews) {
    const day = dayOf(r.reviewedAt);
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  const firstMonday = addDays(today, -mondayIndex(today) - 7 * (weeks - 1));
  const grid: CalendarDay[][] = [];
  for (let w = 0; w < weeks; w++) {
    const week: CalendarDay[] = [];
    for (let d = 0; d < 7; d++) {
      const date = addDays(firstMonday, w * 7 + d);
      const count = counts.get(date) ?? 0;
      week.push({ date, count, level: reviewLevel(count), future: date > today });
    }
    grid.push(week);
  }
  return grid;
}

/** "41 révisions sur 9 jours" for the last weeks, or a gentle empty line. */
export function calendarSummary(grid: CalendarDay[][]): string {
  const days = grid.flat().filter((d) => d.count > 0);
  const answers = days.reduce((sum, d) => sum + d.count, 0);
  if (answers === 0) return "Pas encore de révision ces dernières semaines.";
  return `${answers} réponse${answers === 1 ? "" : "s"} sur ${days.length} jour${days.length === 1 ? "" : "s"}.`;
}

// ---------------------------------------------------------------------------
// The gentle streak ("série")
// ---------------------------------------------------------------------------
//
// Days in a row with at least one answer, with ONE free day per week (lundi to
// dimanche): missing a single day doesn't wipe your streak, missing two in
// the same week does. Today doesn't break it either while it's still going:
// if you haven't studied yet today, the streak counts up to yesterday.

export type Streak = { days: number; freeDayUsedThisWeek: boolean; studiedToday: boolean };

export function reviewStreak(reviews: Review[], today: string, dayOf: (iso: string) => string = localDate): Streak {
  const active = new Set(reviews.map((r) => dayOf(r.reviewedAt)));
  const studiedToday = active.has(today);
  const mondayOf = (date: string) => addDays(date, -mondayIndex(date));
  const freeUsed = new Set<string>(); // the Mondays of weeks whose free day is spent
  const freeCounted = new Set<string>(); // ...of those, the ones that really sit inside the streak

  let days = 0;
  let pending: string[] = []; // free days we passed; they count only if an active day comes before them
  let date = studiedToday ? today : addDays(today, -1);
  // 400 days is plenty, and makes sure the loop always ends.
  for (let i = 0; i < 400; i++, date = addDays(date, -1)) {
    if (active.has(date)) {
      days += 1 + pending.length;
      for (const week of pending) freeCounted.add(week);
      pending = [];
      continue;
    }
    const week = mondayOf(date);
    if (freeUsed.has(week)) break;
    freeUsed.add(week);
    pending.push(week);
  }
  return { days, freeDayUsedThisWeek: freeCounted.has(mondayOf(today)), studiedToday };
}

export function streakSentence(s: Streak): string {
  if (s.days === 0) return s.studiedToday ? "" : "Une seule carte aujourd'hui lance ta série.";
  const jours = `${s.days} jour${s.days === 1 ? "" : "s"}`;
  const free = s.freeDayUsedThisWeek ? " Ton jour de congé de la semaine est utilisé." : " Tu as un jour de congé cette semaine.";
  return `Série de ${jours}.${free}`;
}
