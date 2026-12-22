// Tailwind class lists used in several places, so every button and card looks
// the same. Change the look here once instead of in every file.
// (The colour names like bg-accent come from app/globals.css.)

/** A white (or dark) rounded box. */
export const card = "rounded-2xl border border-line bg-card p-5";

// min-h-12 = 48px tall: a comfortable tap target for a thumb.
// text-base (16px) on inputs stops iPhones from zooming in when you tap them.
// motion-safe:transition: the colour fades on hover only if the phone is fine
// with motion (Settings > Accessibility > Reduce motion turns it off).
export const buttonPrimary =
  "inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-accent px-4 text-base font-medium text-accent-ink motion-safe:transition hover:opacity-90 disabled:opacity-60";

export const buttonSecondary =
  "inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-line px-4 text-base font-medium text-ink motion-safe:transition hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent";

export const input =
  "mt-1 min-h-12 w-full rounded-xl border border-line bg-page px-3 text-base text-ink outline-none placeholder:text-muted focus:border-accent";

export const label = "block text-sm font-medium text-ink";

export const link = "font-medium text-accent underline-offset-4 hover:underline";

// The same link, but 44px tall (min-h-11) so a finger can hit it. Only the
// touch area grows: the words keep their size. Use it for a small action that
// sits alone in a row ("Retirer", "Modifier", "Voir la réponse").
export const tapLink = `${link} inline-flex min-h-11 items-center`;

// The same button for a row (next to a text box): only as wide as its text.
// Adding "w-auto" after buttonSecondary doesn't work: both classes are in the
// list and Tailwind's own order decides which wins (w-full did, and the
// button pushed out of the card on phones).
export const buttonSecondaryInline = buttonSecondary.replace("w-full", "w-auto shrink-0");
