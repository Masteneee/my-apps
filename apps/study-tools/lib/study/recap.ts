// Last week in three numbers: time studied, cards learned, share remembered.
// Pure functions, like progress.ts. It only reads reviews and focus sessions
// that are already saved, so there's nothing new in the database.

import { minutesThisWeek, weekStart, type FocusSession } from "./focus";
import { cardMastery } from "./mastery";
import { addDays, daysBetween, localDate } from "./sm2";
import type { Review } from "./types";

/** The recap shows from Monday to Wednesday: still useful if you skip Monday. */
export const RECAP_DAYS = 3;

/** Monday and Sunday of the week before `today`. */
export function lastWeek(today: string): { from: string; to: string } {
  const monday = weekStart(today);
  return { from: addDays(monday, -7), to: addDays(monday, -1) };
}

export function isRecapDay(today: string): boolean {
  return daysBetween(weekStart(today), today) < RECAP_DAYS;
}

export type Recap = {
  minutes: { courseId: string | null; minutes: number }[]; // biggest first
  learned: number; // cards that became "acquises" during the week
  /** 0 to 100, or null if no card from an earlier day came back. */
  remembered: number | null;
};

/** Last week's numbers, or null if nothing happened (then the card stays hidden). */
export function weekRecap(reviews: Review[], sessions: FocusSession[], today: string): Recap | null {
  const { from, to } = lastWeek(today);

  // Each card's answers, oldest first.
  const byCard = new Map<string, Review[]>();
  for (const r of [...reviews].sort((a, b) => a.reviewedAt.localeCompare(b.reviewedAt))) {
    const list = byCard.get(r.cardId);
    if (list) list.push(r);
    else byCard.set(r.cardId, [r]);
  }

  let learned = 0;
  let tested = 0;
  let kept = 0;
  let answered = false;
  for (const list of byCard.values()) {
    const before = list.filter((r) => localDate(r.reviewedAt) < from);
    const untilSunday = list.filter((r) => localDate(r.reviewedAt) <= to);
    if (untilSunday.length === before.length) continue; // not seen last week
    answered = true;
    if (cardMastery(untilSunday) === "acquise" && cardMastery(before) !== "acquise") learned += 1;

    // "Remembered" only counts a real memory test: the FIRST answer of a day,
    // on a card you already saw on an earlier day. Seeing a card again two
    // minutes after missing it proves nothing.
    for (let i = Math.max(1, before.length); i < untilSunday.length; i++) {
      if (localDate(untilSunday[i].reviewedAt) === localDate(untilSunday[i - 1].reviewedAt)) continue;
      tested += 1;
      if (untilSunday[i].grade > 1) kept += 1; // 1 = "À revoir", the only "I forgot"
    }
  }

  // Same sum as the focus page, asked as if today were last Sunday.
  const minutes = minutesThisWeek(sessions, to);
  if (!answered && minutes.length === 0) return null;
  return { minutes, learned, remembered: tested === 0 ? null : Math.round((kept * 100) / tested) };
}
