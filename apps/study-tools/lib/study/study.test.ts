import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createMemoryStorage } from "../auth/mock";
import { createMockStudyStore, dataKey } from "./mock";
import { answer, currentCard, isFinished, keyAction, mixedQueue, sameAnswer, shuffle, startSession } from "./review";
import { longDate } from "./clock";
import { cleanAnkiHtml } from "./csv";
import { NEW_CARD, nextState } from "./sm2";
import { renderMath } from "./math";
import { tokenize } from "./rich-text";
import { checkCard, checkCourse, checkDeckName, courseErrorField, deckErrorField } from "./validation";

function newStore(storage = createMemoryStorage(), userId = "u1") {
  let n = 0;
  let t = 0;
  return createMockStudyStore(storage, userId, () => `id${++n}`, () => new Date(Date.UTC(2026, 11, 4, 0, 0, t++)).toISOString());
}

describe("validation", () => {
  it("cleans courses and upper-cases the code", () => {
    expect(checkCourse({ name: "  Calcul 2 ", code: " 201-nyb-05 " })).toEqual({ ok: true, value: { name: "Calcul 2", code: "201-NYB-05" } });
    expect(checkCourse({ name: " ", code: "" }).ok).toBe(false);
    expect(checkCourse({ name: "x".repeat(81), code: "" }).ok).toBe(false);
  });
  it("needs both sides of a card and a deck name", () => {
    expect(checkCard({ front: "Q", back: " " }).ok).toBe(false);
    expect(checkCard({ front: "x".repeat(4001), back: "a" }).ok).toBe(false);
    expect(checkDeckName("  Intégrales ")).toEqual({ ok: true, value: "Intégrales" });
  });
  it("points only checkCourse's own sentences at a box (review fix)", () => {
    const errorOf = (name: string, code: string) => {
      const r = checkCourse({ name, code });
      return r.ok ? "" : r.error;
    };
    expect(courseErrorField(errorOf(" ", ""))).toBe("name");
    expect(courseErrorField(errorOf("x".repeat(81), ""))).toBe("name");
    expect(courseErrorField(errorOf("Calcul", "x".repeat(21)))).toBe("code");
    // A network error is nobody's typo: no box gets the blame.
    expect(courseErrorField("Failed to fetch")).toBeNull();
    expect(courseErrorField("Le stockage du navigateur est plein (code 22).")).toBeNull();
  });
});

describe("renaming (Dec 2026)", () => {
  it("a course keeps its decks, cards, answers and exam dates", async () => {
    const storage = createMemoryStorage();
    const store = newStore(storage);
    const course = await store.createCourse({ name: "Chimei", code: "" });
    const deck = await store.createDeck(course.id, "Atomse");
    const card = await store.createCard(deck.id, { front: "q", back: "r" });
    await store.recordReview(card.id, 3);
    await store.setExamDates(course.id, ["2026-12-18"]);

    expect(await store.updateCourse(course.id, { name: " Chimie ", code: "202-nyb" })).toMatchObject({ id: course.id, name: "Chimie", code: "202-NYB", examDates: ["2026-12-18"] });
    await store.renameDeck(deck.id, " Atomes ");

    const reloaded = newStore(storage); // a second store on the same data = a page reload
    expect((await reloaded.getCourse(course.id))?.name).toBe("Chimie");
    expect(await reloaded.listDecks(course.id)).toEqual([{ ...deck, name: "Atomes", cardCount: 1 }]);
    expect(await reloaded.listReviews(deck.id)).toHaveLength(1);
  });

  it("an empty name is refused, points at the name box, and changes nothing", async () => {
    const store = newStore();
    const course = await store.createCourse({ name: "Chimie", code: "" });
    const deck = await store.createDeck(course.id, "Atomes");
    await expect(store.updateCourse(course.id, { name: "  ", code: "" })).rejects.toThrow("Donne un nom au cours.");
    await expect(store.renameDeck(deck.id, "  ")).rejects.toThrow("Donne un nom au paquet.");
    expect((await store.getCourse(course.id))?.name).toBe("Chimie");
    expect((await store.getDeck(deck.id))?.name).toBe("Atomes");
    expect(deckErrorField("Donne un nom au paquet.")).toBe("name");
    expect(deckErrorField("Failed to fetch")).toBeNull();
  });
});

