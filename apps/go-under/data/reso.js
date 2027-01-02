// data/reso.js: downtown Montreal's indoor network (the RÉSO), as a list of
// places and the indoor links between them.
//
// Where this comes from: Wikipedia pages (English and French), Dec 11, 2026 and
// Jan 2, 2027 (the REM, Gare Lucien-L'Allier, Place de la Cité internationale,
// Promenades Cathédrale),
// NOT the city's official RÉSO map (that one is only a PDF). Every link below
// is one a page states; the page is in "source". If the signs downtown say
// otherwise, the signs win: fix the link here.
//
// Left out on purpose (a source mentions them, but they look closed or unclear):
// McGill to La Baie (the Hudson's Bay stores closed in 2025), Atwater to Dawson
// College (exit closed in 2016), Square-Victoria to 1080 Beaver Hall (closed
// since April 2026), and McGill to Tour Industrielle-Vie, 2020 Robert-Bourassa
// and Galeries 2001 University (named only in a garbled list) and
// Le 2000 Peel (in the network, but no page says what it connects to).

const WIKI_EN = 'https://en.wikipedia.org/wiki/';
const WIKI_FR_RESO = 'https://fr.wikipedia.org/wiki/Montr%C3%A9al_souterrain';
const WIKI_EN_RESO = WIKI_EN + 'Underground_City,_Montreal';

// kind is 'metro' (a métro station), 'train' (a train station) or 'building'.
const PLACES = [
  { id: 'atwater', name: 'Atwater (métro)', kind: 'metro' },
  { id: 'guy-concordia', name: 'Guy-Concordia (métro)', kind: 'metro' },
  { id: 'peel', name: 'Peel (métro)', kind: 'metro' },
  { id: 'mcgill', name: 'McGill (métro)', kind: 'metro' },
  { id: 'place-des-arts', name: 'Place-des-Arts (métro)', kind: 'metro' },
  { id: 'lucien-lallier', name: "Lucien-L'Allier (métro)", kind: 'metro' },
  { id: 'bonaventure', name: 'Bonaventure (métro)', kind: 'metro' },
  { id: 'square-victoria-oaci', name: 'Square-Victoria–OACI (métro)', kind: 'metro' },
  { id: 'place-darmes', name: "Place-d'Armes (métro)", kind: 'metro' },
  { id: 'gare-centrale', name: 'Gare Centrale', kind: 'train' },
  { id: 'gare-lucien-lallier', name: "Gare Lucien-L'Allier", kind: 'train' },
  { id: 'place-ville-marie', name: 'Place Ville Marie', kind: 'building' },
  { id: 'hotel-reine-elizabeth', name: 'Hôtel Reine Elizabeth', kind: 'building' },
  { id: 'chateau-champlain', name: 'Château Champlain', kind: 'building' },
  { id: 'place-du-canada', name: 'Place du Canada', kind: 'building' },
  { id: 'place-bonaventure', name: 'Place Bonaventure', kind: 'building' },
  { id: '1000-de-la-gauchetiere', name: '1000 De La Gauchetière (bus)', kind: 'building' },
  { id: 'gare-windsor', name: 'Gare Windsor', kind: 'building' },
  { id: 'centre-bell', name: 'Centre Bell', kind: 'building' },
  { id: 'oaci', name: 'OACI headquarters', kind: 'building' },
  { id: 'centre-cdp-capital', name: 'Centre CDP Capital', kind: 'building' },
  { id: 'tour-de-la-bourse', name: 'Tour de la Bourse', kind: 'building' },
  { id: 'centre-de-commerce-mondial', name: 'Centre de commerce mondial', kind: 'building' },
  { id: 'place-cite-internationale', name: 'Place de la Cité internationale', kind: 'building' },
  { id: 'palais-des-congres', name: 'Palais des congrès', kind: 'building' },
  { id: 'complexe-guy-favreau', name: 'Complexe Guy-Favreau', kind: 'building' },
  { id: 'complexe-desjardins', name: 'Complexe Desjardins', kind: 'building' },
  { id: 'place-des-arts-salles', name: 'Place des Arts (concert halls)', kind: 'building' },
  { id: 'uqam', name: 'UQAM', kind: 'building' },
  { id: 'centre-eaton', name: 'Centre Eaton', kind: 'building' },
  { id: 'promenades-cathedrale', name: 'Promenades Cathédrale', kind: 'building' },
  { id: 'place-montreal-trust', name: 'Place Montréal Trust', kind: 'building' },
  { id: 'complexe-les-ailes', name: 'Complexe Les Ailes', kind: 'building' },
  { id: 'les-cours-mont-royal', name: 'Les Cours Mont-Royal', kind: 'building' },
  { id: 'carrefour-industrielle-alliance', name: 'Carrefour Industrielle-Alliance', kind: 'building' },
  { id: 'place-alexis-nihon', name: 'Place Alexis Nihon', kind: 'building' },
  { id: 'westmount-square', name: 'Westmount Square', kind: 'building' },
  { id: 'concordia-ev', name: 'Concordia EV building', kind: 'building' },
  { id: 'concordia-gm', name: 'Concordia GM building', kind: 'building' },
  { id: 'concordia-mb', name: 'Concordia MB building (John Molson)', kind: 'building' },
  { id: 'concordia-h', name: 'Concordia Hall building', kind: 'building' },
  { id: 'concordia-lb', name: 'Concordia LB building (library)', kind: 'building' },
];

