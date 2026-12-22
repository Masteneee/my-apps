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
- **Verdict cut-offs are a house rule:** 15%+ under the median = steal, 5-15% = good, within ±5% = market price, 5%+ over = expensive. Under 5 comparables the verdict says "peu de comparables".
- **No scraping.** Marketplace and AutoTrader don't allow it, and it breaks often. Pasting 5 prices takes a minute and keeps the app simple.
- **Upkeep default $1,000/year is a rough guess** for an older used car, not a statistic. Change it.
- **Gas price and insurance start empty** on purpose: a wrong default would look like a real number.
- **"Km par année du char" warnings (25,000+ high, under 5,000 on a 3+ year old car odd) are rules of thumb.**

### Try it yourself
Add a "Kijiji" or "Marketplace" source field to each saved car and show it in the shortlist line. Hint: one new input in index.html, one new property in the `item` object in app.js, and one more piece in the text of `line`.

<details><summary>Quiz: why does median([4, 1, 3, 2]) return 3 and not 2.5?</summary>

The values are cents, so the function rounds to a whole cent with Math.round. In the test the "cents" are tiny (1 to 4), so 2.5 rounds to 3. With real prices like 1,000,000 cents the rounding changes less than a cent.
</details>
