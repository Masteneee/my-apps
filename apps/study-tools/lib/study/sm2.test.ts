// Tests for SM-2, exam mode, the daily plan, CSV import, and the new
// store methods. Dates are fixed strings, so the tests never depend on today.
import { describe, expect, it } from "vitest";
import { cleanAnkiHtml, detectDelimiter, parseCardsCsv, parseRows } from "./csv";
import { createMockStudyStore } from "./mock";
import {
  addDays, daysBetween, dueDate, NEW_CARD, NEW_PER_DAY, newStartedToday, nextExam, nextState, planDeck, stateFromReviews, type CardState,
} from "./sm2";
import type { Grade, Review } from "./types";
import { checkExamDates } from "./validation";
import { createMemoryStorage } from "../auth/mock";

const review = (cardId: string, grade: Grade, day: string): Review => ({ id: `${cardId}-${day}`, cardId, grade, reviewedAt: `${day}T12:00:00` });

describe("dates", () => {
  it("adds days across months and years", () => {
    expect(addDays("2026-12-30", 6)).toBe("2027-01-05");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysBetween("2026-12-04", "2026-12-10")).toBe(6);
  });
});

describe("SM-2", () => {
  it("good answers wait 1 day, then 6, then 6 x ease", () => {
    let s: CardState = NEW_CARD;
    s = nextState(s, 3, "2026-12-01");
    expect(s).toEqual({ repetitions: 1, intervalDays: 1, ease: 2.5, lastReviewed: "2026-12-01" });
    s = nextState(s, 3, "2026-12-02");
    expect(s.intervalDays).toBe(6);
    s = nextState(s, 3, "2026-12-08");
    expect(s.intervalDays).toBe(15); // 6 x 2.5
  });

  it("Facile raises the ease, Difficile lowers it, never below 1.3", () => {
    expect(nextState(NEW_CARD, 4, "2026-12-01").ease).toBe(2.6);
    expect(nextState(NEW_CARD, 2, "2026-12-01").ease).toBe(2.36);
    let s = NEW_CARD;
    for (let i = 0; i < 10; i += 1) s = nextState(s, 1, "2026-12-01");
    expect(s.ease).toBe(1.3);
  });

  it("À revoir starts the card over: tomorrow, 0 good answers in a row", () => {
    let s = nextState(nextState(nextState(NEW_CARD, 3, "2026-12-01"), 3, "2026-12-02"), 3, "2026-12-08");
    s = nextState(s, 1, "2026-12-23");
    expect(s.repetitions).toBe(0);
    expect(s.intervalDays).toBe(1);
    expect(s.ease).toBe(1.96); // 2.5 - 0.54
  });

  it("ease and wait have a ceiling", () => {
    let s = NEW_CARD;
    for (let i = 0; i < 60; i += 1) s = nextState(s, 4, addDays("2026-12-04", i));
    expect(s.ease).toBe(5);
    expect(s.intervalDays).toBe(3650);
  });

  it("stateFromReviews replays answers in time order", () => {
    const reviews = [review("a", 3, "2026-12-02"), review("a", 3, "2026-12-01")];
    expect(stateFromReviews(reviews)).toEqual({ repetitions: 2, intervalDays: 6, ease: 2.5, lastReviewed: "2026-12-02" });
    expect(stateFromReviews([])).toEqual(NEW_CARD);
  });
});