// Each link means "you can walk indoors directly between a and b".
// Links work both ways.
const WALK_LINKS = [
  { a: 'place-ville-marie', b: 'gare-centrale', source: WIKI_EN_RESO },
  { a: 'place-ville-marie', b: 'hotel-reine-elizabeth', source: WIKI_EN_RESO },
  { a: 'bonaventure', b: 'gare-centrale', source: WIKI_EN + 'Bonaventure_station' },
  { a: 'bonaventure', b: 'place-bonaventure', source: WIKI_EN + 'Bonaventure_station' },
  { a: 'bonaventure', b: '1000-de-la-gauchetiere', source: WIKI_EN + 'Bonaventure_station' },
  { a: 'bonaventure', b: 'chateau-champlain', source: WIKI_EN_RESO },
  { a: 'bonaventure', b: 'place-du-canada', source: WIKI_FR_RESO },
  { a: 'bonaventure', b: 'gare-windsor', source: WIKI_EN_RESO },
  { a: 'gare-windsor', b: 'centre-bell', source: WIKI_FR_RESO },
  { a: 'centre-bell', b: 'lucien-lallier', source: WIKI_EN_RESO },
  { a: 'lucien-lallier', b: 'gare-lucien-lallier', source: WIKI_EN + "Lucien-L'Allier_(Montreal_Metro)" },
  { a: 'place-bonaventure', b: 'oaci', source: WIKI_EN_RESO },
  { a: 'oaci', b: 'square-victoria-oaci', source: WIKI_EN + 'Square-Victoria%E2%80%93OACI_station' },
  { a: 'square-victoria-oaci', b: 'centre-cdp-capital', source: WIKI_EN + 'Square-Victoria%E2%80%93OACI_station' },
  { a: 'square-victoria-oaci', b: 'tour-de-la-bourse', source: WIKI_EN + 'Square-Victoria%E2%80%93OACI_station' },
  { a: 'square-victoria-oaci', b: 'centre-de-commerce-mondial', source: WIKI_EN + 'Square-Victoria%E2%80%93OACI_station' },
  { a: 'centre-cdp-capital', b: 'palais-des-congres', source: WIKI_FR_RESO },
  { a: 'square-victoria-oaci', b: 'place-cite-internationale', source: WIKI_EN_RESO },
  { a: 'place-cite-internationale', b: 'palais-des-congres', source: WIKI_EN_RESO },
  { a: 'palais-des-congres', b: 'place-darmes', source: WIKI_EN + 'Place-d%27Armes_station' },
  { a: 'complexe-guy-favreau', b: 'place-darmes', source: WIKI_EN_RESO },
  { a: 'complexe-desjardins', b: 'complexe-guy-favreau', source: WIKI_FR_RESO },
  { a: 'place-des-arts', b: 'complexe-desjardins', source: WIKI_FR_RESO },
  { a: 'place-des-arts', b: 'place-des-arts-salles', source: WIKI_EN + 'Place-des-Arts_station' },
  { a: 'place-des-arts', b: 'uqam', source: WIKI_EN + 'Place-des-Arts_station' },
  { a: 'mcgill', b: 'centre-eaton', source: WIKI_EN + 'McGill_station' },
  { a: 'mcgill', b: 'promenades-cathedrale', source: WIKI_EN + 'McGill_station' },
  { a: 'centre-eaton', b: 'place-ville-marie', source: WIKI_EN_RESO },
  { a: 'mcgill', b: 'place-montreal-trust', source: WIKI_EN_RESO },
  { a: 'mcgill', b: 'complexe-les-ailes', source: WIKI_FR_RESO },
  { a: 'peel', b: 'les-cours-mont-royal', source: WIKI_EN + 'Peel_station_(Montreal_Metro)' },
  { a: 'place-montreal-trust', b: 'carrefour-industrielle-alliance', source: WIKI_EN_RESO },
  { a: 'peel', b: 'carrefour-industrielle-alliance', source: WIKI_EN_RESO },
  { a: 'atwater', b: 'place-alexis-nihon', source: WIKI_EN + 'Atwater_station' },
  { a: 'atwater', b: 'westmount-square', source: WIKI_EN + 'Atwater_station' },
  { a: 'guy-concordia', b: 'concordia-ev', source: WIKI_EN + 'Guy%E2%80%93Concordia_station' },
  { a: 'guy-concordia', b: 'concordia-gm', source: WIKI_EN + 'Guy%E2%80%93Concordia_station' },
  { a: 'guy-concordia', b: 'concordia-mb', source: WIKI_EN + 'Guy%E2%80%93Concordia_station' },
  { a: 'guy-concordia', b: 'concordia-h', source: WIKI_EN + 'Guy%E2%80%93Concordia_station' },
  { a: 'guy-concordia', b: 'concordia-lb', source: WIKI_EN + 'Guy%E2%80%93Concordia_station' },
];

// The métro and REM stations in this list, in line order. Riding between two
// neighbours counts as one indoor step. The REM (the light-rail train) has
// stopped at McGill since November 2025, one stop from Gare Centrale; a tunnel
// joins its McGill platform to the métro, so both share one place here.
// Source: WIKI_EN + 'McGill_station' and WIKI_EN + 'Réseau_express_métropolitain'.
const METRO_LINES = [
  { name: 'green line', stations: ['atwater', 'guy-concordia', 'peel', 'mcgill', 'place-des-arts'] },
  { name: 'orange line', stations: ['lucien-lallier', 'bonaventure', 'square-victoria-oaci', 'place-darmes'] },
  { name: 'REM', stations: ['gare-centrale', 'mcgill'] },
];

// Works in the browser (plain <script>) and in Node (require, for tests.js).
if (typeof module !== 'undefined') {
  module.exports = { PLACES, WALK_LINKS, METRO_LINES };
}
