"use client";
// The "how far are you?" input, shared by the log form and the progress
// tracker: a number box, "of 24" (or "of ?"), and for books a pages/percent
// switch. It only shows and reports text; the rules live in lib/media/progress.ts.

import { progressUnitsFor, UNIT_LABELS } from "@/lib/media/progress";
import type { MediaType, ProgressUnit } from "@/lib/media/types";

type Props = {
  id: string; // for the <label htmlFor>, so clicking the label focuses the box
  label: string;
  type: MediaType;
  totalUnits: number | null;
  /** The text in the box. A string (not a number) so the box can be empty. */
  value: string;
  unit: ProgressUnit;
  onValueChange: (value: string) => void;
  onUnitChange: (unit: ProgressUnit) => void;
  /** True when the form's error is about this box: it gets aria-invalid. */
  invalid?: boolean;
  /** The id of the form's error message, read out with the box when it's invalid. */
  errorId?: string;
};

export function ProgressField({ id, label, type, totalUnits, value, unit, onValueChange, onUnitChange, invalid, errorId }: Props) {
  const units = progressUnitsFor(type);
  // "of 24" for parts we can count; nothing for percent and hours.
  const outOf = unit === "percent" ? "%" : unit === "hour" ? "hours" : `of ${totalUnits ?? "?"} ${UNIT_LABELS[unit].many}`;
  // The box is read with "of 24 episodes" next to it (aria-describedby), so a
  // screen reader user knows the scale too. With the error's id when it's wrong.
  const describedBy = [units.length > 1 ? null : `${id}-of`, invalid && errorId ? errorId : null].filter(Boolean).join(" ");

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-ink">
        {label} <span className="text-muted">(optional)</span>
      </label>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <input
          id={id}
          // "text", not "number": Chrome in English silently drops the comma from a
          // number box, so "12,5" hours became 125. As text, parseProgressText() gets
          // what you really typed, and validateProgress() checks it (0 or more, not past the end).
          type="text"
          autoComplete="off"
          // Hours can be 12.5, so phones need the keypad with a decimal key; the rest are whole numbers.
          inputMode={unit === "hour" ? "decimal" : "numeric"}
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy || undefined}
          className="min-h-11 w-24 rounded-md border border-line-strong bg-page px-3 py-2 outline-none focus:border-accent"
        />
        {units.length > 1 ? (
          // Books: pick pages or percent. The <select> has its own (hidden) label for screen readers.
          <>
            <label htmlFor={`${id}-unit`} className="sr-only">
              Count in
            </label>
            <select
              id={`${id}-unit`}
              value={unit}
              onChange={(e) => onUnitChange(e.target.value as ProgressUnit)}
              className="min-h-11 rounded-md border border-line-strong bg-page px-2 py-2 text-sm outline-none focus:border-accent"
            >
              {units.map((option) => (
                <option key={option} value={option}>
                  {option === "percent" ? "%" : `of ${totalUnits ?? "?"} ${UNIT_LABELS[option].many}`}
                </option>
              ))}
            </select>
          </>
        ) : (
          <span id={`${id}-of`} className="text-sm text-muted">
            {outOf}
          </span>
        )}
      </div>
    </div>
  );
}
