"use client";
// Plan WHEN and WHERE you'll study, every week.
// Shown on the Concentration page. Each slot has a "Juste 5 minutes" link
// that starts the timer on its course.

import { useCallback, useEffect, useState } from "react";
import type { Course, StudySlot, StudyStore } from "@/lib/study";
import { slotsToIcs } from "@/lib/study/ics";
import { localDate } from "@/lib/study/sm2";
import { describeSlot, WEEKDAYS } from "@/lib/study/slots";
import { buttonPrimary, buttonSecondary, card, input, label, tapLink } from "./ui";
import { focusSoon, useAnnounce } from "./useAnnounce";
import { neighbourAfterRemoval } from "@/lib/a11y";

export function SlotPlanner({ store, courses, footer }: { store: StudyStore; courses: Course[]; footer?: React.ReactNode }) {
  const [slots, setSlots] = useState<StudySlot[] | null>(null);
  const [weekday, setWeekday] = useState(1);
  const [start, setStart] = useState("16:00");
  const [minutes, setMinutes] = useState(45);
  const [place, setPlace] = useState("");
  const [courseId, setCourseId] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  // True while a slot is being saved: a second click meanwhile added it twice.
  const [adding, setAdding] = useState(false);
  const { announce, region } = useAnnounce();

  const reload = useCallback(async () => setSlots(await store.listSlots()), [store]);
  useEffect(() => {
    let cancelled = false;
    store
      .listSlots()
      .then((list) => !cancelled && setSlots(list))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [store]);

  async function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (adding) return;
    setError(null);
    setAdding(true);
    try {
      await store.createSlot({ courseId: courseId || null, weekday, start, minutes, place });
      announce(`Plage ajoutée : ${describeSlot({ id: "", courseId: null, weekday, start, minutes, place })}.`);
      setPlace("");
      await reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setAdding(false);
    }
  }

  async function remove(id: string) {
    // Its "Retirer" button disappears: the focus goes to the next slot's
    // button, or to "+ Ajouter une plage" when the list is empty.
    const neighbour = slots ? neighbourAfterRemoval(slots.map((s) => s.id), id) : null;
    try {
      await store.deleteSlot(id);
      await reload();
      announce("Plage retirée.");
      focusSoon(neighbour ? `remove-slot-${neighbour}` : "add-slot");
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const courseName = (id: string | null) => (id ? courses.find((c) => c.id === id)?.name ?? "" : "");

  // One .ics file with every slot, repeating weekly until your last
  // exam (or 15 weeks). Made in the browser: nothing is sent anywhere.
  function download() {
    if (!slots) return;
    const today = localDate(new Date().toISOString());
    const exams = courses.flatMap((c) => c.examDates).filter((d) => d >= today).sort();
    const text = slotsToIcs(slots, (id) => courseName(id) || null, today, exams.at(-1) ?? null, Date.now());
    const url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "plages-etude.ics";
    document.body.appendChild(a); // Firefox only clicks links that are on the page
    a.click();
    a.remove();
    // Free the memory a moment later: revoking right away can cancel the
    // download in Safari before it has read the file.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section className={`${card} space-y-4`} aria-labelledby="slots-title">
      {region}
      <div>
        <h2 id="slots-title" className="font-semibold">Mes plages d&apos;étude</h2>
        <p className="text-sm text-muted">Chaque semaine.</p>
      </div>

      {slots && slots.length > 0 && (
        <ul className="divide-y divide-line">
          {slots.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="block first-letter:uppercase">{describeSlot(s)}</span>
                {s.courseId && <span className="text-sm text-muted">{courseName(s.courseId)}</span>}
              </span>
              <button id={`remove-slot-${s.id}`} type="button" className={`${tapLink} shrink-0 text-sm text-muted`} onClick={() => remove(s.id)} aria-label={`Retirer ${describeSlot(s)}`}>
                Retirer
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* The form stays closed until you need it (<details> opens and closes by itself). */}
      <details>
        <summary id="add-slot" className="cursor-pointer font-medium text-accent">+ Ajouter une plage</summary>
      <form onSubmit={add} className="mt-3 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="slot-day" className={label}>Jour</label>
            <select id="slot-day" className={input} value={weekday} onChange={(e) => setWeekday(Number(e.target.value))}>
              {WEEKDAYS.map((d, i) => (
                <option key={d} value={i + 1}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="slot-start" className={label}>Heure</label>
            <input id="slot-start" type="time" required className={input} value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div>
            <label htmlFor="slot-minutes" className={label}>Durée</label>
            <select id="slot-minutes" className={input} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
              {[15, 25, 30, 45, 60, 90, 120].map((m) => (
                <option key={m} value={m}>{m} min</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="slot-course" className={label}>Cours</label>
            <select id="slot-course" className={input} value={courseId} onChange={(e) => setCourseId(e.target.value)}>
              <option value="">Aucun</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="slot-place" className={label}>Où ? <span className="font-normal text-muted">(facultatif)</span></label>
          <input id="slot-place" maxLength={60} className={input} value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Bibliothèque, 2e étage" />
        </div>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <button type="submit" disabled={adding} className={buttonPrimary}>Ajouter la plage</button>
      </form>
      </details>
      {slots && slots.length > 0 && (
        <div className="space-y-1">
          <button type="button" className={buttonSecondary} onClick={download}>Ajouter à mon calendrier (.ics)</button>
          <p className="text-xs text-muted">Google Agenda, Apple ou Outlook, avec un rappel 10 min avant.</p>
        </div>
      )}
      {slots && slots.length > 0 && footer}
    </section>
  );
}
