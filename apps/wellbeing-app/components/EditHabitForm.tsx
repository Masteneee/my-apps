"use client";
// The small form that replaces a habit's row on /habits when you press "Edit".
// It changes the name and the daily goal. The type stays: 25 minutes of
// reading would make no sense as "25 glasses".
// Escape or "Cancel" closes it without saving.

import { useState } from "react";
import type { Habit, HabitEdit } from "@/lib/checkin";
import { goalFromText, HABIT_NAME_MAX, habitErrorField } from "@/lib/checkin/validation";
import { buttonPrimary, buttonSecondary, card, input, label } from "./ui";
import { focusSoon } from "./useAnnounce";

export function EditHabitForm(props: {
  habit: Habit;
  /** Saves the change. It throws an Error with a friendly message when that fails. */
  onSave: (edit: HabitEdit) => Promise<void>;
  onCancel: () => void;
}) {
  const { habit } = props;
  const [name, setName] = useState(habit.name);
  const [goal, setGoal] = useState(habit.target === null ? "" : String(habit.target));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const errorField = error ? habitErrorField(error) : null;
  // The habit's id is in the boxes' ids: if this save fails after you opened
  // another habit's form, the focus must not land in THAT form's box.
  const id = `edit-habit-${habit.id}`;

  // Escape and "Cancel". Not while saving: the change is already on its way,
  // so closing then would look like it was cancelled.
  function cancel() {
    if (!saving) props.onCancel();
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return; // a second press while the first one is still saving
    setError(null);
    setSaving(true);
    try {
      await props.onSave({ name, target: goalFromText(goal) }); // the page then closes this form
    } catch (err) {
      const message = err instanceof Error ? err.message : "Couldn't change the habit.";
      setError(message);
      setSaving(false);
      const field = habitErrorField(message);
      if (field) focusSoon(`${id}-${field}`);
    }
  }

  return (
    <form
      onSubmit={save}
      aria-label={`Edit ${habit.name}`}
      className={`space-y-3 ${card}`}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          cancel();
        }
      }}
    >
      <div>
        <label htmlFor={`${id}-name`} className={label}>
          Name
        </label>
        <input
          id={`${id}-name`}
          required
          autoFocus
          maxLength={HABIT_NAME_MAX}
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={errorField === "name" || undefined}
          aria-describedby={errorField === "name" ? `${id}-error` : undefined}
          className={input}
        />
      </div>
      {habit.type !== "checkbox" && (
        <div>
          <label htmlFor={`${id}-target`} className={label}>
            Daily goal{" "}
            <span className="font-normal text-muted">(optional{habit.type === "minutes" ? ", in minutes" : ""})</span>
          </label>
          <input
            id={`${id}-target`}
            // "text", not "number": see the amount box in CheckinSteps.tsx.
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            aria-invalid={errorField === "target" || undefined}
            aria-describedby={errorField === "target" ? `${id}-error ${id}-hint` : `${id}-hint`}
            className={input}
          />
          {/* Only the goal of today is saved, so streaks.ts judges every day by it. */}
          <p id={`${id}-hint`} className="mt-1 text-xs text-muted">
            Past days are counted with the new goal too, so your streak can change.
          </p>
        </div>
      )}
      {/* role="alert" only when no box is to blame: a focused box already reads this. */}
      {error && (
        <p id={`${id}-error`} role={errorField ? undefined : "alert"} className="text-sm text-danger">
          {error}
        </p>
      )}
      <button type="submit" aria-disabled={saving} className={buttonPrimary}>
        {saving ? "Saving..." : "Save"}
      </button>
      <button type="button" aria-disabled={saving} onClick={cancel} className={buttonSecondary}>
        Cancel
      </button>
    </form>
  );
}
