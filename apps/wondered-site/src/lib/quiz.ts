// The one-question quiz at the end of an answer: "did it stick?"
// Pure helpers, no browser code, so Vitest can test them (quiz.test.ts).
//
// A question file can add, in its frontmatter:
//   quiz:
//     question: "About how much less dense is ice than liquid water?"
//     choices: ["1%", "9%", "50%"]
//     answer: 1          # the position of the right choice, counting from 0
//     why: "Ice is about 0.917 g/cm³ against about 1.00 for water."
// content.config.ts checks it with quizProblem() when the site builds, so a
// typo (answer 3 with only 3 choices) stops the build with a clear message.

export type Quiz = { question: string; choices: string[]; answer: number; why: string };

const MIN_CHOICES = 2;
const MAX_CHOICES = 4;

/** What's wrong with a quiz, or null when it's fine. */
export function quizProblem(quiz: Quiz): string | null {
  if (quiz.choices.length < MIN_CHOICES || quiz.choices.length > MAX_CHOICES) {
    return `A quiz needs ${MIN_CHOICES} to ${MAX_CHOICES} choices.`;
  }
  if (!Number.isInteger(quiz.answer) || quiz.answer < 0 || quiz.answer >= quiz.choices.length) {
    return `answer must be the position of a choice, from 0 to ${quiz.choices.length - 1}.`;
  }
  // The schema's min(1) lets "   " through (spaces are characters), so check the trimmed text.
  if (quiz.choices.some((c) => c.trim() === '')) return 'A choice is empty.';
  const seen = new Set(quiz.choices.map((c) => c.trim().toLowerCase()));
  if (seen.size !== quiz.choices.length) return 'Two choices are the same.';
  return null;
}

/** The line shown after a click. */
export function quizFeedback(quiz: Quiz, picked: number): { right: boolean; text: string } {
  const right = picked === quiz.answer;
  return {
    right,
    text: right ? `Right. ${quiz.why}` : `Not quite: it's "${quiz.choices[quiz.answer]}". ${quiz.why}`,
  };
}

/**
 * The small word added to each choice once you've answered (accessibility
 * pass 2, Dec 2026). The green and red borders said "right" and "your wrong
 * pick" by colour alone, which colour-blind visitors and screen readers miss.
 * Returns one mark per choice: '' for the ones that need nothing.
 */
export function quizMarks(quiz: Quiz, picked: number): string[] {
  return quiz.choices.map((_, i) => {
    if (i === quiz.answer) return i === picked ? '✓ your answer, right' : '✓ right answer';
    return i === picked ? '✗ your answer' : '';
  });
}