describe("mock store", () => {
  it("creates a course, a deck and cards, and counts them", async () => {
    const store = newStore();
    const course = await store.createCourse({ name: "Chimie", code: "202-NYB" });
    const deck = await store.createDeck(course.id, "Stoechiométrie");
    await store.createCard(deck.id, { front: "Masse molaire de H2O ?", back: "$18\\,\\text{g/mol}$" });
    await store.createCard(deck.id, { front: "Avogadro ?", back: "$6{,}022\\times10^{23}$" });
    expect(await store.listDecks(course.id)).toEqual([{ ...deck, cardCount: 2 }]);
    expect((await store.listCards(deck.id)).map((c) => c.front)).toEqual(["Masse molaire de H2O ?", "Avogadro ?"]);
  });

  it("deleting a course deletes its decks, cards and reviews", async () => {
    const storage = createMemoryStorage();
    const store = newStore(storage);
    const course = await store.createCourse({ name: "Chimie", code: "" });
    const deck = await store.createDeck(course.id, "A");
    const card = await store.createCard(deck.id, { front: "q", back: "r" });
    await store.recordReview(card.id, 3);
    await store.deleteCourse(course.id);
    expect(JSON.parse(storage.getItem(dataKey("u1"))!)).toEqual({ courses: [], decks: [], cards: [], reviews: [], focus: [], slots: [] });
  });

  it("each account only sees its own data (like RLS)", async () => {
    const storage = createMemoryStorage();
    await newStore(storage, "alice").createCourse({ name: "Secret", code: "" });
    expect(await newStore(storage, "bob").listCourses()).toEqual([]);
  });

  it("refuses a deck in a course that isn't yours, and a review on an unknown card", async () => {
    const storage = createMemoryStorage();
    const alice = await newStore(storage, "alice").createCourse({ name: "A", code: "" });
    await expect(newStore(storage, "bob").createDeck(alice.id, "x")).rejects.toThrow("Cours introuvable.");
    await expect(newStore(storage).recordReview("nope", 3)).rejects.toThrow("Carte introuvable.");
  });

  it("edits a card and keeps it in place", async () => {
    const store = newStore();
    const deck = await store.createDeck((await store.createCourse({ name: "A", code: "" })).id, "D");
    const card = await store.createCard(deck.id, { front: "old", back: "b" });
    const edited = await store.updateCard(card.id, { front: "new", back: "b" });
    expect(edited.front).toBe("new");
    expect(edited.updatedAt > card.updatedAt).toBe(true);
  });
});

describe("rich text", () => {
  it("splits inline and display math from text", () => {
    expect(tokenize("Calcule $x^2$ puis $$\\int_0^1 x\\,dx$$")).toEqual([
      { kind: "text", value: "Calcule " },
      { kind: "math", tex: "x^2", display: false },
      { kind: "text", value: " puis " },
      { kind: "math", tex: "\\int_0^1 x\\,dx", display: true },
    ]);
  });
  it("reads bold, italic, code and line breaks", () => {
    expect(tokenize("**Règle** du *produit*\n`u dv`")).toEqual([
      { kind: "bold", value: "Règle" },
      { kind: "text", value: " du " },
      { kind: "italic", value: "produit" },
      { kind: "break" },
      { kind: "code", value: "u dv" },
    ]);
  });
  it("\\$ is a real dollar sign, not math", () => {
    expect(tokenize("Coûte \\$5 et \\$6")).toEqual([{ kind: "text", value: "Coûte $5 et $6" }]);
  });
  it("keeps HTML as plain text (security)", () => {
    expect(tokenize("<img src=x onerror=alert(1)>")).toEqual([{ kind: "text", value: "<img src=x onerror=alert(1)>" }]);
  });
  it("KaTeX refuses links and escapes HTML inside math (security)", () => {
    const link = renderMath("\\href{javascript:alert(1)}{clic}", false);
    // The command is refused (shown in red as text): no link tag, no href attribute.
    expect(link).not.toContain("<a ");
    expect(link).not.toContain("href=");
    const html = renderMath("\\text{<script>alert(1)</script>}", false);
    expect(html).not.toContain("<script>");
  });
  it("a LaTeX typo shows an error instead of crashing", () => {
    expect(() => renderMath("\\frac{1", false)).not.toThrow();
  });
});

describe("review session", () => {
  const fixed = () => 0; // always picks index 0: a predictable shuffle

  it("shuffles without losing or adding cards", () => {
    expect(shuffle(["a", "b", "c", "d"]).sort()).toEqual(["a", "b", "c", "d"]);
    expect(shuffle(["a", "b", "c"], fixed)).toEqual(["b", "c", "a"]);
  });

  it("goes through every card once, and 'À revoir' brings a card back at the end", () => {
    let s = startSession(["a", "b"], fixed); // order: b, a
    expect(currentCard(s)).toBe("b");
    s = answer(s, 1); // b again later
    expect(s.queue).toEqual(["a", "b"]);
    s = answer(s, 3);
    s = answer(s, 4);
    expect(isFinished(s)).toBe(true);
    expect(s.seen).toBe(3);
    expect(s.counts).toEqual({ 1: 1, 2: 0, 3: 1, 4: 1 });
  });

  it("answer() never changes the old session", () => {
    const s = startSession(["a"]);
    answer(s, 3);
    expect(s.queue).toEqual(["a"]);
  });

  it("keyboard: space/enter flips, 1-4 grade only after flipping", () => {
    expect(keyAction(" ", false)).toEqual({ kind: "flip" });
    expect(keyAction("Enter", false)).toEqual({ kind: "flip" });
    expect(keyAction("3", false)).toBeNull();
    expect(keyAction("3", true)).toEqual({ kind: "grade", grade: 3 });
    expect(keyAction("5", true)).toBeNull();
  });
});

