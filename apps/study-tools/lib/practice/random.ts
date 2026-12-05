// A random number source you can REPLAY: the same seed always gives the same
// numbers. That's how the address /exercices/parties?graine=42 always shows
// the same exercise (share it with a friend), and how tests stay predictable.
// (Math.random() can't be replayed.)

/** mulberry32: a tiny, well-known seeded generator. Returns numbers in [0, 1). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number from min to max, both included. */
export function int(rand: () => number, min: number, max: number): number {
  return min + Math.floor(rand() * (max - min + 1));
}

/** One item of a list. */
export function pick<T>(rand: () => number, items: readonly T[]): T {
  return items[Math.floor(rand() * items.length)];
}

/** A whole number, never zero (for coefficients). */
export function nonZero(rand: () => number, min: number, max: number): number {
  const n = int(rand, min, max - 1);
  return n >= 0 ? n + 1 : n;
}

/** A new seed for "Nouvel exercice". */
export function newSeed(): number {
  return Math.floor(Math.random() * 1_000_000);
}
