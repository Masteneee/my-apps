"use client";
// Labo : a small calculator for lab reports. Type each measurement with its
// uncertainty, pick the rule, and read the result written the usual way:
// (2,50 ± 0,08) g/mL. The maths is in lib/lab/uncertainty.ts (tested);
// this file only keeps the rows and draws them.

import Link from "next/link";
import { useState } from "react";
import { labProblem, percentText, productUncertainty, resultProblem, roundResult, sumUncertainty } from "@/lib/lab/uncertainty";
import { parseFrNumber } from "@/lib/practice/tex";
import { buttonSecondaryInline, card, input, label, link } from "./ui";

type Rule = "sum" | "product";
// What the person typed, kept as text so "2," doesn't jump around while typing.
type Row = { value: string; delta: string; how: string };

const MAX_ROWS = 6;
const LETTERS = "ABCDEF";
// The choice next to each row: a sign for sums, a power for products.
const HOW: Record<Rule, { value: string; text: string }[]> = {
  sum: [
    { value: "1", text: "+" },
    { value: "-1", text: "−" },
  ],
  product: [
    { value: "1", text: "× (puissance 1)" },
    { value: "-1", text: "÷ (puissance −1)" },
    { value: "2", text: "au carré" },
    { value: "3", text: "au cube" },
    { value: "0.5", text: "racine carrée" },
  ],
};

const emptyRow = (): Row => ({ value: "", delta: "", how: "1" });

export function LabView() {
  const [rule, setRule] = useState<Rule>("product");
  const [rows, setRows] = useState<Row[]>([emptyRow(), { ...emptyRow(), how: "-1" }]);
  const [unit, setUnit] = useState("");
  const [digits, setDigits] = useState<1 | 2>(1);

  const terms = rows.map((r) => ({ value: parseFrNumber(r.value), delta: parseFrNumber(r.delta), how: Number(r.how) }));
  const anyTyped = rows.some((r) => r.value.trim() !== "");
  // An empty box also becomes NaN (not a number), and labProblem only sees numbers,
  // so it would say "mal écrit". Check for empty boxes here first, with their own message.
  const anyEmpty = rows.some((r) => r.value.trim() === "" || r.delta.trim() === "");
  const problem = !anyTyped
    ? null
    : anyEmpty
      ? "Il manque un nombre : remplis chaque mesure et son incertitude."
      : labProblem(terms.map((t) => ({ ...t, power: t.how })), rule);
  const result =
    anyTyped && !problem
      ? rule === "sum"
        ? sumUncertainty(terms.map((t) => ({ value: t.value, delta: t.delta, sign: t.how < 0 ? -1 : 1 })))
        : productUncertainty(terms.map((t) => ({ value: t.value, delta: t.delta, power: t.how })))
      : null;
  // A result too big or too small to write (1e200 squared, ± 1e-200) gets a
  // message instead of "Infinity" or a crash (bug hunt 4).
  const tooFar = result ? resultProblem(result) : null;
  const shown = result && !tooFar ? roundResult(result.value, result.delta, digits) : null;

  function change(index: number, part: keyof Row, text: string) {
    setRows(rows.map((row, i) => (i === index ? { ...row, [part]: text } : row)));
  }

  function pickRule(next: Rule) {
    setRule(next);
    // Each rule has its own choices: start every row on the first one.
    setRows(rows.map((row) => ({ ...row, how: "1" })));
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/" className={`${link} text-sm`}>← Accueil</Link>
        <h1 className="mt-2 text-2xl font-semibold">Labo : incertitudes</h1>
        <p className="text-muted">Pour tes rapports de labo. Rien n&apos;est enregistré.</p>
      </div>

      <fieldset className={card}>
        <legend className="sr-only">Règle</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(["product", "sum"] as const).map((r) => (
            <label key={r} className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border px-3 ${rule === r ? "border-accent bg-accent-soft" : "border-line"}`}>
              <input type="radio" name="rule" checked={rule === r} onChange={() => pickRule(r)} />
              {r === "product" ? "Produit, quotient, puissance" : "Somme, différence"}
            </label>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted">
          {rule === "product"
            ? "Les incertitudes relatives s'additionnent (multipliées par la puissance)."
            : "Les incertitudes absolues s'additionnent, même pour une soustraction."}
        </p>
      </fieldset>

      <ol className="space-y-3">
        {rows.map((row, i) => (
          <li key={i} className={`${card} grid grid-cols-[auto_1fr_1fr] items-end gap-3`}>
            <span className="pb-3 font-display text-lg font-bold">{LETTERS[i]}</span>
            <label className={label}>
              Valeur
              <input className={input} inputMode="decimal" value={row.value} onChange={(e) => change(i, "value", e.target.value)} placeholder="20,0" />
            </label>
            <label className={label}>
              Incertitude (±)
              <input className={input} inputMode="decimal" value={row.delta} onChange={(e) => change(i, "delta", e.target.value)} placeholder="0,1" />
            </label>
            <label className={`${label} col-span-3`}>
              Dans le calcul
              <select className={input} value={row.how} onChange={(e) => change(i, "how", e.target.value)}>
                {HOW[rule].map((h) => (
                  <option key={h.value} value={h.value}>{h.text}</option>
                ))}
              </select>
            </label>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap gap-2">
        {rows.length < MAX_ROWS && (
          <button type="button" className={buttonSecondaryInline} onClick={() => setRows([...rows, emptyRow()])}>
            Ajouter une mesure
          </button>
        )}
        {rows.length > 1 && (
          <button type="button" className={buttonSecondaryInline} onClick={() => setRows(rows.slice(0, -1))}>
            Enlever la dernière
          </button>
        )}
      </div>

      <section className={`${card} space-y-3`} aria-live="polite">
        <h2 className="font-semibold">Résultat</h2>
        {!anyTyped && <p className="text-muted">Entre une valeur pour voir le résultat.</p>}
        {(problem ?? tooFar) && <p className="text-danger">{problem ?? tooFar}</p>}
        {result && shown && (
          <>
            <p className="font-display text-3xl font-bold tabular-nums">
              ({shown.value} ± {shown.delta}){unit.trim() && ` ${unit.trim()}`}
            </p>
            <p className="text-sm text-muted">Incertitude relative : {percentText(result.relative)}</p>
          </>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={label}>
            Unité du résultat (facultatif)
            <input className={input} value={unit} maxLength={20} onChange={(e) => setUnit(e.target.value)} placeholder="g/mL" />
          </label>
          <label className={label}>
            Chiffres significatifs pour ±
            <select className={input} value={digits} onChange={(e) => setDigits(e.target.value === "2" ? 2 : 1)}>
              <option value="1">1 (le plus courant)</option>
              <option value="2">2</option>
            </select>
          </label>
        </div>
        <p className="text-xs text-muted">
          Ton prof peut avoir sa propre règle (méthode des extrêmes, arrondi vers le haut). Si c&apos;est le cas, suis la sienne.
        </p>
      </section>
    </div>
  );
}
