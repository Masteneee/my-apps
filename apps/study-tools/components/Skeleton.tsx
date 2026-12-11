// Skeletons: soft shapes where the content will appear, shown while it loads.
// They have the shape of the real cards, so when the data arrives nothing
// jumps around, and waiting feels shorter than a "Loading..." line.
//
// animate-pulse makes them gently fade in and out. motion-reduce:animate-none
// stops that for people who turned on "reduce motion" on their device.
// role="status" + a hidden label tells screen readers something is loading.

const block = "rounded-lg bg-accent-soft animate-pulse motion-reduce:animate-none";

/** One soft rectangle. Give it a size with Tailwind classes. */
export function SkeletonBlock({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`${block} ${className}`} />;
}

/** A page's worth of cards: a title line, then `cards` card shapes. */
export function SkeletonPage({ cards = 3, label = "Chargement" }: { cards?: number; label?: string }) {
  return (
    <div role="status" className="space-y-5">
      <span className="sr-only">{label}</span>
      <SkeletonBlock className="h-8 w-2/3" />
      {Array.from({ length: cards }, (_, i) => (
        <div key={i} aria-hidden="true" className="rounded-2xl border border-line bg-card p-5">
          <SkeletonBlock className="h-4 w-1/3" />
          <SkeletonBlock className="mt-3 h-3 w-full" />
          <SkeletonBlock className="mt-2 h-3 w-4/5" />
        </div>
      ))}
    </div>
  );
}

/** Two short lines, for a card whose content is still loading. */
export function SkeletonLines({ label = "Chargement" }: { label?: string }) {
  return (
    <div role="status" className="mt-2 space-y-2">
      <span className="sr-only">{label}</span>
      <SkeletonBlock className="h-3 w-full" />
      <SkeletonBlock className="h-3 w-2/3" />
    </div>
  );
}
