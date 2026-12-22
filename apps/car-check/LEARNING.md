# LEARNING.md: Car Check

## Stage 1: Deal check

### New concepts
- **Median vs average.** The median is the middle price once the list is sorted. One fake $1 ad or a $99,999 typo drags an average far off, but barely moves the median, which is why price sites use it. With an even count, we take the average of the two middle values.
- **Money in cents.** Computers store decimals in binary, so 0.1 + 0.2 gives 0.30000000000000004. Storing $12.50 as the integer 1250 avoids that. We only divide by 100 at the very end, to show the number.
- **Pure functions.** Everything in logic.js takes inputs and returns an answer without touching the page or storage. That's what makes `node tests.js` possible: the tests call the functions directly, no browser needed.
- **Taxes as a rule, not a number.** A private sale uses `Math.max(price, referenceValue)` as the tax base. Writing it as code forces you to read the real rule (Revenu Québec) instead of guessing "15% tax".
- **textContent vs innerHTML.** Text from an ad goes in with `textContent`, so even if someone wrote `<script>` in a title it shows as plain text and never runs. The page's Content-Security-Policy is a second lock.

- **The comma means two things.** In French "8,5" is eight and a half; in English "12,500" is twelve thousand five hundred. `cleanNumber` decides by looking at what follows the comma: 1 or 2 digits at the end means decimals, anything else means thousands. When a person types a number, always ask how they write it.

### Files
- `logic.js`: median, verdict, taxes, gas, yearly and day-one costs, warnings, formatting.
- `app.js`: reads the form on every keystroke, shows the result, manages the shortlist.
- `storage.js`: saves your usual costs and the shortlist in localStorage.
- `index.html` / `style.css`: the page (phone first, two columns on a wide screen).
- `tests.js`: 25 tests for logic.js.

### Decisions
- **Verdict cut-offs are a house rule:** 15 to 30% under the median = aubaine, 30%+ = "À vérifier (trop bas)" (often rebuilt, accident-titled or a scam) (renamed from "Vol" on Dec 22: in Quebec French "c'est du vol" means a rip-off), 5-15% = good, within ±5% = market price, 5%+ over = expensive. Under 5 comparables the verdict says "peu de comparables".
- **No scraping.** Marketplace and AutoTrader don't allow it, and it breaks often. Pasting 5 prices takes a minute and keeps the app simple.
- **Upkeep default $1,000/year is a rough guess** for an older used car, not a statistic. Change it.
- **Gas price and insurance start empty** on purpose: a wrong default would look like a real number.
- **"Km par année du char" warnings (25,000+ high, under 5,000 on a 3+ year old car odd) are rules of thumb.**

### Try it yourself
Add a "Kijiji" or "Marketplace" source field to each saved car and show it in the shortlist line. Hint: one new input in index.html, one new property in the `item` object in app.js, and one more piece in the text of `line`.

<details><summary>Quiz: why does median([4, 1, 3, 2]) return 3 and not 2.5?</summary>

The values are cents, so the function rounds to a whole cent with Math.round. In the test the "cents" are tiny (1 to 4), so 2.5 rounds to 3. With real prices like 1,000,000 cents the rounding changes less than a cent.
</details>


## Stage 2: Read an ad (+ fixes from a critique pass)

### New concepts
- **Regular expressions.** A regex is a tiny pattern language for finding text. `\$\s*(\d+)` means "a dollar sign, maybe spaces, then digits, and remember the digits". `parseAd` tries a few patterns for the price, km and year and keeps the first one that makes sense.
- **Refuse, don't guess.** "9 000,10 500" used to become one giant price. Now `toCents` only accepts shapes it is sure about (`AMOUNT_PATTERN`) and returns null otherwise, and the page says "illisible". A wrong number that looks right is worse than an empty field.
- **Sanity limits.** Prices over $1,000,000 are refused, comparables more than 3 times above or below the asking price are dropped, and $1 / $1,234 placeholder prices from Marketplace are skipped. Each limit is one line of code with a test.
- **Recompute instead of freezing.** Saved cars now keep what was typed (`item.input`) and are worked out again with today's costs, so adding your insurance later updates every car in the list.

### Files
- `logic.js`: `AMOUNT_PATTERN`, `toWholeNumber`, `keepNearPrice`, `taxFlag`, `refreshSaved`, `parseAd`; gas price over $20 is read as cents ("165,9" on a pump sign).
- `app.js`: the "Remplir" button, "illisible" messages, percent with one decimal, shortlist recomputed.
- `index.html` / `style.css`: paste box, "Valeur estimative" wording, input borders with 3:1 contrast, `connect-src 'none'` so the page truly sends nothing.
- `tests.js`: 36 tests.

### Decisions
- **"Aubaine" replaces "Vol"** for the best verdict, and the title is "est-ce une aubaine?".
- **The tax warning only shows for a private car priced 5%+ under the market**, because the valeur estimative is close to wholesale and only beats the price then.
- **"Le jour de l'achat" still leaves out the plates paid at the SAAQ transfer.** They're counted in the yearly cost; check at the SAAQ how much is due on the day.

### Try it yourself
Make `parseAd` also find the transmission: if the text has "manual", "manuelle" or "6 vitesses", put "manuelle" in the title. Hint: one more regex with the `i` flag, and a test with a French and an English ad.
