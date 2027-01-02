// Practice generators: every exercise is made from random numbers,
// so you never run out of practice. Solutions come in three explanation
// levels (see levels.ts).

/**
 * How detailed an explanation is. It describes the EXPLANATION, never the
 * student: needing more steps is normal, it's the same solution with more
 * of the path shown.
 */
export type Level = "rapide" | "standard" | "detaille";

/** One explanation: a list of steps, each in the card format (Markdown + $math$). */
export type Steps = string[];

export type Exercise = {
  /** The question, in the card format. */
  prompt: string;
  /** The final answer, in the card format. */
  answer: string;
  /** For answers you type: the right value and how close counts. */
  numeric?: {
    value: number;
    /** Left out when the answer is just a number (an area in math, a pH). */
    unit?: string;
    /** A fraction of the value (0.01 = within 1 %), unless `absolute` is true. */
    tolerance: number;
    /** true: the tolerance is a plain distance (0.01 = between 2,48 and 2,50 for 2,49). */
    absolute?: boolean;
    /** true: the answer needs a power of ten, so the page shows how to type one (3,2e-4). */
    powerOfTen?: boolean;
  };
  /** For multiple-choice questions (anatomy): the choices, one of them equal to `answer`. */
  choices?: string[];
  /** The same solution at the three levels. */
  solution: Record<Level, Steps>;
  /**
   * For the tests only: the function under the integral and the answer, so a
   * test can check that the answer's derivative gives back the integrand
   * (the "use a math library to verify" idea, done with numbers instead).
   * For a definite integral, from and to are its bounds.
   */
  check?: { f: (x: number) => number; F: (x: number) => number; from: number; to: number };
};

/** A generator: one kind of exercise. Add a new file + one line in index.ts. */
export type Generator = {
  id: string; // used in the address: /exercices/<id>
  subject: "Calcul 2" | "Chimie" | "Anatomie";
  title: string;
  description: string;
  /** Makes an exercise from a random number source (see random.ts). */
  make: (rand: () => number) => Exercise;
};
