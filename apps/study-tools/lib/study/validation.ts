// Pure checks for what people type. The same limits are in the database
// (supabase/migrations/*_study_tables.sql), so both sides agree.
import type { FocusSessionInput } from "./focus";
import { MAX_SESSION_MINUTES } from "./focus";
import type { CardInput, CourseInput } from "./types";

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

export function checkDeckName(raw: string): Checked<string> {
  const name = raw.trim();
  if (!name) return { ok: false, error: "Donne un nom au paquet." };
  if (name.length > LIMITS.deckName) return { ok: false, error: `Le nom doit faire au plus ${LIMITS.deckName} caractères.` };
  return { ok: true, value: name };
}

export function checkCard(input: CardInput): Checked<CardInput> {
  // Only trim the ends: spaces and line breaks inside can matter for math.
  const front = input.front.trim();
  const back = input.back.trim();
  if (!front || !back) return { ok: false, error: "Remplis le recto et le verso." };
  if (front.length > LIMITS.cardSide || back.length > LIMITS.cardSide) {
    return { ok: false, error: `Chaque côté doit faire au plus ${LIMITS.cardSide} caractères.` };
  }
  return { ok: true, value: { front, back } };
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

/** Stage 3: a focus session before saving (same limits as the database). */
export function checkFocusSession(input: FocusSessionInput, nowMs: number = Date.now()): Checked<FocusSessionInput> {
  if (!Number.isInteger(input.minutes) || input.minutes < 1 || input.minutes > MAX_SESSION_MINUTES) {
    return { ok: false, error: `Une séance dure de 1 à ${MAX_SESSION_MINUTES} minutes.` };
  }
  const started = Date.parse(input.startedAt);
  if (Number.isNaN(started) || started > nowMs + 5 * 60_000) return { ok: false, error: "Heure de début invalide." };
  return { ok: true, value: { courseId: input.courseId, startedAt: new Date(started).toISOString(), minutes: input.minutes, completed: input.completed === true } };
}
