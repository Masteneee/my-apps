// Browser-only helper for the dark mode toggle. (The saved theme is read back by the
// inline script in Base.astro, which has to run before the page paints.)
// localStorage can throw (private browsing, blocked storage), so the access is wrapped:
// if it fails, the toggle still works for this visit, it just isn't remembered.
const KEY = 'theme';

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Storage blocked: nothing to do, the page still switches.
  }
}
