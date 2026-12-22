# Car Check

Is this used car really a steal, and what will it cost me the first year in Quebec?

## Use it
Open `index.html` in a browser. Nothing to install, nothing is sent anywhere.

1. Paste the ad's text in "Coller le texte de l'annonce" and press Remplir, or enter the car by hand (year, km, price, private or dealer).
2. Paste 5 to 10 asking prices of similar ads (same model, ± 1 year, similar km)
   from AutoTrader, Cardog or Marketplace, one per line. Prices more than 3 times
   above or below the asking price are ignored as typos.
3. Fill "Tes coûts" once (insurance quote, gas price...). They're remembered.
4. Read the verdict, the day-one cost, the monthly cost and the first-year total.
   Save good ones to "Ma liste".

## Test it
```
node tests.js
```

## Where the Quebec numbers come from (checked Dec 22, 2026)
- QST on a private used-car sale: 9.975%, on the higher of price and the valeur estimative (Revenu Québec: average wholesale value minus $500), paid at the SAAQ (Revenu Québec, "Achat d'un véhicule routier usagé d'un particulier").
- Montreal-area registration 2026: about $396.42 (Narcity breakdown of SAAQ fees); SAAQ $50 rebate on renewals Sept 1 2026 to Aug 31 2027.
- RDPRM: two searches (serial number + owner) about $15 together (Hardbacon).
