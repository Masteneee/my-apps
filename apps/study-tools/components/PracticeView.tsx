"use client";
// One practice exercise. The exercise comes from the generator and
// the seed in the address (?graine=123), so a refresh shows the same one and
// "Nouvel exercice" just picks a new seed.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { findGenerator, type Exercise, type Level } from "@/lib/practice";
import { DEFAULT_LEVEL, LEVELS, LEVEL_HINTS, LEVEL_LABELS, cleanLevel, levelKey, moreDetail } from "@/lib/practice/levels";
import { newSeed, seeded } from "@/lib/practice/random";
import { isClose, parseFrNumber } from "@/lib/practice/tex";
import { RichText } from "./RichText";
import { useMathSettled } from "./useMath";
import { buttonPrimary, buttonSecondary, buttonSecondaryInline, card, input, label, link } from "./ui";
import { SkeletonPage } from "./Skeleton";
import { useAnnounce } from "./useAnnounce";

export function PracticeView({ id, seed }: { id: string; seed: number | null }) {
  const router = useRouter();
  const generator = findGenerator(id);

  // No seed in the address yet: pick one in the browser (not on the server,
  // so the page the server sends and the one React builds are the same).
  useEffect(() => {
    if (generator && seed === null) router.replace(`/exercices/${id}?graine=${newSeed()}`);
  }, [generator, seed, id, router]);

  const exercise = useMemo(() => (generator && seed !== null ? generator.make(seeded(seed)) : null), [generator, seed]);
  // Speed pass (Dec 2026): KaTeX now arrives a moment after the page (see
  // useMath.ts). An exercise is almost all math, so keep the skeleton until it's
  // here rather than flash raw LaTeX and then jump. But if the download FAILS
  // (offline), show the exercise anyway with raw LaTeX (RichText's fallback):
  // before, the page stayed on the skeleton forever.
  const mathReady = useMathSettled();

  // After "Nouvel exercice", the focus goes to the new question (its text
  // changed, but nothing told a screen reader). A ref, not on first load:
  // there the focus stays at the top of the page, as usual.
  const askedNew = useRef(false);
  useEffect(() => {
    if (!askedNew.current || !exercise || !mathReady) return;
    askedNew.current = false;
    document.getElementById("enonce")?.focus();
  }, [exercise, mathReady]);

  if (!generator) return <p className={card}>Cet exercice n&apos;existe pas. <Link href="/exercices" className={link}>Voir la liste</Link></p>;
  if (!exercise || !mathReady) return <SkeletonPage label="Chargement de l'exercice" />;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/exercices" className={`${link} text-sm`}>← Exercices</Link>
        <h1 className="mt-2 text-2xl font-semibold">{generator.title}</h1>
        <p className="text-sm text-muted">{generator.subject}</p>
      </div>
      {/* key: a new seed starts a fresh exercise (empty answer, solution closed). */}
      <ExerciseCard key={seed} exercise={exercise} subject={generator.subject} />
      <button type="button" className={buttonPrimary} onClick={() => {
        askedNew.current = true;
        // Anatomy has few questions: draw again if it's the one on screen.
        let next = newSeed();
        while (generator.make(seeded(next)).prompt === exercise.prompt) next = newSeed();
        router.push(`/exercices/${id}?graine=${next}`);
      }}>
        Nouvel exercice
      </button>
    </div>
  );
}

/** What "Vérifier" says, shown under the box and read out. */
const RESULT_TEXT: Record<"right" | "wrong" | "unreadable", (answer: string, example?: string) => string> = {
  right: (answer) => `Bonne réponse : ${answer}.`,
  wrong: () => "Pas tout à fait. Tu peux réessayer, ou ouvrir la solution.",
  unreadable: (_answer, example = "12,5") => `Écris seulement le nombre, par exemple ${example}.`,
};