describe("answer before you flip", () => {
  it("spots a typed answer that is the card's answer, ignoring accents, case and punctuation", () => {
    expect(sameAnswer("Électron", "électron")).toBe(true);
    expect(sameAnswer("  la mitochondrie. ", "**La mitochondrie**")).toBe(true);
    expect(sameAnswer("x^3/3", "$x^3/3$")).toBe(true);
    expect(sameAnswer("proton", "électron")).toBe(false);
    expect(sameAnswer("", "électron")).toBe(false);
    expect(sameAnswer("...", "!!!")).toBe(false);
  });
});

describe("mixed review", () => {
  it("shuffles the decks' due cards together, then their new cards", () => {
    const plans = [
      { dueIds: ["a1", "a2", "a3"], newIds: ["aN"] },
      { dueIds: ["b1", "b2", "b3"], newIds: ["bN"] },
    ];
    let seed = 1;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const queue = mixedQueue(plans, random);
    expect(queue.slice(0, 6).sort()).toEqual(["a1", "a2", "a3", "b1", "b2", "b3"]);
    expect(queue.slice(6).sort()).toEqual(["aN", "bN"]);
    // Interleaved: the first three due cards are not all from the same deck.
    expect(new Set(queue.slice(0, 3).map((id) => id[0])).size).toBe(2);
  });
});

describe("database rules (migration file)", () => {
  const sql = readFileSync(new URL("../../supabase/migrations/20261204100000_study_tables.sql", import.meta.url), "utf8").toLowerCase();
  const tables = [...sql.matchAll(/create table if not exists public\.(\w+)/g)].map((m) => m[1]);

  it("has the four study tables", () => {
    expect(tables).toEqual(["study_courses", "study_decks", "study_cards", "study_reviews"]);
  });
  it("turns on RLS for every table, and every rule is about YOUR rows", () => {
    for (const table of tables) {
      expect(sql).toContain(`alter table public.${table} enable row level security`);
    }
    const policies = [...sql.matchAll(/create policy[^;]+;/g)].map((m) => m[0]);
    expect(policies.length).toBe(15);
    for (const policy of policies) expect(policy).toContain("auth.uid()) = user_id");
  });
  it("never gives anything to logged-out visitors", () => {
    expect(sql).not.toMatch(/to anon/);
    expect(sql).not.toContain("using (true)");
  });
});

describe("found by using the app on a phone (Jan 2027)", () => {
  it("the same deck four times in one evening doesn't push its cards weeks away", () => {
    const once = nextState(NEW_CARD, 3, "2027-01-02");
    const again = [3, 4, 3].reduce((state, g) => nextState(state, g as 3 | 4, "2027-01-02"), once);
    expect(again).toEqual(once);
    expect(nextState(again, 3, "2027-01-03").intervalDays).toBe(6); // the next day counts
    expect(nextState(once, 1, "2027-01-02").repetitions).toBe(0); // a miss always counts
  });

  it("an import keeps math that looks like a tag, and still drops real tags", () => {
    expect(cleanAnkiHtml("0<p<1 et q>0 ?")).toBe("0<p<1 et q>0 ?");
    expect(cleanAnkiHtml("Si a<b et b>c")).toBe("Si a<b et b>c");
    expect(cleanAnkiHtml('<p class="x">Un <b>mot</b> <span style="color: red">rouge</span><font color=red>!</font></p>')).toBe("Un mot rouge!");
    expect(cleanAnkiHtml('<p hidden>a</p><span xml:lang = "fr">b</span>')).toBe("a\nb");
    // A long file full of almost-tags must stay fast.
    const start = performance.now();
    cleanAnkiHtml("<p a = ".repeat(20_000) + "<p" + " ".repeat(20_000) + "x");
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it("writes the first of the month in French", () => {
    expect(longDate("2027-02-01")).toBe("lundi 1er février");
    expect(longDate("2027-02-11")).toBe("jeudi 11 février");
    expect(longDate("2027-02-01", { day: "numeric", month: "long" })).toBe("1er février");
  });
});
