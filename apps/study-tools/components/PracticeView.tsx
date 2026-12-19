"use client";
// One practice exercise. The exercise comes from the generator and
// the seed in the address (?graine=123), so a refresh shows the same one and
// "Nouvel exercice" just picks a new seed.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { findGenerator, type Exercise, type Level } from "@/lib/practice";
import { DEFAULT_LEVEL, LEVELS, LEVEL_HINTS, LEVEL_LABELS, cleanLevel, levelKey, moreDetail } from "@/lib/practice/levels";
import { newSeed, seeded } from "@/lib/practice/random";
import { isClose, parseFrNumber } from "@/lib/practice/tex";
import { RichText } from "./RichText";
import { useMathSettled } from "./useMath";
import { buttonPrimary, buttonSecondary, buttonSecondaryInline, card, input, label, link } from "./ui";
import { SkeletonPage } from "./Skeleton";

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
      <button type="button" className={buttonPrimary} onClick={() => router.push(`/exercices/${id}?graine=${newSeed()}`)}>
        Nouvel exercice
      </button>
    </div>
  );
}

function ExerciseCard({ exercise, subject }: { exercise: Exercise; subject: string }) {
  const [typed, setTyped] = useState("");
  const [result, setResult] = useState<"right" | "wrong" | "unreadable" | null>(null);
  const [open, setOpen] = useState(false);

  function check(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!exercise.numeric) return;
    const value = parseFrNumber(typed);
    if (Number.isNaN(value)) setResult("unreadable");
    else setResult(isClose(value, exercise.numeric.value, exercise.numeric.tolerance) ? "right" : "wrong");
  }

  return (
    <>
      <section className={`${card} space-y-4`} aria-label="Énoncé">
        <p className="text-lg leading-relaxed"><RichText text={exercise.prompt} /></p>
        {exercise.numeric ? (
          <form onSubmit={check} className="space-y-2">
            <label htmlFor="answer" className={label}>Ta réponse (en {exercise.numeric.unit})</label>
            <div className="flex gap-2">
              <input id="answer" inputMode="decimal" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} className={`${input} mt-0 min-w-0 flex-1`} placeholder="ex. 12,5" />
              <button type="submit" className={`${buttonSecondaryInline} px-5`}>Vérifier</button>
            </div>
            {result && (
              <p role="status" className="text-sm">
                {result === "right" && <span className="font-semibold">Bonne réponse : {exercise.answer}.</span>}
                {result === "wrong" && "Pas tout à fait. Tu peux réessayer, ou ouvrir la solution."}
                {result === "unreadable" && "Écris seulement le nombre, par exemple 12,5."}
              </p>
            )}
          </form>
        ) : (
          <p className="text-sm text-muted">Fais-le sur papier, puis compare avec la solution.</p>
        )}
      </section>

      {open ? (
        <Explanation exercise={exercise} subject={subject} />
      ) : (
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

  const more = moreDetail(level);
  return (
    <section className={`${card} space-y-4`} aria-labelledby="solution-title">
      <h2 id="solution-title" className="font-semibold">Solution</h2>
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
      <ol className="list-decimal space-y-3 pl-5 leading-relaxed">
        {exercise.solution[level].map((step, i) => (
          <li key={`${level}-${i}`}><RichText text={step} /></li>
        ))}
      </ol>
      <p className="border-t border-line pt-3"><span className="text-sm text-muted">Réponse : </span><RichText text={exercise.answer} /></p>
      {more && (
        <button type="button" className={buttonSecondary} onClick={() => choose(more)}>
          Je n&apos;ai pas compris
        </button>
      )}
    </section>
  );
}
