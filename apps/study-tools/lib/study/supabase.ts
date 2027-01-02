// The REAL store: the study_* tables in Supabase. Row Level Security (see
// supabase/migrations) makes the database itself refuse anyone else's rows,
// so even a bug here can't show you another student's cards.
// Deleting a course deletes its decks, cards and reviews thanks to
// "on delete cascade" in the tables.

import type { SupabaseClient } from "@supabase/supabase-js";
import { friendlySupabaseError } from "../auth/supabase";
import { planRestore } from "./backup";
import type { Card, Course, Deck, DeckWithCount, Grade, Review, StudyStore, Explanations } from "./types";
import type { FocusSession } from "./focus";
import type { StudySlot } from "./slots";
import { checkCard, checkCourse, checkDeckName, checkExamDates, checkFocusSession, checkSlot } from "./validation";

// Rows as the database names them (snake_case), and how they become our types.
type CourseRow = { id: string; name: string; code: string; exam_dates: string[]; created_at: string };
type DeckRow = { id: string; course_id: string; name: string; created_at: string };
type CardRow = { id: string; deck_id: string; front: string; back: string; explain_quick: string; explain_standard: string; explain_detailed: string; created_at: string; updated_at: string };

const toCourse = (r: CourseRow): Course => ({ id: r.id, name: r.name, code: r.code, examDates: r.exam_dates ?? [], createdAt: r.created_at });
const toDeck = (r: DeckRow): Deck => ({ id: r.id, courseId: r.course_id, name: r.name, createdAt: r.created_at });
const toCard = (r: CardRow): Card => ({
  id: r.id,
  deckId: r.deck_id,
  front: r.front,
  back: r.back,
  explain: { rapide: r.explain_quick ?? "", standard: r.explain_standard ?? "", detaille: r.explain_detailed ?? "" },
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});
/** A checked card as database columns (the three explanations get their own column each). */
const cardColumns = (c: { front: string; back: string; explain: Explanations }) => ({
  front: c.front,
  back: c.back,
  explain_quick: c.explain.rapide,
  explain_standard: c.explain.standard,
  explain_detailed: c.explain.detaille,
});

type ReviewRow = { id: string; card_id: string; grade: number; reviewed_at: string; interval_days: number | null; ease: number | null };
const toReview = (r: ReviewRow): Review => ({
  id: r.id, cardId: r.card_id, grade: r.grade as Grade, reviewedAt: r.reviewed_at, intervalDays: r.interval_days, ease: r.ease,
});

type FocusRow = { id: string; course_id: string | null; started_at: string; minutes: number; completed: boolean };
type SlotRow = { id: string; course_id: string | null; weekday: number; start_time: string; minutes: number; place: string };
// Postgres sends a "time" as "16:00:00"; the app uses "16:00".
const toSlot = (r: SlotRow): StudySlot => ({ id: r.id, courseId: r.course_id, weekday: r.weekday, start: r.start_time.slice(0, 5), minutes: r.minutes, place: r.place });
const SLOT_COLUMNS = "id, course_id, weekday, start_time, minutes, place";
const toFocus = (r: FocusRow): FocusSession => ({ id: r.id, courseId: r.course_id, startedAt: r.started_at, minutes: r.minutes, completed: r.completed });

const COURSE_COLUMNS = "id, name, code, exam_dates, created_at";
const DECK_COLUMNS = "id, course_id, name, created_at";
const CARD_COLUMNS = "id, deck_id, front, back, explain_quick, explain_standard, explain_detailed, created_at, updated_at";

/**
 * Every row of a request, however many. Supabase sends at most 1000 at a time,
 * so this asks for 0-999, then 1000-1999... until a page isn't full.
 * The request must be sorted by something unique at the end (like id), or a
 * row could come back on two pages and another on none.
 */
async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999);
    fail(error);
    const got = (data ?? []) as T[];
    rows.push(...got);
    if (got.length < 1000) return rows;
  }
}

function fail(error: { code?: string; message: string } | null): void {
  if (error) throw new Error(friendlySupabaseError(error));
}

