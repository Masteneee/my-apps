"use client";
// The /habits page: add a habit (checkbox, number or minutes), change its name
// or goal, archive one, or bring an archived one back. Archiving hides a habit from the check-in
// but keeps its history for the streaks and calendars.

import Link from "next/link";
import { useEffect, useState } from "react";
import { getCheckinStore, type Habit, type HabitEdit, type HabitType } from "@/lib/checkin";
import { goalFromText, HABIT_NAME_MAX, habitErrorField } from "@/lib/checkin/validation";
import { neighbourAfterRemoval } from "@/lib/a11y";
import { EditHabitForm } from "./EditHabitForm";
import { focusSoon, useAnnounce } from "./useAnnounce";
import { buttonPrimary, buttonSecondary, card, input, label, link } from "./ui";
import { useRequireAccount } from "./useRequireAccount";
import { SkeletonPage } from "@/components/Skeleton";

const TYPES: { type: HabitType; title: string; example: string }[] = [
  { type: "checkbox", title: "Yes / no", example: "Stretch, take my meds" },
  { type: "number", title: "A count", example: "Glasses of water, pages" },
  { type: "minutes", title: "Minutes", example: "Reading, meditation" },
];

/** "Yes / no", "A count · goal 8", "Minutes · goal 20 min" */
function describeHabit(habit: Habit): string {
  const title = TYPES.find((t) => t.type === habit.type)?.title ?? habit.type;
  if (habit.target === null) return title;
  return `${title} · goal ${habit.target}${habit.type === "minutes" ? " min" : ""}`;
}

