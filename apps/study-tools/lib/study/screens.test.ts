// Bug hunt 2 (Dec 2026): the screens. Each bug found in a page (components/)
// was moved into a small pure function here, so it can be tested without a
// browser. Every test below failed before its fix.
import { describe, expect, it } from "vitest";
import { pickStorage } from "../auth/mock";
import { decodeImportFile, parseCardsCsv } from "./csv";
import { sameTimer, startTimer } from "./focus";
import { keyAction } from "./review";

describe("bug hunt 2 (Dec 2026): review keyboard", () => {
  it("Ctrl, Cmd or Alt + a digit never grades (those switch browser tabs)", () => {
    expect(keyAction("1", true, { withModifier: true })).toBeNull();
    expect(keyAction("Enter", false, { withModifier: true })).toBeNull();
  });

  it("Enter or Space on a focused link or button is left to that link or button", () => {
    // Tab to "← Retour", press Enter: it must open the link, not flip the card.
    expect(keyAction("Enter", false, { onLinkOrButton: true })).toBeNull();
    expect(keyAction(" ", false, { onLinkOrButton: true })).toBeNull();
  });

  it("still flips and grades normally", () => {
    expect(keyAction(" ", false, {})).toEqual({ kind: "flip" });
    // After clicking "Voir l'explication", the focus is on a button: 3 still grades.
    expect(keyAction("3", true, { onLinkOrButton: true })).toEqual({ kind: "grade", grade: 3 });
  });
});

describe("bug hunt 2 (Dec 2026): CSV file encoding", () => {
  // "Dérivée;2x" as French Excel saves it ("CSV (séparateur : point-virgule)"):
  // Windows-1252, where é is the single byte 0xE9.
  const excelBytes = new Uint8Array([0x44, 0xe9, 0x72, 0x69, 0x76, 0xe9, 0x65, 0x3b, 0x32, 0x78]);

  it("reads an old Excel (Windows-1252) file with its accents", () => {
    // What the page did before (file.text() always reads UTF-8): "D�riv�e".
    expect(new TextDecoder().decode(excelBytes)).toContain("\uFFFD");
    expect(decodeImportFile(excelBytes)).toBe("Dérivée;2x");
    expect(parseCardsCsv(decodeImportFile(excelBytes)).cards).toEqual([{ front: "Dérivée", back: "2x" }]);
  });

  it("reads UTF-8 files (Anki, Google Sheets, 'CSV UTF-8') as before, without the BOM", () => {
    const utf8 = new TextEncoder().encode("\uFEFFDérivée;2x");
    expect(decodeImportFile(utf8)).toBe("Dérivée;2x");
  });
});

describe("bug hunt 2 (Dec 2026): focus timer open in two tabs", () => {
  const timer = startTimer("pomodoro", "c1", Date.UTC(2026, 11, 19, 15, 0));

  it("knows the saved timer is still this one", () => {
    expect(sameTimer({ ...timer }, timer)).toBe(true);
  });

  it("says no once another tab finished it (removed) or started a new one", () => {
    expect(sameTimer(null, timer)).toBe(false);
    expect(sameTimer(startTimer("start5", "c1", timer.startedAt + 60_000), timer)).toBe(false);
    expect(sameTimer("broken", timer)).toBe(false);
  });
});

describe("bug hunt 2 (Dec 2026): blocked browser storage", () => {
  it("falls back to memory when reading localStorage throws (cookies blocked)", () => {
    const storage = pickStorage(() => {
      throw new Error("SecurityError: access is denied for this document");
    });
    storage.setItem("k", "v");
    expect(storage.getItem("k")).toBe("v");
  });

  it("falls back when localStorage is null (Firefox with storage turned off)", () => {
    const storage = pickStorage(() => null);
    storage.setItem("firefox", "ok");
    expect(storage.getItem("firefox")).toBe("ok");
  });

  it("every part of the app gets the SAME fallback, so they see each other's data", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    pickStorage(blocked).setItem("shared", "1");
    expect(pickStorage(blocked).getItem("shared")).toBe("1");
  });

  it("uses the real storage when it works", () => {
    const real = { getItem: () => "real", setItem: () => {}, removeItem: () => {} };
    expect(pickStorage(() => real)).toBe(real);
  });
});
