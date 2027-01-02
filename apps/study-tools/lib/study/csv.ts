// Import cards from a CSV file or an Anki "Notes in Plain Text" export.
// Pure: text in, cards out. The file never runs as code: every
// field ends up as plain card text, shown through RichText like any card.

import type { CardInput } from "./types";
import { LIMITS } from "./validation";

export const MAX_IMPORT_CARDS = 2000;
export const MAX_IMPORT_BYTES = 1_000_000;

export type ImportResult = { cards: CardInput[]; skipped: number; error: string | null };

/**
 * Bytes of an imported file -> text. Most files are UTF-8 (Anki, Google
 * Sheets, Excel's "CSV UTF-8"). But French Excel's usual "CSV (séparateur :
 * point-virgule)" is saved in Windows-1252, where "é" is ONE byte that isn't
 * valid UTF-8: read as UTF-8 it becomes "�". So: try UTF-8 strictly
 * (fatal: true throws on a bad byte), and if it fails, read Windows-1252.
 * The UTF-8 decoder also drops the invisible BOM at the start, if any.
 * Bug hunt 4: Excel's "Texte Unicode (*.txt)" is UTF-16, two bytes per letter,
 * starting with the mark FF FE (or FE FF). Read as UTF-8 it came out as
 * "ÿþD\u0000é\u0000...". Those two first bytes say which order the bytes are in.
 */
export function decodeImportFile(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

// An Anki settings line: "#", a few letters or spaces, then ":" ("#separator:tab",
// "#html:true", "#tags column:3"). A card like "# de protons ?;6" has no ":"
// right after its words, so it is kept, even on the first line.
const ANKI_SETTING = /^#[a-z ]+:/i;

/** Which character splits the columns: tab (Anki), ";" (French Excel) or ",". */
export function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/).find((l) => l.trim() !== "" && !ANKI_SETTING.test(l)) ?? "";
  if (firstLine.includes("\t")) return "\t";
  // Count only the separators that can really split columns: not the ones
  // inside "quotes", and not a comma between two digits (in French "1,5" is
  // one number, and French Excel doesn't put quotes around it).
  const outside = firstLine.replace(/"[^"]*"/g, "");
  const semi = (outside.match(/;/g) ?? []).length;
  // (?<!\d), = a comma NOT right after a digit; ,(?!\d) = a comma NOT right before
  // one. So "1,5" doesn't count, but "a,b" and "1, b" do.
  const comma = (outside.match(/(?<!\d),|,(?!\d)/g) ?? []).length;
  return semi > 0 && semi >= comma ? ";" : ",";
}

/**
 * Splits CSV text into rows of fields. Handles "quoted fields", "" inside
 * quotes (one ") and line breaks inside quotes (a multi-line answer).
 */
export function parseRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    // Read one character at a time. `quoted` remembers if we are inside "...",
    // where the delimiter and line breaks are just text, not separators.
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field === "") quoted = true;
    else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/**
 * Anki exports can contain a bit of HTML. Line breaks stay, simple formatting
 * tags go. Only those known tags: a math card like "x < 3 et y > 2" must
 * keep its < and >. Anything else stays as plain text (it's never run).
 */
export function cleanAnkiHtml(text: string): string {
  return text
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(div|p)>/gi, "\n")
    // A real tag is <b>, </b> or <p class="x">. "0<p<1 et q>0" also starts with
    // "<p", but what follows isn't name="value": it's math, so it stays.
    .replace(/<\/?(div|p|span|b|i|u|strong|em|font|sup|sub)(\s+hidden|\s+[\w:-]+\s*=\s*("[^"]*"|'[^']*'|[^\s"'<>]+))*\s*\/?>/gi, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&") // last, so "&amp;lt;" becomes "&lt;" and not "<"
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const HEADER_WORDS = new Set(["recto", "verso", "front", "back", "question", "réponse", "reponse", "answer"]);

export function parseCardsCsv(text: string): ImportResult {
  if (text.length > MAX_IMPORT_BYTES) return { cards: [], skipped: 0, error: "Fichier trop gros (1 Mo maximum)." };
  // Anki puts settings lines like "#separator:tab" at the TOP. Only those are
  // skipped: further down, a card can start with "#" ("# de protons ?").
  const lines = text.replace(/^﻿/, "").split(/\r?\n/);
  let first = 0;
  while (first < lines.length && ANKI_SETTING.test(lines[first])) first += 1;
  const body = lines.slice(first).join("\n");
  const rows = parseRows(body, detectDelimiter(body)).filter((r) => r.some((f) => f.trim() !== ""));
  if (rows.length > 0 && HEADER_WORDS.has(rows[0][0].trim().toLowerCase())) rows.shift();
  const cards: CardInput[] = [];
  let skipped = 0;
  for (const row of rows) {
    const front = cleanAnkiHtml(row[0] ?? "");
    const back = cleanAnkiHtml(row[1] ?? "");
    if (!front || !back || front.length > LIMITS.cardSide || back.length > LIMITS.cardSide) {
      skipped += 1;
      continue;
    }
    if (cards.length >= MAX_IMPORT_CARDS) return { cards, skipped, error: `Seulement les ${MAX_IMPORT_CARDS} premières cartes ont été lues.` };
    cards.push({ front, back });
  }
  if (cards.length === 0) return { cards, skipped, error: "Aucune carte trouvée. Il faut 2 colonnes : recto, verso." };
  return { cards, skipped, error: null };
}