export function createSupabaseStudyStore(supabase: SupabaseClient): StudyStore {
  return {
    async listCourses() {
      const { data, error } = await supabase.from("study_courses").select(COURSE_COLUMNS).order("name");
      fail(error);
      return (data as CourseRow[]).map(toCourse);
    },
    async getCourse(id) {
      const { data, error } = await supabase.from("study_courses").select(COURSE_COLUMNS).eq("id", id).maybeSingle();
      fail(error);
      return data ? toCourse(data as CourseRow) : null;
    },
    async createCourse(input) {
      const checked = checkCourse(input);
      if (!checked.ok) throw new Error(checked.error);
      // user_id is filled in by the database (default auth.uid()), so the
      // browser can't even try to create a course for someone else.
      const { data, error } = await supabase.from("study_courses").insert(checked.value).select(COURSE_COLUMNS).single();
      fail(error);
      return toCourse(data as CourseRow);
    },
    async updateCourse(id, input) {
      const checked = checkCourse(input);
      if (!checked.ok) throw new Error(checked.error);
      const { data, error } = await supabase.from("study_courses").update(checked.value).eq("id", id).select(COURSE_COLUMNS).single();
      fail(error);
      return toCourse(data as CourseRow);
    },
    async setExamDates(id, dates) {
      const checked = checkExamDates(dates);
      if (!checked.ok) throw new Error(checked.error);
      const { data, error } = await supabase.from("study_courses").update({ exam_dates: checked.value }).eq("id", id).select(COURSE_COLUMNS).single();
      fail(error);
      return toCourse(data as CourseRow);
    },
    async deleteCourse(id) {
      fail((await supabase.from("study_courses").delete().eq("id", id)).error);
    },

    async listDecks(courseId) {
      // "study_cards(count)" asks Supabase to count each deck's cards in the same request.
      const { data, error } = await supabase
        .from("study_decks")
        .select(`${DECK_COLUMNS}, study_cards(count)`)
        .eq("course_id", courseId)
        .order("name");
      fail(error);
      return (data as (DeckRow & { study_cards: { count: number }[] })[]).map(
        (r): DeckWithCount => ({ ...toDeck(r), cardCount: r.study_cards?.[0]?.count ?? 0 }),
      );
    },
    async getDeck(id) {
      const { data, error } = await supabase.from("study_decks").select(DECK_COLUMNS).eq("id", id).maybeSingle();
      fail(error);
      return data ? toDeck(data as DeckRow) : null;
    },
    async createDeck(courseId, rawName) {
      const name = checkDeckName(rawName);
      if (!name.ok) throw new Error(name.error);
      const { data, error } = await supabase.from("study_decks").insert({ course_id: courseId, name: name.value }).select(DECK_COLUMNS).single();
      fail(error);
      return toDeck(data as DeckRow);
    },
    async renameDeck(id, rawName) {
      const name = checkDeckName(rawName);
      if (!name.ok) throw new Error(name.error);
      const { data, error } = await supabase.from("study_decks").update({ name: name.value }).eq("id", id).select(DECK_COLUMNS).single();
      fail(error);
      return toDeck(data as DeckRow);
    },
    async deleteDeck(id) {
      fail((await supabase.from("study_decks").delete().eq("id", id)).error);
    },

    async listCards(deckId) {
      const rows = await allRows<CardRow>((from, to) =>
        supabase.from("study_cards").select(CARD_COLUMNS).eq("deck_id", deckId).order("created_at").order("id").range(from, to));
      return rows.map(toCard);
    },
    async createCard(deckId, input) {
      const checked = checkCard(input);
      if (!checked.ok) throw new Error(checked.error);
      const { data, error } = await supabase.from("study_cards").insert({ deck_id: deckId, ...cardColumns(checked.value) }).select(CARD_COLUMNS).single();
      fail(error);
      return toCard(data as CardRow);
    },
    async createCards(deckId, inputs) {
      // created_at one millisecond apart: with the same time on every card, the
      // deck would show them in a random order instead of the file's.
      const start = Date.now();
      const rows = inputs
        .map(checkCard)
        .flatMap((c, i) => (c.ok ? [{ deck_id: deckId, ...cardColumns(c.value), created_at: new Date(start + i).toISOString() }] : []));
      // 500 at a time keeps each request a reasonable size.
      for (let i = 0; i < rows.length; i += 500) {
        fail((await supabase.from("study_cards").insert(rows.slice(i, i + 500))).error);
      }
      return rows.length;
    },
    async updateCard(id, input) {
      const checked = checkCard(input);
      if (!checked.ok) throw new Error(checked.error);
      const { data, error } = await supabase
        .from("study_cards")
        .update({ ...cardColumns(checked.value), updated_at: new Date().toISOString() })
        .eq("id", id)
        .select(CARD_COLUMNS)
        .single();
      fail(error);
      return toCard(data as CardRow);
    },
    async deleteCard(id) {
      fail((await supabase.from("study_cards").delete().eq("id", id)).error);
    },

    async recordReview(cardId, grade, schedule) {
      const { data, error } = await supabase
        .from("study_reviews")
        .insert({ card_id: cardId, grade, interval_days: schedule?.intervalDays ?? null, ease: schedule?.ease ?? null })
        .select("id")
        .single();
      fail(error);
      return (data as { id: string }).id;
    },
    async deleteReview(id) {
      fail((await supabase.from("study_reviews").delete().eq("id", id)).error);
    },
    async listReviews(deckId) {
      // "study_cards!inner(deck_id)" joins each review to its card, so we can
      // filter on the card's deck. RLS still limits it to YOUR reviews.
      const rows = await allRows<ReviewRow>((from, to) =>
        supabase
          .from("study_reviews")
          .select("id, card_id, grade, reviewed_at, interval_days, ease, study_cards!inner(deck_id)")
          .eq("study_cards.deck_id", deckId)
          .order("reviewed_at")
          .order("id")
          .range(from, to));
      return rows.map(toReview);
    },

    async listSlots() {
      const { data, error } = await supabase.from("study_slots").select(SLOT_COLUMNS).order("weekday").order("start_time");
      fail(error);
      return (data as SlotRow[]).map(toSlot);
    },
    async createSlot(input) {
      const checked = checkSlot(input);
      if (!checked.ok) throw new Error(checked.error);
      const { courseId, weekday, start, minutes, place } = checked.value;
      const { data, error } = await supabase
        .from("study_slots")
        .insert({ course_id: courseId, weekday, start_time: start, minutes, place })
        .select(SLOT_COLUMNS)
        .single();
      fail(error);
      return toSlot(data as SlotRow);
    },
    async deleteSlot(id) {
      fail((await supabase.from("study_slots").delete().eq("id", id)).error);
    },

    async recordFocusSession(input) {
      const checked = checkFocusSession(input);
      if (!checked.ok) throw new Error(checked.error);
      const { courseId, startedAt, minutes, completed } = checked.value;
      fail((await supabase.from("study_focus_sessions").insert({ course_id: courseId, started_at: startedAt, minutes, completed })).error);
    },
    async listFocusSessions(sinceIso) {
      const rows = await allRows<FocusRow>((from, to) =>
        supabase
          .from("study_focus_sessions")
          .select("id, course_id, started_at, minutes, completed")
          .gte("started_at", sinceIso)
          .order("started_at", { ascending: false })
          .order("id")
          .range(from, to));
      return rows.map(toFocus);
    },

    async restoreBackup(backup) {
      const [courses, focus, slots] = await Promise.all([this.listCourses(), this.listFocusSessions("1970-01-01T00:00:00.000Z"), this.listSlots()]);
      const rows = planRestore(backup, { courses, focus, slots }, () => crypto.randomUUID(), Date.now());
      const insert = async (table: string, all: object[]) => {
        for (let i = 0; i < all.length; i += 500) fail((await supabase.from(table).insert(all.slice(i, i + 500))).error);
      };
      try {
        // Parents first: the security rules check that a deck's course is yours, and so on down.
        await insert("study_courses", rows.courses.map((c) => ({ id: c.id, name: c.name, code: c.code, exam_dates: c.examDates })));
        await insert("study_decks", rows.decks.map((d) => ({ id: d.id, course_id: d.courseId, name: d.name })));
        await insert("study_cards", rows.cards.map((c) => ({ id: c.id, deck_id: c.deckId, ...cardColumns(c), created_at: c.createdAt })));
        await insert("study_reviews", rows.reviews.map((r) => ({ card_id: r.cardId, grade: r.grade, reviewed_at: r.reviewedAt, interval_days: r.intervalDays, ease: r.ease })));
        await insert("study_slots", rows.slots.map((s) => ({ course_id: s.courseId, weekday: s.weekday, start_time: s.start, minutes: s.minutes, place: s.place })));
        await insert("study_focus_sessions", rows.focus.map((f) => ({ course_id: f.courseId, started_at: f.startedAt, minutes: f.minutes, completed: f.completed })));
      } catch (e) {
        // Cut halfway (no network...): remove the new courses, and everything in them goes too.
        // If even that fails (still no network), say so instead of leaving a surprise.
        const { error } = await supabase.from("study_courses").delete().in("id", rows.courses.map((c) => c.id));
        if (error && rows.courses.length) throw new Error("La connexion a coupé en plein milieu. Un cours incomplet est peut-être resté : supprime-le avant de réessayer.");
        throw e;
      }
    },
  };
}
