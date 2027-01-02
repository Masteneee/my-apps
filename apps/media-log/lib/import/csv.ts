// A small CSV reader, shared by the file imports (Letterboxd, Goodreads).
// Pure function, tested in csv.test.ts.

/** The most rows we read from a Letterboxd or Goodreads file (each one is a question to a catalog). */
export const CSV_ROWS_MAX = 3000;

/**
 * A small CSV reader (RFC 4180): commas between cells, and a cell in "double
 * quotes" may hold commas, line breaks and "" (one quote). Film names like
 * "Crouching Tiger, Hidden Dragon" need this: splitting on commas would break them.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const clean = text.replace(/^﻿/, ""); // some files start with an invisible "BOM" character
  // A spreadsheet set to French saves with ; between cells (its comma is for 4,5). The header tells.
  const header = clean.split(/[\r\n]/, 1)[0];
  const separator = header.includes(";") && !header.includes(",") ? ";" : ",";
  for (let i = 0; i < clean.length; i++) {
    const char = clean[i];
    if (quoted) {
      if (char === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"' && cell === "") {
      // A quote only starts a "quoted cell" as the cell's first character. In the
      // middle (The 12" Single) it is just a character; otherwise one stray quote
      // would swallow every row after it into a single cell.
      quoted = true;
    } else if (char === separator) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}
