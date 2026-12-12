# Threshold Plans Plan

## Why
Post an idea for tonight, tomorrow or this weekend; it only happens if enough friends say yes.
Nobody sees who's in (not even who posted it) until the threshold is met, so asking costs nothing.

## Stack
Plain HTML, CSS and JavaScript like workout-app: no frameworks, no build step, no npm packages.
`logic.js` holds the rules as pure functions, tested with `node tests.js`. Backend: not chosen yet.

## Stages
- [x] Stage 1: the rules in `logic.js` (create, respond, cancel, status, viewFor, whoToNotify) with tests in `tests.js`.
- [ ] Stage 2: a one-device prototype page (`index.html`) that fakes several friends so you can feel the flow.
- [ ] Stage 3: real sharing by link with a backend (blocked: you pick the backend and create the account).
- [ ] Stage 4: notifications when a plan turns on.
