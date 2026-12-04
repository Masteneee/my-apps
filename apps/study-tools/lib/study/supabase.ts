// The REAL store: the study_* tables in Supabase. Row Level Security (see
// supabase/migrations) makes the database itself refuse anyone else's rows,
// so even a bug here can't show you another student's cards.
// Deleting a course deletes its decks, cards and reviews thanks to
// "on delete cascade" in the tables.

import type { SupabaseClient } from "@supabase/supabase-js";
import { friendlySupabaseError } from "../auth/supabase";
import type { Card, Course, Deck, DeckWithCount, StudyStore } from "./types";
import { checkCard, checkCourse, checkDeckName } from "./validation";

// Rows as the database names them (snake_case), and how they become our types.
type CourseRow = { id: string; name: string; code: string; exam_dates: string[]; created_at: string };
type DeckRow = { id: string; course_id: string; name: string; created_at: string };
type CardRow = { id: string; deck_id: string; front: string; back: string; created_at: string; updated_at: string };

const toCourse = (r: CourseRow): Course => ({ id: r.id, name: r.name, code: r.code, examDates: r.exam_dates ?? [], createdAt: r.created_at });
const toDeck = (r: DeckRow): Deck => ({ id: r.id, courseId: r.course_id, name: r.name, createdAt: r.created_at });
const toCard = (r: CardRow): Card => ({ id: r.id, deckId: r.deck_id, front: r.front, back: r.back, createdAt: r.created_at, updatedAt: r.updated_at });

const COURSE_COLUMNS = "id, name, code, exam_dates, created_at";
const DECK_COLUMNS = "id, course_id, name, created_at";
const CARD_COLUMNS = "id, deck_id, front, back, created_at, updated_at";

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
      const { data, error } = await supabase.from("study_cards").select(CARD_COLUMNS).eq("deck_id", deckId).order("created_at");
      fail(error);
      return (data as CardRow[]).map(toCard);
    },
    async createCard(deckId, input) {
      const checked = checkCard(input);
      if (!checked.ok) throw new Error(checked.error);
      const { data, error } = await supabase.from("study_cards").insert({ deck_id: deckId, ...checked.value }).select(CARD_COLUMNS).single();
      fail(error);
      return toCard(data as CardRow);
    },
    async updateCard(id, input) {
      const checked = checkCard(input);
      if (!checked.ok) throw new Error(checked.error);
      const { data, error } = await supabase
        .from("study_cards")
        .update({ ...checked.value, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select(CARD_COLUMNS)
        .single();
      fail(error);
      return toCard(data as CardRow);
    },
    async deleteCard(id) {
      fail((await supabase.from("study_cards").delete().eq("id", id)).error);
    },

    async recordReview(cardId, grade) {
      fail((await supabase.from("study_reviews").insert({ card_id: cardId, grade })).error);
    },
  };
}