function ExerciseCard({ exercise, subject }: { exercise: Exercise; subject: string }) {
  const [typed, setTyped] = useState("");
  const [result, setResult] = useState<"right" | "wrong" | "unreadable" | null>(null);
  const [open, setOpen] = useState(false);
  // Multiple choice only: the last one you tapped.
  const [picked, setPicked] = useState<string | null>(null);
  // A number like 3,2 × 10⁻⁴ is typed "3,2e-4": show that in the box and under it.
  const powerOfTen = exercise.numeric?.powerOfTen ?? false;
  const example = powerOfTen ? "3,2e-4" : "12,5";
  // The result is read out each time you press "Vérifier", even when it's the
  // same as last time (accessibility pass 2).
  const { announce, region } = useAnnounce();

  function check(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!exercise.numeric) return;
    const value = parseFrNumber(typed);
    const next = Number.isNaN(value) ? "unreadable" : isClose(value, exercise.numeric.value, exercise.numeric.tolerance, exercise.numeric.absolute) ? "right" : "wrong";
    setResult(next);
    announce(RESULT_TEXT[next](exercise.answer, example));
    // The field to fix keeps (or gets back) the focus, e.g. after a click on Vérifier.
    if (next !== "right") document.getElementById("answer")?.focus();
  }

  function choose(choice: string) {
    const next = choice === exercise.answer ? "right" : "wrong";
    setPicked(choice);
    setResult(next);
    announce(RESULT_TEXT[next](exercise.answer));
  }

  return (
    <>
      {region}
      {/* id + tabIndex -1: "Nouvel exercice" sends the focus here. */}
      <section id="enonce" tabIndex={-1} className={`${card} space-y-4`} aria-label="Énoncé">
        <p className="text-lg leading-relaxed"><RichText text={exercise.prompt} /></p>
        {exercise.numeric ? (
          <form onSubmit={check} className="space-y-2">
            <label htmlFor="answer" className={label}>Ta réponse{exercise.numeric.unit && ` (en ${exercise.numeric.unit})`}</label>
            <div className="flex gap-2">
              <input
                id="answer"
                // The number keyboard of a phone has no "e" and often no minus sign.
                inputMode={powerOfTen ? "text" : "decimal"}
                autoComplete="off"
                aria-invalid={result === "wrong" || result === "unreadable" ? true : undefined}
                aria-describedby={[powerOfTen && "answer-hint", result && "answer-result"].filter(Boolean).join(" ") || undefined}
                value={typed} onChange={(e) => setTyped(e.target.value)} className={`${input} mt-0 min-w-0 flex-1`} placeholder={`ex. ${example}`} />
              <button type="submit" className={`${buttonSecondaryInline} px-5`}>Vérifier</button>
            </div>
            {powerOfTen && <p id="answer-hint" className="text-sm text-muted">Pour écrire 3,2 × 10⁻⁴, tape 3,2e-4.</p>}
            {result && (
              // Not a live region itself: announce() above reads it (a box that
              // appears with its text is often skipped by screen readers).
              <p id="answer-result" className="text-sm">
                {result === "right" ? <span className="font-semibold">{RESULT_TEXT.right(exercise.answer)}</span> : RESULT_TEXT[result](exercise.answer, example)}
              </p>
            )}
          </form>
        ) : exercise.choices ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Choix de réponse">
              {exercise.choices.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  aria-pressed={choice === picked}
                  onClick={() => choose(choice)}
                  // replace, not add: with both border colours in the list, Tailwind's order wins (see ui.ts).
                  className={choice === picked ? `${buttonSecondary.replace("border-line", "border-accent")} bg-accent-soft` : buttonSecondary}
                >
                  {choice}
                </button>
              ))}
            </div>
            {result && <p className={`text-sm ${result === "right" ? "font-semibold" : ""}`}>{RESULT_TEXT[result](exercise.answer)}</p>}
          </div>
        ) : (
          <p className="text-sm text-muted">Fais-le sur papier, puis compare avec la solution.</p>
        )}
      </section>

      {open ? (
        <Explanation exercise={exercise} subject={subject} />
      ) : (
        // The button disappears: the Solution heading takes the focus (see Explanation).
        <button type="button" className={buttonSecondary} onClick={() => setOpen(true)}>Voir la solution</button>
      )}
    </>
  );
}

function Explanation({ exercise, subject }: { exercise: Exercise; subject: string }) {
  // The level is remembered per subject, only in this browser. Nothing counts
  // how often someone switches (see the rules in lib/practice/levels.ts).
  // Read once when the solution opens (only ever in the browser: it opens on
  // a click, so the server never renders this part).
  const [level, setLevel] = useState<Level>(() => {
    try {
      return cleanLevel(window.localStorage.getItem(levelKey(subject)));
    } catch {
      return DEFAULT_LEVEL; // storage blocked: the default level is fine
    }
  });

  function choose(next: Level) {
    setLevel(next);
    try {
      window.localStorage.setItem(levelKey(subject), next);
    } catch {
      // not saved, still works for this page
    }
  }

  // Opening the solution moves the focus to its heading; "Je n'ai pas
  // compris" moves it to the new steps, so they are read.
  useEffect(() => {
    document.getElementById("solution-title")?.focus();
  }, []);

  const more = moreDetail(level);
  return (
    <section className={`${card} space-y-4`} aria-labelledby="solution-title">
      <h2 id="solution-title" tabIndex={-1} className="font-semibold">Solution</h2>
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-line p-1" role="group" aria-label="Explication">
        {LEVELS.map((l) => (
          <button
            key={l}
            type="button"
            aria-pressed={l === level}
            onClick={() => choose(l)}
            className={`min-h-10 rounded-lg px-2 text-sm font-medium ${l === level ? "bg-accent text-accent-ink" : "text-ink hover:bg-accent-soft"}`}
          >
            {LEVEL_LABELS[l]}
          </button>
        ))}
      </div>
      <p className="text-sm text-muted">{LEVEL_HINTS[level]}</p>
      <ol id="solution-steps" tabIndex={-1} className="list-decimal space-y-3 pl-5 leading-relaxed">
        {exercise.solution[level].map((step, i) => (
          <li key={`${level}-${i}`}><RichText text={step} /></li>
        ))}
      </ol>
      <p className="border-t border-line pt-3"><span className="text-sm text-muted">Réponse : </span><RichText text={exercise.answer} /></p>
      {more && (
        <button
          type="button"
          className={buttonSecondary}
          onClick={() => {
            choose(more);
            requestAnimationFrame(() => document.getElementById("solution-steps")?.focus());
          }}
        >
          Je n&apos;ai pas compris
        </button>
      )}
    </section>
  );
}
