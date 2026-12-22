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

// Plain number (km, years, litres). Returns 0 when empty or not a number.
function num(id) {
  const text = $(id).value.replace(/km\s*$/i, ''); // "145 000 km" is fine here
  const value = Number(cleanNumber(text));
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
    litresPer100: num('consumption'),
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
    $('verdict').textContent = 'Entre un prix pour commencer';
    $('verdict').className = 'pill';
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
  $('verdict').className = 'pill ' + r.verdict.key;
  $('market').textContent = r.medianCents
    ? 'Médiane de ' + r.comparableCount + (r.comparableCount > 1 ? ' annonces : ' : ' annonce : ') + formatMoney(r.medianCents) + '. Ce prix est ' +
      Math.abs(r.percentBelow).toFixed(0) + ' % ' + (r.percentBelow >= 0 ? 'sous' : 'au-dessus de') + ' la médiane.'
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
  const list = sortShortlist(loadList());
  $('empty').hidden = list.length > 0;
  $('list').replaceChildren(
    ...list.map((item) => {
      const row = document.createElement('li');
      row.className = 'list-item';

      const head = document.createElement('div');
      head.className = 'list-head';
      const name = document.createElement(item.link ? 'a' : 'strong');
      name.textContent = item.title;
      if (item.link) {
        name.href = item.link;
        name.target = '_blank';
        name.rel = 'noopener noreferrer';
      }
      const pill = document.createElement('span');
      pill.className = 'pill small ' + item.verdictKey;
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
    savedAt: new Date().toISOString(),
  };
  const ok = saveList([...loadList(), item]);
  $('save-msg').textContent = ok ? SAVED_MESSAGE : SAVE_ERROR;
  renderList();
});

// --- Start up ---

const savedCosts = loadCosts();
Object.keys(COST_FIELDS).forEach((id) => {
  $(id).value = savedCosts[id] !== undefined ? savedCosts[id] : COST_FIELDS[id];
});

$('form').addEventListener('input', (event) => {
  if (event.target.id in COST_FIELDS) {
    const costs = {};
    Object.keys(COST_FIELDS).forEach((id) => (costs[id] = $(id).value));
    saveCosts(costs);
  }
  $('save-msg').textContent = ''; // "Ajouté" was about the car before this change
  render();
});
$('seller').addEventListener('change', render);

render();
renderList();