export function HabitsView() {
  const { ready } = useRequireAccount();
  const [habits, setHabits] = useState<Habit[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Form fields
  const [name, setName] = useState("");
  const [type, setType] = useState<HabitType>("checkbox");
  const [target, setTarget] = useState("");
  const [icon, setIcon] = useState("");
  const [busy, setBusy] = useState(false);
  // The box of the "Add a habit" form the error is about. null: no box's fault.
  // Kept apart from `error`: restoring an archived habit can also say "You
  // already have a habit with that name", and that's not about this form.
  const [errorField, setErrorField] = useState<ReturnType<typeof habitErrorField>>(null);
  // The id of the habit whose row is the edit form right now, and of the last
  // one that was: its "Edit" button takes the focus back when the form closes.
  const [editing, setEditing] = useState<string | null>(null);
  const [lastEdited, setLastEdited] = useState<string | null>(null);
  // Says "Added Drink water", "Archived Stretch" out loud (accessibility pass 2).
  const { announce, region } = useAnnounce();

  // Load the list once the account is known. `cancelled`: if you leave the page
  // before the answer arrives, the cleanup sets it and the late answer is ignored.
  // includeArchived: this page also shows archived habits, to bring them back.
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    getCheckinStore()
      .listHabits({ includeArchived: true })
      .then((list) => !cancelled && setHabits(list))
      .catch((err) => !cancelled && setError(err instanceof Error ? err.message : "Couldn't load your habits."));
    return () => {
      cancelled = true;
    };
  }, [ready]);

  async function reload() {
    setHabits(await getCheckinStore().listHabits({ includeArchived: true }));
  }

  async function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setErrorField(null);
    setBusy(true);
    try {
      await getCheckinStore().createHabit({
        name,
        type,
        icon,
        target: type === "checkbox" ? null : goalFromText(target),
      });
      announce(`Added ${name.trim()}.`);
      setName("");
      setTarget("");
      setIcon("");
      await reload();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Couldn't add the habit.";
      setError(message);
      // The box the error is about gets the focus. Review fix: only when the
      // error IS about a box; a network error is not the Name box's fault, so
      // the focus stays put and role="alert" below reads it instead.
      const field = habitErrorField(message);
      setErrorField(field);
      if (field) focusSoon(`habit-${field}`);
    } finally {
      setBusy(false);
    }
  }

  function openEdit(habit: Habit) {
    setEditing(habit.id);
    setLastEdited(habit.id);
  }

  // Only closes THIS habit's form: if you opened another one while this one was
  // saving, that form stays open and keeps the focus.
  function closeEdit(habit: Habit) {
    setEditing((now) => (now === habit.id ? null : now));
  }

  async function saveEdit(habit: Habit, edit: HabitEdit) {
    const saved = await getCheckinStore().updateHabit(habit, edit); // an error here is shown by the form
    // Swap the new version into the list: no need to load everything again.
    setHabits((list) => (list ?? []).map((h) => (h.id === saved.id ? saved : h)));
    closeEdit(habit);
    announce(`Saved ${saved.name}.`);
  }

  async function setArchived(habit: Habit, archived: boolean) {
    setError(null);
    setErrorField(null);
    // The focus goes where the lines below say, not to this habit's "Edit" button.
    setLastEdited((now) => (now === habit.id ? null : now));
    // The habit moves to the other list and its button goes with it. The focus
    // goes to the same button on the next habit of the list it left, or, when
    // that list is now empty, to the "Name" box (archive) or "Active" (restore).
    const list = (habits ?? []).filter((h) => h.is_archived === !archived).map((h) => h.id);
    const neighbour = neighbourAfterRemoval(list, habit.id);
    try {
      await getCheckinStore().setHabitArchived(habit.id, archived);
      await reload();
      announce(archived ? `Archived ${habit.name}.` : `Restored ${habit.name}.`);
      focusSoon(neighbour ? `${archived ? "archive" : "restore"}-${neighbour}` : archived ? "habit-name" : "active-title");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't change the habit.");
    }
  }

  if (!ready || (habits === null && !error)) return <SkeletonPage />;

  // aria-invalid + aria-describedby on the box the error is about.
  const invalidIf = (field: "name" | "target" | "icon") =>
    errorField === field ? { "aria-invalid": true, "aria-describedby": "habit-error" } : {};

  const active = (habits ?? []).filter((h) => !h.is_archived);
  const archived = (habits ?? []).filter((h) => h.is_archived);

  return (
    <div className="space-y-6">
      {region}
      <header>
        <h1 className="text-2xl font-semibold">Your habits</h1>
        <p className="mt-1 text-muted">They show up at the end of each check-in. Keep the list short.</p>
      </header>

      {/* id: the form's boxes point to it (aria-describedby) when it's about them.
          role="alert" only when it's NOT about a box: then the focus moves to
          that box, which reads this sentence already (no double reading). */}
      {error && (
        <p id="habit-error" role={errorField ? undefined : "alert"} className="text-sm text-danger">
          {error}
        </p>
      )}

      <section aria-labelledby="active-title" className="space-y-3">
        <h2 id="active-title" tabIndex={-1} className="font-semibold">
          Active
        </h2>
        {active.length === 0 && <p className="text-sm text-muted">None yet. Add your first one below.</p>}
        <ul className="space-y-2">
          {active.map((habit) => editing === habit.id ? (
            <li key={habit.id}>
              <EditHabitForm habit={habit} onSave={(edit) => saveEdit(habit, edit)} onCancel={() => closeEdit(habit)} />
            </li>
          ) : (
            <li key={habit.id} className="flex items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3">
              <div className="min-w-0 flex-1">
                {/* wrap-break-word: a long name goes on two lines instead of being cut ("Take my vitamins bef..."). */}
                <p className="font-medium wrap-break-word">
                  {habit.icon && <span aria-hidden="true">{habit.icon} </span>}
                  {habit.name}
                </p>
                <p className="text-sm text-muted">{describeHabit(habit)}</p>
              </div>
              <button
                type="button"
                autoFocus={lastEdited === habit.id}
                onClick={() => openEdit(habit)}
                aria-label={`Edit ${habit.name}`}
                className="min-h-11 rounded-xl border border-line px-3 text-sm"
              >
                Edit
              </button>
              <button
                id={`archive-${habit.id}`}
                type="button"
                onClick={() => setArchived(habit, true)}
                aria-label={`Archive ${habit.name}`}
                className="min-h-11 rounded-xl border border-line px-3 text-sm"
              >
                Archive
              </button>
            </li>
          ))}
        </ul>
      </section>

      <form onSubmit={handleAdd} className={`space-y-4 ${card}`}>
        <h2 className="font-semibold">Add a habit</h2>
        <div>
          <label htmlFor="habit-name" className={label}>
            Name
          </label>
          <input
            id="habit-name"
            required
            {...invalidIf("name")}
            maxLength={HABIT_NAME_MAX}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Drink water"
            className={input}
          />
        </div>

        <fieldset>
          <legend className={label}>Type</legend>
          <div className="mt-1 grid grid-cols-3 gap-2">
            {TYPES.map((option) => (
              <button
                key={option.type}
                type="button"
                aria-pressed={type === option.type}
                onClick={() => setType(option.type)}
                className="min-h-16 rounded-xl border border-line px-2 text-sm font-medium aria-pressed:border-accent aria-pressed:bg-accent-soft"
              >
                {option.title}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted">e.g. {TYPES.find((t) => t.type === type)?.example}</p>
        </fieldset>

        {type !== "checkbox" && (
          <div>
            <label htmlFor="habit-target" className={label}>
              Daily goal <span className="font-normal text-muted">(optional{type === "minutes" ? ", in minutes" : ""})</span>
            </label>
            <input
              id="habit-target"
              // "text", not "number": see the amount box in CheckinSteps.tsx.
              type="text"
              {...invalidIf("target")}
              inputMode="numeric"
              autoComplete="off"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder={type === "minutes" ? "20" : "8"}
              className={input}
            />
          </div>
        )}

        <div>
          <label htmlFor="habit-icon" className={label}>
            Icon <span className="font-normal text-muted">(optional, one emoji)</span>
          </label>
          <input
            id="habit-icon"
            maxLength={16}
            {...invalidIf("icon")}
            value={icon}
            onChange={(e) => setIcon(e.target.value)}
            placeholder="💧"
            className={`${input} w-24`}
          />
        </div>

        <button type="submit" disabled={busy} className={buttonPrimary}>
          {busy ? "Adding..." : "Add habit"}
        </button>
      </form>

      {archived.length > 0 && (
        <details className={card}>
          {/* <details> is a built-in "click to open" box: no JavaScript needed. */}
          <summary className="min-h-11 cursor-pointer py-2 font-semibold">Archived ({archived.length})</summary>
          <ul className="mt-2 space-y-2">
            {archived.map((habit) => (
              <li key={habit.id} className="flex items-center gap-3">
                <span className="min-w-0 flex-1 truncate text-muted">{habit.name}</span>
                <button
                  id={`restore-${habit.id}`}
                  type="button"
                  onClick={() => setArchived(habit, false)}
                  aria-label={`Restore ${habit.name}`}
                  className={`${buttonSecondary} w-auto`}
                >
                  Restore
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      <Link href="/checkin" className={`inline-block min-h-11 py-3 ${link}`}>
        Back to today&apos;s check-in
      </Link>
    </div>
  );
}
