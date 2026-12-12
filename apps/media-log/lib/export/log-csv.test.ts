import { describe, expect, it } from "vitest";
import { parseCsv } from "../import/csv";
import type { LogWithMedia } from "../media/types";
import { EXPORT_COLUMNS, csvCell, exportFileName, logsToCsv } from "./log-csv";

function log(title: string, extra: Partial<LogWithMedia> = {}): LogWithMedia {
  const day = "2026-03-10";
  return {
    id: `log-${title}`,
    user_id: "me",
    media_item_id: `item-${title}`,
    status: "completed",
    rating: 4.5,
    progress: null,
    progress_unit: null,
    review_text: null,
    started_at: null,
    finished_at: day,
    rewatch: false,
    created_at: `${day}T12:00:00.000Z`,
    media: { id: `item-${title}`, type: "movie", source: "tmdb", source_id: "123", title, year: 2001, cover_url: null, creators: [], total_units: null, genres: [], cached_at: `${day}T12:00:00.000Z` },
    ...extra,
  };
}

describe("csvCell", () => {
  it("leaves plain text, numbers and empty values simple", () => {
    expect(csvCell("Dune")).toBe("Dune");
    expect(csvCell(4.5)).toBe("4.5");
    expect(csvCell(null)).toBe("");
  });

  it("quotes commas, quotes and line breaks", () => {
    expect(csvCell("Crouching Tiger, Hidden Dragon")).toBe('"Crouching Tiger, Hidden Dragon"');
    expect(csvCell('The "Best" One')).toBe('"The ""Best"" One"');
    expect(csvCell("line one\nline two")).toBe('"line one\nline two"');
  });

  it("never lets a text start like a spreadsheet formula", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("-ism")).toBe("'-ism");
    expect(csvCell("@home, again")).toBe(`"'@home, again"`);
    expect(csvCell("\tSUM(1)")).toBe("'\tSUM(1)");
  });
});

describe("logsToCsv", () => {
  it("writes a header row, then one row per log in the order given", () => {
    const text = logsToCsv([log("Newest"), log("Oldest")]);
    expect(text.startsWith("")).toBe(true); // the BOM, so Excel reads accents
    const rows = parseCsv(text);
    expect(rows[0]).toEqual([...EXPORT_COLUMNS]);
    expect(rows.map((r) => r[1])).toEqual(["Title", "Newest", "Oldest"]);
  });

  it("reads back exactly with our own CSV reader (round trip)", () => {
    const tricky = log("Amélie, again", {
      review_text: 'Loved it.\nSaid "wow" twice, then cried',
      rewatch: true,
      progress: 12,
      progress_unit: "episode",
      media: { ...log("x").media, title: "Amélie, again", creators: ["Jean-Pierre Jeunet", "Guillaume Laurant"], year: null },
    });
    const [, row] = parseCsv(logsToCsv([tricky]));
    const cell = (name: (typeof EXPORT_COLUMNS)[number]) => row[EXPORT_COLUMNS.indexOf(name)];
    expect(cell("Title")).toBe("Amélie, again");
    expect(cell("Review")).toBe('Loved it.\nSaid "wow" twice, then cried');
    expect(cell("Creators")).toBe("Jean-Pierre Jeunet; Guillaume Laurant");
    expect(cell("Year")).toBe("");
    expect(cell("Rewatch")).toBe("yes");
    expect(cell("Progress")).toBe("12");
    expect(cell("Rating")).toBe("4.5");
    expect(row).toHaveLength(EXPORT_COLUMNS.length);
  });

  it("still writes the header when nothing is logged", () => {
    expect(parseCsv(logsToCsv([]))).toEqual([[...EXPORT_COLUMNS]]);
  });
});

describe("exportFileName", () => {
  it("names the file after the user and the day", () => {
    expect(exportFileName("Amasten", "2026-12-11")).toBe("media-log-amasten-2026-12-11.csv");
    expect(exportFileName(null, "2026-12-11")).toBe("media-log-2026-12-11.csv");
    expect(exportFileName("../../x", "2026-12-11")).toBe("media-log-x-2026-12-11.csv");
  });
});
