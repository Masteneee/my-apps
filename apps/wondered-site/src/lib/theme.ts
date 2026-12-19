// Browser-only helper for the dark mode toggle. (The saved theme is read back by the
// inline script in Base.astro, which has to run before the page paints.)
// localStorage can throw (private browsing, blocked storage), so the access is wrapped:
// if it fails, the toggle still works for this visit, it just isn't remembered.
const KEY = 'theme';

export type Theme = 'light' | 'dark';

export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Storage blocked: nothing to do, the page still switches.
  }
}

// The saved choice, or null if there is none (or storage is blocked).
export function readSavedTheme(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

// Which theme a page should show. Pure, so theme.test.ts can check it.
// A saved "dark" or "light" wins; anything else (nothing saved, old junk)
// follows the computer's setting. The inline script in Base.astro uses the
// SAME rule (it can't import this file), so change both together.
export function resolveTheme(saved: string | null, prefersDark: boolean): Theme {
  if (saved === 'dark' || saved === 'light') return saved;
  return prefersDark ? 'dark' : 'light';
}
