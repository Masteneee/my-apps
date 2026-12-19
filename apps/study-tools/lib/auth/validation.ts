// Pure checks of what people type (tested in validation.test.ts).
// Messages are in French: the app's interface is French by default.

export const PASSWORD_MIN = 6; // Supabase's default minimum

// Good enough to catch typos ("amasten@gmail" or "amasten gmail.com").
// The real check is the confirmation email Supabase sends.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Returns null when it's fine, or a sentence to show. */
export function validateCredentials(email: string, password: string): string | null {
  if (!EMAIL_PATTERN.test(email.trim())) return "Entre une adresse courriel valide.";
  if (password.length < PASSWORD_MIN) return `Le mot de passe doit avoir au moins ${PASSWORD_MIN} caractères.`;
  return null;
}

/**
 * Which field an error sentence is about, so the form can mark that field
 * invalid and put the focus in it (accessibility pass 2, Dec 2026).
 * null: the error isn't about one field (wrong password for this email,
 * no network), so it is only shown and read out.
 */
export function credentialsErrorField(message: string): "email" | "password" | null {
  if (message === "Entre une adresse courriel valide.") return "email";
  if (message.startsWith("Le mot de passe doit")) return "password";
  return null;
}
