// Skeletons: grey shapes where the content will appear, shown while it loads.
// They look like the real page (avatar, counters, posters), so when the data
// arrives nothing jumps around, and the app feels faster than a "Loading..." line.
//
// animate-pulse makes them gently fade in and out. motion-reduce:animate-none
// stops that for people who turned on "reduce motion" on their device.
// role="status" + a hidden label tells screen readers something is loading.

const block = "rounded-md bg-raised animate-pulse motion-reduce:animate-none";

/** One grey rectangle. Give it a size with Tailwind classes. */
export function SkeletonBlock({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`${block} ${className}`} />;
}

/** A grid of grey posters, same layout as PosterGrid. */
export function SkeletonPosterGrid({ count = 12 }: { count?: number }) {
  return (
    <ul aria-hidden="true" className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
      {Array.from({ length: count }, (_, i) => (
        <li key={i}>
          <SkeletonBlock className="aspect-2/3 w-full" />
          <SkeletonBlock className="mt-2 h-3 w-3/4" />
        </li>
      ))}
    </ul>
  );
}

/** Wraps any skeleton so screen readers hear "Loading" once. */
export function Loading({ label = "Loading", children }: { label?: string; children: React.ReactNode }) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/** A profile page while it loads: avatar, name, counters, posters. */
export function SkeletonProfile() {
  return (
    <Loading label="Loading profile">
      <div className="flex flex-col items-center gap-5 sm:flex-row">
        <SkeletonBlock className="h-24 w-24 rounded-full" />
        <div className="flex flex-col items-center gap-2 sm:items-start">
          <SkeletonBlock className="h-8 w-48" />
          <SkeletonBlock className="h-4 w-24" />
          <SkeletonBlock className="mt-2 h-4 w-64" />
        </div>
      </div>
      <div className="mt-10 grid grid-cols-3 gap-3 sm:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => (
          <SkeletonBlock key={i} className="h-16" />
        ))}
      </div>
      <div className="mt-10">
        <SkeletonPosterGrid />
      </div>
    </Loading>
  );
}

/** A title page while it loads: big poster beside the title and facts. */
export function SkeletonItem() {
  return (
    <Loading label="Loading title">
      <div className="flex flex-col gap-6 sm:flex-row">
        <SkeletonBlock className="aspect-2/3 w-40 shrink-0 self-center sm:w-52 sm:self-start" />
        <div className="flex flex-1 flex-col gap-3">
          <SkeletonBlock className="h-9 w-2/3" />
          <SkeletonBlock className="h-4 w-1/3" />
          <SkeletonBlock className="mt-4 h-4 w-full" />
          <SkeletonBlock className="h-4 w-5/6" />
          <SkeletonBlock className="h-4 w-4/6" />
          <SkeletonBlock className="mt-4 h-11 w-40" />
        </div>
      </div>
    </Loading>
  );
}

/** A page of rows (lists, diary, feed) while it loads. */
export function SkeletonRows({ label = "Loading", rows = 5 }: { label?: string; rows?: number }) {
  return (
    <Loading label={label}>
      <SkeletonBlock className="mb-6 h-8 w-48" />
      <div className="space-y-3">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-3">
            <SkeletonBlock className="aspect-2/3 w-12 shrink-0" />
            <div className="flex flex-1 flex-col gap-2">
              <SkeletonBlock className="h-4 w-1/2" />
              <SkeletonBlock className="h-3 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    </Loading>
  );
}
