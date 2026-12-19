# Threshold plans

Post a plan for tonight, tomorrow or this weekend; it only happens if enough
friends say yes, and nobody sees who's in until it does.

## Run it
Open `index.html` in a browser. No install, no server: this is a one-device
prototype, so the "You are" menu lets you play every friend, and +1 hour and
+1 day push the clock forward. There's no backend yet, so nothing is shared
between devices. The prototype is saved in this browser; Start over clears it.

## Test it
`node tests.js` checks the rules in `logic.js` (create, respond, cancel,
status, viewFor, whoToNotify, isUsablePlan). It ends with `34 passed, 0 failed`.

By hand: post a plan as Sam with 2 people needed, switch to Lina and say yes
so it turns on, then press +1 day. The ticket still says on, and the Yes/No buttons are gone
because answers closed.
