import { describe, expect, it } from "vitest";
import { firstSteps, firstStepsKey, showFirstSteps } from "./first-steps";
import type { Overview } from "./overview";
import type { Course } from "./types";

const course: Course = { id: "c1", name: "Chimie", code: "", examDates: [], createdAt: "2026-12-01" };
const empty: Overview = { decks: [], reviews: [], progress: {} };
const done = (steps: ReturnType<typeof firstSteps>) => steps.filter((s) => s.done).map((s) => s.id);

describe("first steps", () => {
  it("nothing is ticked in an empty notebook, and every link goes to the form", () => {
    const steps = firstSteps([], empty);
    expect(done(steps)).toEqual([]);
    expect(steps.map((s) => s.href)).toEqual(["#ajouter-cours", "#ajouter-cours", "#ajouter-cours"]);
  });

  it("a course ticks step 1 and points step 2 at that course", () => {
    const steps = firstSteps([course], { decks: [], reviews: [], progress: { c1: { learned: 0, seen: 0, total: 0 } } });
    expect(done(steps)).toEqual(["course"]);
    expect(steps[1].href).toBe("/cours/c1");
  });

  it("cards tick step 2, and step 3 opens that deck's review", () => {
    const overview: Overview = {
      decks: [{ deckId: "d1", deckName: "Acides", courseName: "Chimie", exam: null, due: 0, fresh: 3 }],
      reviews: [],
      progress: { c1: { learned: 0, seen: 0, total: 3 } },
    };
    const steps = firstSteps([course], overview);
    expect(done(steps)).toEqual(["course", "cards"]);
    expect(steps[2].href).toBe("/paquet/d1/reviser");
  });

  it("one answered card ticks step 3, and the card goes away by itself", () => {
    const steps = firstSteps([course], { decks: [], reviews: [], progress: { c1: { learned: 0, seen: 1, total: 3 } } });
    expect(done(steps)).toEqual(["course", "cards", "review"]);
    expect(showFirstSteps(steps, false)).toBe(false);
  });

  it("Masquer hides it even with steps left; the key is per person", () => {
    expect(showFirstSteps(firstSteps([], empty), true)).toBe(false);
    expect(showFirstSteps(firstSteps([], empty), false)).toBe(true);
    expect(firstStepsKey("a")).not.toBe(firstStepsKey("b"));
  });
});