describe("exam mode", () => {
  const learned: CardState = { repetitions: 3, intervalDays: 15, ease: 2.5, lastReviewed: "2026-12-08" };

  it("finds the next exam on or after today", () => {
    expect(nextExam(["2026-11-01", "2026-12-18", "2026-12-12"], "2026-12-04")).toBe("2026-12-12");
    expect(nextExam(["2026-11-01"], "2026-12-04")).toBeNull();
  });

  it("with an exam coming, never waits more than half the days left before the eve", () => {
    expect(dueDate(learned, null)).toBe("2026-12-23");
    // Reviewed Dec 8, eve of the exam Dec 17: 9 days left, half = 5 (rounded up).
    expect(dueDate(learned, "2026-12-18")).toBe("2026-12-13");
    expect(dueDate(learned, "2027-02-01")).toBe("2026-12-23"); // exam far away: no change
  });

  it("the gaps shrink as the exam gets close, ending on the eve", () => {
    // A well-known card (wait 30 days), reviewed "Bien" every time it comes back.
    let state: CardState = { repetitions: 5, intervalDays: 30, ease: 2.5, lastReviewed: "2026-12-01" };
    const seen: string[] = [];
    for (let i = 0; i < 10; i++) {
      const day = dueDate(state, "2026-12-18")!;
      if (day >= "2026-12-18") break;
      seen.push(day);
      state = nextState(state, 3, day);
    }
    expect(seen).toEqual(["2026-12-09", "2026-12-13", "2026-12-15", "2026-12-16", "2026-12-17"]);
  });

  it("a card with a short wait keeps its own schedule", () => {
    const young: CardState = { repetitions: 1, intervalDays: 1, ease: 2.5, lastReviewed: "2026-12-08" };
    expect(dueDate(young, "2026-12-18")).toBe("2026-12-09");
  });

  it("never schedules the same day, even on the eve of the exam", () => {
    const eve: CardState = { ...learned, lastReviewed: "2026-12-17" };
    expect(dueDate(eve, "2026-12-18")).toBe("2026-12-18");
  });

  it("a new card has no due date", () => {
    expect(dueDate(NEW_CARD, "2026-12-18")).toBeNull();
  });
});

describe("planDeck", () => {
  it("sorts cards into due, new and learned", () => {
    const reviews = [review("old", 3, "2026-12-01"), review("ok", 3, "2026-12-03"), review("ok", 3, "2026-12-04")];
    const plan = planDeck(["old", "ok", "n1", "n2"], reviews, "2026-12-04", null);
    expect(plan.dueIds).toEqual(["old"]); // due 2026-12-02
    expect(plan.newIds).toEqual(["n1", "n2"]);
    expect(plan.learned).toBe(1);
    expect(plan.nextDue).toBe("2026-12-10");
  });

  it("limits new cards per day, counting those already started today", () => {
    const ids = Array.from({ length: 30 }, (_, i) => `c${i}`);
    const started = [review("c0", 3, "2026-12-04"), review("c1", 3, "2026-12-04")];
    expect(newStartedToday(started, "2026-12-04")).toBe(2);
    const plan = planDeck(ids, started, "2026-12-04", null, 2);
    expect(plan.newIds.length).toBe(NEW_PER_DAY - 2);
    expect(plan.newLeft).toBe(28 - (NEW_PER_DAY - 2));
  });
});

describe("new cards when an exam is coming (Dec 2026)", () => {
  const ids = Array.from({ length: 100 }, (_, i) => `c${i}`);

  it("starts enough cards a day to see them all: 100 cards, 3 days = 34", () => {
    const plan = planDeck(ids, [], "2026-12-21", "2026-12-24");
    expect(plan.newIds).toHaveLength(34);
    expect(plan.newLeft).toBe(66);
    expect(planDeck(ids, [], "2026-12-23", "2026-12-24").newIds).toHaveLength(100); // the eve: all of them
  });

  it("doesn't shrink or grow while you review today's cards", () => {
    const started = ids.slice(0, 10).map((id) => review(id, 3, "2026-12-21"));
    expect(planDeck(ids, started, "2026-12-21", "2026-12-24", 10).newIds).toHaveLength(24); // 34 - 10
  });

  it("stays at 20 with a far exam, no exam, or the exam today", () => {
    for (const exam of ["2027-02-01", null, "2026-12-21"]) {
      expect(planDeck(ids, [], "2026-12-21", exam).newIds).toHaveLength(NEW_PER_DAY);
    }
  });
});

