// Tailwind class lists used in several places, so every button and card looks
// the same. Change the look here once instead of in every file.
// (The colour names like bg-accent come from app/globals.css.)

/** A rounded box in the card colour. */
export const card = "rounded-2xl border border-line bg-card p-5";

// min-h-12 = 48px tall: a comfortable tap target for a thumb.
// motion-safe:active:scale-[0.97]: the button sinks a little while pressed,
// so every tap feels answered (skipped if the phone asks for less motion).
// motion-safe:transition: the same for the colour fade on hover.
// text-base (16px) on inputs stops iPhones from zooming in when you tap them.
export const buttonPrimary =
  "inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-accent px-4 text-base font-medium text-accent-ink motion-safe:transition hover:opacity-90 motion-safe:active:scale-[0.97] disabled:opacity-60";

export const buttonSecondary =
  "inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-line px-4 text-base font-medium text-ink motion-safe:transition hover:bg-accent-soft motion-safe:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent";

export const input =
  "mt-1 min-h-12 w-full rounded-xl border border-line bg-page px-3 text-base text-ink outline-none placeholder:text-muted focus:border-accent";

export const label = "block text-sm font-medium text-ink";

export const link = "font-medium text-accent underline-offset-4 hover:underline";
