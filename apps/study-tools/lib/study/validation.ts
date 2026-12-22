// Pure checks for what people type. The same limits are in the database
// (supabase/migrations/*_study_tables.sql), so both sides agree.
import type { FocusSessionInput } from "./focus";
import { MAX_SESSION_MINUTES } from "./focus";
import { LEVELS } from "../practice/levels";
import { NO_EXPLANATIONS, type CardInput, type CourseInput, type Explanations } from "./types";
import { MAX_PLACE_LENGTH, MAX_SLOT_MINUTES, MIN_SLOT_MINUTES, type StudySlotInput } from "./slots";

export const LIMITS = { courseName: 80, courseCode: 20, deckName: 80, cardSide: 4000 };

export type Checked<T> = { ok: true; value: T } | { ok: false; error: string };

export function checkCourse(input: CourseInput): Checked<CourseInput> {
  const name = input.name.trim();
  const code = input.code.trim().toUpperCase();
  if (!name) return { ok: false, error: "Donne un nom au cours." };
  if (name.length > LIMITS.courseName) return { ok: false, error: `Le nom doit faire au plus ${LIMITS.courseName} caractères.` };
  if (code.length > LIMITS.courseCode) return { ok: false, error: `Le code doit faire au plus ${LIMITS.courseCode} caractères.` };
  return { ok: true, value: { name, code } };
}

/**
 * Which box of the "Ajouter un cours" form an error is about (review fix).
 * Only checkCourse's exact sentences point at a box; anything else (no
 * network, storage full) is nobody's typo, so it gives null.
 */
export function courseErrorField(message: string): "name" | "code" | null {
  if (message === "Donne un nom au cours." || message === `Le nom doit faire au plus ${LIMITS.courseName} caractères.`) return "name";
  if (message === `Le code doit faire au plus ${LIMITS.courseCode} caractères.`) return "code";
  return null;
}

/** The same for a deck, which only has a name: checkDeckName's sentences point at it, the rest at nothing. */
export function deckErrorField(message: string): "name" | null {
  return message === "Donne un nom au paquet." || message === `Le nom doit faire au plus ${LIMITS.deckName} caractères.` ? "name" : null;
}

export function checkDeckName(raw: string): Checked<string> {
  const name = raw.trim();
  if (!name) return { ok: false, error: "Donne un nom au paquet." };
  if (name.length > LIMITS.deckName) return { ok: false, error: `Le nom doit faire au plus ${LIMITS.deckName} caractères.` };
  return { ok: true, value: name };
}

export function checkCard(input: CardInput): Checked<Required<CardInput> & { explain: Explanations }> {
  // Only trim the ends: spaces and line breaks inside can matter for math.
  const front = input.front.trim();
  const back = input.back.trim();
  if (!front || !back) return { ok: false, error: "Remplis le recto et le verso." };
  if (front.length > LIMITS.cardSide || back.length > LIMITS.cardSide) {
    return { ok: false, error: `Chaque côté doit faire au plus ${LIMITS.cardSide} caractères.` };
  }
  // The three optional explanations, trimmed, same size limit.
  const explain = { ...NO_EXPLANATIONS };
  for (const level of LEVELS) {
    const text = (input.explain?.[level] ?? "").trim();
    if (text.length > LIMITS.cardSide) return { ok: false, error: `Une explication fait au plus ${LIMITS.cardSide} caractères.` };
    explain[level] = text;
  }
  return { ok: true, value: { front, back, explain } };
}

export const MAX_EXAM_DATES = 20;

/** Real calendar dates only, sorted, no duplicates, at most 20 (same as the database). */
export function checkExamDates(dates: string[]): Checked<string[]> {
  const clean = [...new Set(dates)].sort();
  for (const d of clean) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(`${d}T00:00:00Z`)) || new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) !== d) {
      return { ok: false, error: "Date d'examen invalide." };
    }
  }
  if (clean.length > MAX_EXAM_DATES) return { ok: false, error: `Au plus ${MAX_EXAM_DATES} dates d'examen.` };
  return { ok: true, value: clean };
}

/** A focus session before saving (same limits as the database). */
export function checkFocusSession(input: FocusSessionInput, nowMs: number = Date.now()): Checked<FocusSessionInput> {
  if (!Number.isInteger(input.minutes) || input.minutes < 1 || input.minutes > MAX_SESSION_MINUTES) {
    return { ok: false, error: `Une séance dure de 1 à ${MAX_SESSION_MINUTES} minutes.` };
  }
  const started = Date.parse(input.startedAt);
  if (Number.isNaN(started) || started > nowMs + 5 * 60_000) return { ok: false, error: "Heure de début invalide." };
  return { ok: true, value: { courseId: input.courseId, startedAt: new Date(started).toISOString(), minutes: input.minutes, completed: input.completed === true } };
}

// ---------- Study slots ----------

/** Same rules as the database (migration 20261205100000_study_slots.sql). */
export function checkSlot(input: StudySlotInput): Checked<StudySlotInput> {
  if (!Number.isInteger(input.weekday) || input.weekday < 1 || input.weekday > 7) return { ok: false, error: "Choisis un jour." };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.start)) return { ok: false, error: "Heure invalide (ex. 16:00)." };
  if (!Number.isInteger(input.minutes) || input.minutes < MIN_SLOT_MINUTES || input.minutes > MAX_SLOT_MINUTES) {
    return { ok: false, error: `Une plage dure de ${MIN_SLOT_MINUTES} à ${MAX_SLOT_MINUTES} minutes.` };
  }
  const place = input.place.trim();
  if (place.length > MAX_PLACE_LENGTH) return { ok: false, error: `Le lieu fait au plus ${MAX_PLACE_LENGTH} caractères.` };
  if (/[\u0000-\u001f]/.test(place)) return { ok: false, error: "Le lieu contient un caractère invalide." };
  return { ok: true, value: { courseId: input.courseId, weekday: input.weekday, start: input.start, minutes: input.minutes, place } };
}
