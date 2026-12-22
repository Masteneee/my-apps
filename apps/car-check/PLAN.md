# PLAN.md: Car Check

## Goal
Stop guessing whether a used car is a real deal (an "aubaine"). Paste 5 to 10 prices of similar
ads, enter the car, and get: a verdict against the market median, the Quebec
taxes, what leaves my account on day one, the monthly cost, and the full
first-year cost. Save the good ones to a shortlist.

## The gap
Cardog and AutoTrader's Price IQ compare dealer listings to the market, and
CarGurus rates deals, but none of them scores a private Marketplace ad, adds the
Quebec rule that QST on a private sale is paid at the SAAQ on the higher of the
price and the reference value, or uses my own insurance quote and my own km.

## Stages

### Stage 1: Deal check (done Dec 22, 2026)
- Form: title, year, km, price, private or dealer, optional valeur estimative, link.
- Comparable prices pasted one per line, median, % under or over, verdict
  (30%+ under = à vérifier, 15-30% under = aubaine, 5-15% = good, ±5% = market, 5%+ over = expensive).
- Taxes: private = QST 9.975% on max(price, valeur estimative); dealer = GST 5% + QST.
- Costs saved between visits: insurance, plates (default $346.42 = 2026 Montreal-area
  fee minus the SAAQ $50 rebate running to Aug 31 2027), km per year, L/100 km,
  gas price, upkeep, inspection, my km limit (180,000).
- Warnings: over my km limit, more than 25,000 km/year, suspiciously low km,
  private car priced under the market with no valeur estimative entered.
- Pre-purchase checklist, shortlist sorted by first-year cost.

### Stage 2: Read an ad (done Dec 22, 2026)
- Paste the text of an ad and pull out year, km and price with small, tested
  regular expressions (French and English ads, "km"/"kms", "$" before or after).

### Stage 3: Side by side
- Pick 2 or 3 cars from the shortlist and compare them in columns.
- A 3-year view: first year plus two more years of running costs.
