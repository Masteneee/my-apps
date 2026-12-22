// app.js: reads the form, calls logic.js, shows the result.
// Every time you type, we recompute everything. It's tiny math, so it's instant.

const $ = (id) => document.getElementById(id);
const CURRENT_YEAR = new Date().getFullYear();

// Fields that belong to "your costs" and get saved between visits,
// with the default each one starts at.
const COST_FIELDS = {
  insurance: '',
  registration: String(DEFAULT_REGISTRATION_CENTS / 100),
  kmPerYear: '15000',
  consumption: '',
  gasPrice: '',
  maintenance: '1000', // a rough guess for an older used car; change it
  inspection: '',
  maxKm: '180000',
};

// Whole numbers (km, years): "145 000 kms" is fine. 0 when unreadable.
function num(id) {
  return toWholeNumber($(id).value);
}

// Numbers with decimals (litres per 100 km: "8,5"). 0 when unreadable.
function decimal(id) {
  const value = Number(cleanNumber($(id).value));
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function readCar() {
  return {
    title: $('title').value.trim(),
    year: num('year'),
    km: num('km'),
    priceCents: toCents($('price').value),
    sellerType: $('seller').value,
    referenceValueCents: toCents($('refValue').value),
    link: $('link').value.trim(),
    comparablesText: $('comps').value,
  };
}

function readCosts() {
  return {
    insuranceCents: toCents($('insurance').value) || 0,
    registrationCents: toCents($('registration').value) || 0,
    kmPerYear: num('kmPerYear'),
    litresPer100: decimal('consumption'),
    gasPriceCents: gasPriceToCents($('gasPrice').value) || 0,
    maintenanceCents: toCents($('maintenance').value) || 0,
    inspectionCents: toCents($('inspection').value) || 0,
  };
}

// Builds a <li> with plain text. textContent (not innerHTML) means text from
// an ad can never turn into code on the page.
function li(text, className) {
  const item = document.createElement('li');
  item.textContent = text;
  if (className) item.className = className;
  return item;
}

const SAVED_MESSAGE = 'Ajouté à ta liste.';
const SAVE_ERROR = 'Le navigateur a refusé de sauvegarder.';
let lastResult = null;

function render() {
  const car = readCar();
  const costs = readCosts();
  $('ref-wrap').hidden = car.sellerType !== 'private';

  if (!car.priceCents) {
    // Typed something we couldn't read ("10k", "12.500")? Say so, don't act empty.
    const typed = $('price').value.trim() !== '';
    $('verdict').textContent = typed ? 'Prix illisible : écris-le comme 12500 ou 12 500' : 'Entre un prix pour commencer';
    // A dashed, blank sign: there is no verdict yet. "unreadable" adds a
    // warning-coloured outline so the "Prix illisible" message gets noticed.
    $('sign').className = 'sign empty' + (typed ? ' unreadable' : '');
    ['market', 'dayOne', 'monthly', 'firstYear'].forEach((id) => ($(id).textContent = id === 'market' ? '' : '—'));
    $('detail').replaceChildren();
    $('flags').replaceChildren();
    lastResult = null;
    return;
  }

  const r = analyse(car, costs, CURRENT_YEAR, num('maxKm'));
  lastResult = { car, r };

  // Only write the verdict when it changes, so a screen reader doesn't repeat it.
  const verdictText = r.verdict.label + (r.verdict.weak && r.verdict.key !== 'none' ? ' (peu de comparables)' : '');
  if ($('verdict').textContent !== verdictText) $('verdict').textContent = verdictText;
  // The class picks the look of the sign in style.css: yellow once there is
  // a verdict, and a line under the words (green, black, dashed or red).
  $('sign').className = 'sign ' + r.verdict.key;
  $('market').textContent = r.medianCents
    ? 'Médiane de ' + r.comparableCount + (r.comparableCount > 1 ? ' annonces : ' : ' annonce : ') + formatMoney(r.medianCents) + '. Ce prix est ' +
      Math.abs(r.percentBelow).toFixed(1).replace('.', ',') + ' % ' + (r.percentBelow >= 0 ? 'sous' : 'au-dessus de') + ' la médiane.'
    : '';

  $('dayOne').textContent = formatMoney(r.dayOneCents);
  $('monthly').textContent = formatMoney(r.monthlyCents);
  $('firstYear').textContent = formatMoney(r.firstYearCents);

  const gas = yearlyGasCents(costs.kmPerYear, costs.litresPer100, costs.gasPriceCents);
  const detail = [
    'Prix : ' + formatMoney(car.priceCents),
    r.tax.gst ? 'TPS 5 % : ' + formatMoney(r.tax.gst) : null,
    'TVQ 9,975 % sur ' + formatMoney(r.tax.base) + ' : ' + formatMoney(r.tax.qst),
    car.sellerType === 'private' ? 'Recherche RDPRM : ' + formatMoney(RDPRM_CENTS) : null,
    costs.inspectionCents ? 'Inspection : ' + formatMoney(costs.inspectionCents) : null,
    'Assurance / an : ' + (costs.insuranceCents ? formatMoney(costs.insuranceCents) : 'pas entrée'),
    'Immatriculation / an : ' + formatMoney(costs.registrationCents),
    'Essence / an : ' + (gas ? formatMoney(gas) : 'entre consommation et prix'),
    'Entretien / an : ' + formatMoney(costs.maintenanceCents),
  ].filter(Boolean);
  $('detail').replaceChildren(...detail.map((t) => li(t)));

  const warnings = [...r.flags];
  if (r.verdict.key === 'check') warnings.push("30 % ou plus sous le marché : cherche « reconstruit », « VGA », « tel quel », et vérifie au RDPRM avant d'y croire.");
  if ($('km').value.trim() && !car.km) warnings.push('Kilométrage illisible : écris-le comme 145000 ou 145 000.');
  if (!costs.insuranceCents) warnings.push("Assurance pas entrée : le coût mensuel est trop bas.");
  if (r.ignoredCount) warnings.push('Prix semblables illisibles, pas comptés : ' + r.ignoredCount + '.');
  if (!gas) warnings.push("Essence pas comptée : entre tes km, ta consommation et le prix du litre.");
  $('flags').replaceChildren(...warnings.map((t) => li(t, 'flag')));
}

// --- Shortlist ---

function safeLink(text) {
  // Only real web links; never "javascript:" or anything else.
  return /^https?:\/\//i.test(text) ? text : '';
}

function renderList() {
  const costs = readCosts();
  const list = sortShortlist(loadList().map((item) => refreshSaved(item, costs, CURRENT_YEAR, num('maxKm'))));
  $('empty').hidden = list.length > 0;
  $('list').replaceChildren(
    ...list.map((item) => {
      const row = document.createElement('li');
      row.className = 'list-item';

      const head = document.createElement('div');
      head.className = 'list-head';
      const link = safeLink(item.link || ''); // checked again: storage can be edited
      const name = document.createElement(link ? 'a' : 'strong');
      name.textContent = item.title;
      if (link) {
        name.href = link;
        name.target = '_blank';
        name.rel = 'noopener noreferrer';
      }
      const pill = document.createElement('span');
      pill.className = 'tag ' + item.verdictKey;
      pill.textContent = item.verdictLabel;
      head.append(name, pill);

      const line = document.createElement('p');
      line.className = 'muted';
      line.textContent =
        formatMoney(item.priceCents) + ' · ' + (item.km ? formatKm(item.km) : 'km ?') +
        ' · 1re année ' + formatMoney(item.firstYearCents) + ' · ' + formatMoney(item.monthlyCents) + '/mois';

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'link-btn';
      remove.textContent = 'Retirer';
      remove.setAttribute('aria-label', 'Retirer ' + item.title);
      remove.addEventListener('click', () => {
        // The list is redrawn, so this button disappears. Move the keyboard
        // focus to the list title, or it would jump back to the top of the page.
        const ok = saveList(loadList().filter((c) => c.id !== item.id));
        $('save-msg').textContent = ok ? '' : SAVE_ERROR;
        renderList();
        $('list-title').focus();
      });

      row.append(head, line, remove);
      return row;
    }),
  );
}

$('save').addEventListener('click', () => {
  if (!lastResult) {
    $('save-msg').textContent = 'Entre au moins un prix.';
    return;
  }
  const { car, r } = lastResult;
  // A double click would add the same car twice.
  if ($('save-msg').textContent === SAVED_MESSAGE) return;
  const item = {
    id: 'c' + Date.now(),
    title: car.title || 'Char sans nom',
    priceCents: car.priceCents,
    km: car.km,
    link: safeLink(car.link),
    verdictKey: r.verdict.key,
    verdictLabel: r.verdict.label,
    firstYearCents: r.firstYearCents,
    monthlyCents: r.monthlyCents,
    // What was typed, so the costs can be worked out again later.
    input: {
      priceCents: car.priceCents,
      sellerType: car.sellerType,
      referenceValueCents: car.referenceValueCents,
      year: car.year,
      km: car.km,
      comparablesText: car.comparablesText,
    },
    savedAt: new Date().toISOString(),
  };
  const ok = saveList([...loadList(), item]);
  $('save-msg').textContent = ok ? SAVED_MESSAGE : SAVE_ERROR;
  renderList();
});

// --- Stage 2: fill the form from a pasted ad ---

$('fillFromAd').addEventListener('click', () => {
  const found = parseAd($('adText').value, CURRENT_YEAR);
  const filled = [];
  // Only fields the ad actually had are changed; the rest stay as typed.
  if (found.title) { $('title').value = found.title; filled.push('titre'); }
  if (found.year) { $('year').value = String(found.year); filled.push('année'); }
  if (found.km) { $('km').value = String(found.km); filled.push('km'); }
  if (found.priceCents) { $('price').value = String(found.priceCents / 100); filled.push('prix'); }
  const missing = ['année', 'km', 'prix'].filter((f) => !filled.includes(f));
  $('adMsg').textContent = filled.length
    ? 'Rempli : ' + filled.join(', ') + '.' + (missing.length ? ' Pas trouvé : ' + missing.join(', ') + '.' : '') + ' Vérifie avant de te fier au verdict.'
    : "Rien trouvé dans ce texte. Entre les infos à la main.";
  $('save-msg').textContent = '';
  render();
});

// --- Start up ---

const savedCosts = loadCosts();
Object.keys(COST_FIELDS).forEach((id) => {
  $(id).value = savedCosts[id] !== undefined ? savedCosts[id] : COST_FIELDS[id];
});
// "Tes coûts" starts open until an insurance quote is saved. After that you
// rarely change these numbers, so the box starts closed and out of the way.
$('costs').open = !savedCosts.insurance;

// One listener on <main> hears typing in BOTH forms (the ad and your costs):
// an "input" event bubbles up from the field to every element around it.
document.querySelector('main').addEventListener('input', (event) => {
  if (event.target.id in COST_FIELDS) {
    const costs = {};
    Object.keys(COST_FIELDS).forEach((id) => (costs[id] = $(id).value));
    saveCosts(costs);
    renderList(); // saved cars use your costs too
  }
  $('save-msg').textContent = ''; // "Ajouté" was about the car before this change
  render();
});
$('seller').addEventListener('change', render);

render();
renderList();