describe("CSV / Anki import", () => {
  it("detects the separator", () => {
    expect(detectDelimiter("a\tb")).toBe("\t");
    expect(detectDelimiter("a;b,c")).toBe(";");
    expect(detectDelimiter("a,b")).toBe(",");
  });

  it("handles quotes, doubled quotes and line breaks inside quotes", () => {
    expect(parseRows('"a, b","say ""hi"""\n"line 1\nline 2",x', ",")).toEqual([["a, b", 'say "hi"'], ["line 1\nline 2", "x"]]);
  });

  it("reads a French Excel file with a header row", () => {
    const result = parseCardsCsv("Recto;Verso\nDérivée de $x^2$ ?;$2x$\n;vide\n");
    expect(result.cards).toEqual([{ front: "Dérivée de $x^2$ ?", back: "$2x$" }]);
    expect(result.skipped).toBe(1);
    expect(result.error).toBeNull();
  });

  it("reads an Anki plain-text export and cleans its HTML", () => {
    const anki = "#separator:tab\n#html:true\nCapitale du Québec ?\tQuébec<br>(la ville)\ttag1\n";
    expect(parseCardsCsv(anki).cards).toEqual([{ front: "Capitale du Québec ?", back: "Québec\n(la ville)" }]);
  });

  it("keeps math signs, removes only Anki's formatting tags", () => {
    expect(cleanAnkiHtml("x < 3 et y > 2")).toBe("x < 3 et y > 2");
    expect(cleanAnkiHtml("<div><b>gras</b></div><div>ligne</div>")).toBe("gras\nligne");
    expect(cleanAnkiHtml("&amp;lt;b&amp;gt;")).toBe("&lt;b&gt;");
  });

  it("anything else stays plain text (RichText never runs it)", () => {
    expect(parseCardsCsv("<script>alert(1)</script>;ok").cards[0].front).toBe("<script>alert(1)</script>");
  });

  it("says so when nothing usable is found", () => {
    expect(parseCardsCsv("juste une colonne").error).toMatch(/Aucune carte/);
  });
});

describe("exam dates, import and reviews in the demo store", () => {
  let n = 0;
  const store = createMockStudyStore(createMemoryStorage(), "u1", () => `id${(n += 1)}`, () => "2026-12-04T12:00:00.000Z");

  it("saves exam dates sorted, refuses bad ones", async () => {
    const course = await store.createCourse({ name: "Calcul 2", code: "" });
    expect((await store.setExamDates(course.id, ["2026-12-18", "2026-12-12", "2026-12-12"])).examDates).toEqual(["2026-12-12", "2026-12-18"]);
    await expect(store.setExamDates(course.id, ["2026-02-30"])).rejects.toThrow(/invalide/);
    expect(checkExamDates(Array.from({ length: 21 }, (_, i) => addDays("2027-01-01", i))).ok).toBe(false);
  });

  it("imports many cards and lists a deck's reviews", async () => {
    const course = await store.createCourse({ name: "Chimie", code: "" });
    const deck = await store.createDeck(course.id, "Moles");
    expect(await store.createCards(deck.id, [{ front: "a", back: "b" }, { front: "", back: "skip" }, { front: "c", back: "d" }])).toBe(2);
    const [first] = await store.listCards(deck.id);
    await store.recordReview(first.id, 3, { intervalDays: 1, ease: 2.5 });
    const reviews = await store.listReviews(deck.id);
    expect(reviews).toHaveLength(1);
    expect(reviews[0]).toMatchObject({ cardId: first.id, grade: 3, intervalDays: 1, ease: 2.5 });
  });
});

