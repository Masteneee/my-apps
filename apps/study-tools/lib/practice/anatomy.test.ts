import { describe, expect, it } from "vitest";
import { AXES, MOVEMENTS, movementGenerator, positionGenerator, withA } from "./anatomy";
import { seeded } from "./random";

const SEEDS = Array.from({ length: 300 }, (_, i) => i * 7919 + 1);

describe("Anatomie", () => {
  it("every question has 4 different choices, and the answer is one of them", () => {
    for (const g of [positionGenerator, movementGenerator]) {
      for (const seed of SEEDS) {
        const ex = g.make(seeded(seed));
        expect(new Set(ex.choices).size, ex.prompt).toBe(4);
        expect(ex.choices).toContain(ex.answer);
      }
    }
  });

  it("position answers match facts written by hand", () => {
    const facts: [string, string, string][] = [
      ["le coude", "au poignet", "proximale"],
      ["les doigts", "à l'épaule", "distale"],
      ["le pouce", "à l'auriculaire", "latérale"], // palms to the front
      ["l'œil", "à l'oreille", "médiale"],
      ["l'humérus", "au biceps", "profonde"],
      ["le cœur", "à la colonne vertébrale", "antérieure"],
      ["le nombril", "au menton", "inférieure"],
    ];
    const all = SEEDS.map((s) => positionGenerator.make(seeded(s)));
    for (const [a, b, term] of facts) {
      const ex = all.find((e) => e.prompt.includes(`, ${a} `) && e.prompt.endsWith(`par rapport ${b}.`));
      expect(ex?.answer, `${a} / ${b}`).toBe(term);
    }
  });

  it("never offers a term that could also be right", () => {
    // The elbow is distal to the shoulder AND lower: the up/down terms would be a second right answer.
    for (const axis of AXES.filter((x) => x.terms[0] === "proximale")) {
      expect(axis.other).toEqual(["superficielle", "profonde"]);
    }
    // The sternum is in front of the heart AND closer to the skin.
    expect(AXES.find((x) => x.terms[0] === "antérieure")!.other).not.toContain("superficielle");
  });

  it("movements: both directions of every gesture come up, with the right name", () => {
    const seen = new Map(SEEDS.map((s) => movementGenerator.make(seeded(s))).map((e) => [e.prompt, e.answer]));
    expect(seen.size).toBe(MOVEMENTS.length * 2);
    const answerTo = (words: string) => [...seen].find(([prompt]) => prompt.includes(words))?.[1];
    expect(answerTo("écartes le bras")).toBe("abduction");
    expect(answerTo("paume vers le haut")).toBe("supination");
    expect(answerTo("sur la pointe des pieds")).toBe("flexion plantaire");
  });

  it("writes à + article the French way", () => {
    expect(["le nez", "les doigts", "la hanche", "l'œil"].map(withA)).toEqual(["au nez", "aux doigts", "à la hanche", "à l'œil"]);
  });
});
