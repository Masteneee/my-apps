// Pure helper for the "suggest a question" form.
// The Formspree form ID comes from the PUBLIC_FORMSPREE_ID environment variable.
// If it's missing or doesn't look like an ID, we return null and the page shows a friendly
// message instead of a form that would fail when submitted.

// Formspree IDs are short strings of letters and digits, like "xyzabcde".
const FORM_ID = /^[A-Za-z0-9]+$/;

export function formspreeAction(formId: string | undefined | null): string | null {
  const id = (formId ?? '').trim();
  if (!FORM_ID.test(id)) return null;
  return `https://formspree.io/f/${id}`;
}

// A double click on "Send my question" (or Enter pressed twice) submits the form
// twice before the browser has left the page, so Formspree got the question twice
// and you got two emails. The page remembers when it last sent, and a second send
// inside this short window is ignored. Long enough for a double click, short
// enough that a page left open doesn't stay locked.
export const DOUBLE_SUBMIT_MS = 5000;

export function isDoubleSubmit(lastSentAt: number | null, nowMs: number): boolean {
  if (lastSentAt === null) return false;
  const elapsed = nowMs - lastSentAt;
  // elapsed < 0: the clock was moved back. Don't trust it, let the send through.
  return elapsed >= 0 && elapsed < DOUBLE_SUBMIT_MS;
}