describe("bug hunt (Dec 2026): CSV import", () => {
  it("a French Excel row with decimal commas is still split on the ;", () => {
    // French Excel writes "1,5" for one and a half and doesn't quote it.
    expect(detectDelimiter("1,5 + 2,5 ?;4")).toBe(";");
    expect(parseCardsCsv("Combien font 1,5 + 2,5 ?;4\n0,5 × 3 ?;1,5").cards).toEqual([
      { front: "Combien font 1,5 + 2,5 ?", back: "4" },
      { front: "0,5 × 3 ?", back: "1,5" },
    ]);
  });

  it("a ; inside quotes doesn't count as the separator", () => {
    expect(detectDelimiter('"Définition; exemple",réponse')).toBe(",");
    expect(parseCardsCsv('"Définition; exemple",réponse').cards).toEqual([{ front: "Définition; exemple", back: "réponse" }]);
  });

  it("a plain comma file stays a comma file", () => {
    expect(detectDelimiter("2+2,4")).toBe(",");
    expect(parseCardsCsv("2+2,4").cards).toEqual([{ front: "2+2", back: "4" }]);
  });

  it("only Anki's settings lines at the top are skipped, not a card that starts with #", () => {
    // In Québec "# de" means "nombre de".
    const text = "#separator:Comma\nrecto,verso\n# de protons du carbone ?,6\n\"Liste\",\"un\n#deux\"";
    expect(parseCardsCsv(text).cards).toEqual([
      { front: "# de protons du carbone ?", back: "6" },
      { front: "Liste", back: "un\n#deux" },
    ]);
  });

  it("a BOM, Windows line ends and empty lines are fine", () => {
    expect(parseCardsCsv("\uFEFFa;b\r\n\r\nc;d\r\n").cards).toEqual([
      { front: "a", back: "b" },
      { front: "c", back: "d" },
    ]);
  });

  it("an empty file says there's nothing, without crashing", () => {
    expect(parseCardsCsv("").error).toMatch(/Aucune carte/);
    expect(parseCardsCsv("\n\n").cards).toEqual([]);
  });
});

describe("bug hunt (Dec 2026): dates and exam mode", () => {
  it("adds days across Feb 29 and the DST changes in Québec", () => {
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
    expect(daysBetween("2027-03-13", "2027-03-15")).toBe(2); // clocks jump forward on Mar 14
    expect(daysBetween("2026-10-31", "2026-11-02")).toBe(2); // clocks go back on Nov 1
  });

  it("an exam today: a card reviewed today waits its normal time, not 0 days", () => {
    const state: CardState = { repetitions: 3, intervalDays: 15, ease: 2.5, lastReviewed: "2026-12-18" };
    expect(dueDate(state, "2026-12-18")).toBe("2027-01-02");
  });

  it("the cap never puts a review before the next day", () => {
    const state: CardState = { repetitions: 3, intervalDays: 15, ease: 2.5, lastReviewed: "2026-12-17" };
    expect(dueDate(state, "2026-12-18")).toBe("2026-12-18");
  });

  it("an exam in the past is ignored", () => {
    expect(nextExam(["2026-12-01"], "2026-12-18")).toBeNull();
    expect(nextExam([], "2026-12-18")).toBeNull();
  });

  it("planDeck with no cards is empty, not an error", () => {
    expect(planDeck([], [], "2026-12-18", null)).toEqual({ dueIds: [], newIds: [], newLeft: 0, learned: 0, nextDue: null });
  });

  it("the daily new-card limit never goes below 0", () => {
    const ids = ["a", "b"];
    const plan = planDeck(ids, [], "2026-12-18", null, NEW_PER_DAY + 5);
    expect(plan.newIds).toEqual([]);
    expect(plan.newLeft).toBe(2);
  });

  it("answers given late at night still count for that day", () => {
    // A local time string (no Z) is read in the computer's own time zone, like localDate does.
    const late = { id: "r", cardId: "a", grade: 3 as Grade, reviewedAt: new Date("2026-12-18T23:30:00").toISOString() };
    expect(newStartedToday([late], "2026-12-18")).toBe(1);
    expect(stateFromReviews([late]).lastReviewed).toBe("2026-12-18");
  });
});
