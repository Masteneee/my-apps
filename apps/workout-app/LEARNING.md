# LEARNING.md: Workout App (Rep Book)

My study notes. One section per task from PLAN.md, newest at the bottom.
Quiz answers are folded under "Answers": try first, then open them.

---

## Decisions

Choices made when a task left something open (the simplest option each time).
Anything marked **(guess)** is a cheap call I made without asking: change it freely.

- **App name: "Rep Book" (guess).** It's only in `index.html`, `logic.js` (`appName`) and this file.
- **Colours: the shared navy-ink palette** from `design/theme.css` (white + navy in light mode, black + navy in dark mode). Copied into the top of `style.css` with the same names.

---

## Task 0.1: Project skeleton (2026-12-01)

### What we built
The empty frame of the app. Opening `index.html` shows "Rep Book" and three tabs: Routines, Log and Learn. Tapping a tab shows its panel and hides the other two. Every file has one job, so later tasks know where new code goes: structure in HTML, looks in CSS, clicks in `app.js`, math in `logic.js`, saving in `storage.js`, starter routines in `data/splits.js`. `node tests.js` runs one trivial test, and GitHub runs it on every push that touches this folder (`.github/workflows/workout-app.yml`).

### New concepts
- **Separation of concerns.** Each file does one kind of work. When something breaks, you know which file to open, and when you change one part (like moving from localStorage to a database) the rest doesn't need to change.
- **CSS custom properties (variables).** `--ink: #1f2f4a;` defines a colour once, and `color: var(--ink)` uses it. The `@media (prefers-color-scheme: dark)` block gives the same names darker values, so dark mode is just one block of overrides.
- **ARIA tabs.** `role="tab"`, `aria-selected` and `aria-controls` tell screen readers "this is a tab, it's open, and it controls that panel". The `hidden` attribute removes a panel from view and from screen readers.
- **`module.exports` in a browser file.** Browsers don't know `module`, Node does. `if (typeof module !== 'undefined')` exports the functions only when Node loads the file (for tests), so the same file works in both places.

### Most important lines
```js
button.setAttribute('aria-selected', String(isThisOne));
document.getElementById(button.getAttribute('aria-controls')).hidden = !isThisOne;
```
For every tab button: it's selected only if it's the one you tapped, and its panel is hidden unless it's the one you tapped. One loop handles open and close.

```js
if (failed > 0) process.exit(1);
```
A program that ends with code 1 tells GitHub "something failed", which shows a red X on the commit.

### Try it yourself
Add a fourth tab called "Me" with an empty panel. You only need to touch `index.html`: the loop in `app.js` picks up the new button by itself. Then remove it.

### Quiz
1. Why does `logic.js` check `typeof module !== 'undefined'` before exporting?
2. If you wanted every button in the app to be a bit rounder, where would you change it?

<details><summary>Answers</summary>

1. Because the same file runs in the browser (where `module` doesn't exist and would crash) and in Node for tests (where it does).
2. In `style.css`, by changing `--radius` in `:root`. Everything that uses `var(--radius)` updates.
</details>
