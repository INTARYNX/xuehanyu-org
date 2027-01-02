// =========================================================================
// DATA
// =========================================================================
const HSK_LEVELS = [1, 2, 3, 4, 5, 6];
const HSK_DATA = {};
const loadingState = {};

const pending = {};                // niveau -> chargement en cours : deux demandes attendent la même réponse

function loadLevel(level) {
  if (HSK_DATA[level]) return Promise.resolve(HSK_DATA[level]);
  return (pending[level] ??= fetchLevel(level).finally(() => { delete pending[level]; }));
}

async function fetchLevel(level) {
  loadingState[level] = 'loading';
  try {
    const res = await fetch(`data/hsk${level}.json`);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const raw = await res.json();
    HSK_DATA[level] = raw.map(e => ({ ...toWordItem(e), level }));
    loadingState[level] = 'loaded';
  } catch (err) {
    console.error('Erreur chargement HSK', level, err);
    loadingState[level] = 'error';
  }
  return HSK_DATA[level] || [];
}

// =========================================================================
// I18N
// =========================================================================
const I18N = {
  fr: {
    navHome:      'Accueil',
    navDict:      'Dictionnaire',
    navQuiz:      'Quiz d\'images',
    navLessons:   'Leçons',
    tagline:      'apprendre le chinois librement',
    h1:           'Dictionnaire de chinois HSK 1 à 6',
    empty:        'Choisis un mot pour voir son tracé',
    search:       'Sens, pinyin ou caractère…',
    pinyin:       'pinyin',
    meaning:      'sens',
    pos:          'grammaire',
    level:        'niveau',
    filterAll:    'tout',
    filterChar:   'caractère',
    filterPinyin: 'pinyin',
    filterMeaning:'sens',
    loading:      'Chargement…',
    error:        'Erreur de chargement',
    none:         'Aucun mot ne correspond',
    parts:        'Pas d’entrée exacte. Les mots qui la composent :',
    resultsCount: n => `${n} mots`,
    found:        n => `${n} ${n > 1 ? 'résultats' : 'résultat'} · HSK 1 à 6`,
    more:         n => `Afficher la suite (${n})`,
    quizLink:     'Quiz d\'images',
    lessonsLink:  'Leçons'
  },
  en: {
    navHome:      'Home',
    navDict:      'Dictionary',
    navQuiz:      'Image quiz',
    navLessons:   'Lessons',
    tagline:      'learn Chinese freely',
    h1:           'Chinese dictionary, HSK 1 to 6',
    empty:        'Pick a word to see its stroke order',
    search:       'Meaning, pinyin or character…',
    pinyin:       'pinyin',
    meaning:      'meaning',
    pos:          'grammar',
    level:        'level',
    filterAll:    'all',
    filterChar:   'character',
    filterPinyin: 'pinyin',
    filterMeaning:'meaning',
    loading:      'Loading…',
    error:        'Loading error',
    none:         'No words match',
    parts:        'No exact entry. The words in it:',
    resultsCount: n => `${n} words`,
    found:        n => `${n} ${n === 1 ? 'result' : 'results'} · HSK 1 to 6`,
    more:         n => `Show more (${n})`,
    quizLink:     'Image quiz',
    lessonsLink:  'Lessons'
  }
};
// Les chaînes de la fiche d'un mot vivent dans word-detail.js (partagées avec les leçons).
for (const l of ['fr', 'en']) Object.assign(I18N[l], DETAIL_I18N[l]);

let searchQuery   = '';
let searchFilter  = 'all';



// =========================================================================
// ELEMENTS
// =========================================================================
const levelsEl      = document.getElementById('levels');
const charListEl    = document.getElementById('charList');
const detailEl      = document.getElementById('detail');
const detailEmptyEl = document.getElementById('detailEmpty');
const searchInput   = document.getElementById('search');
const filtersEl     = document.getElementById('filters');
const resultsCountEl= document.getElementById('resultsCount');
const popupOverlay  = document.getElementById('popupOverlay');
const popupBody     = document.getElementById('popupBody');
const popupTitle    = document.getElementById('popupTitle');

// =========================================================================
// LEVELS
// =========================================================================
function buildLevels() {
  levelsEl.innerHTML = '';
  for (const lvl of HSK_LEVELS) {
    const btn = document.createElement('button');
    btn.className = 'level-btn' + (lvl === currentLevel ? ' active' : '');
    btn.textContent = 'HSK ' + lvl;
    btn.addEventListener('click', async () => {
      currentLevel = lvl;
      listMax = 300;
      buildLevels();
      levelsEl.querySelector('.active')?.focus({ preventScroll: true });
      await ensureLevelLoaded(lvl);
      buildCharList();
    });
    levelsEl.appendChild(btn);
  }
}

async function ensureLevelLoaded(level) {
  if (HSK_DATA[level]) return;
  charListEl.innerHTML = '';
  const loader = document.createElement('div');
  loader.className = 'empty';
  loader.textContent = I18N[currentLang].loading;
  charListEl.appendChild(loader);
  resultsCountEl.textContent = '';
  await loadLevel(level);
}

// =========================================================================
// FILTERS
// =========================================================================
function buildFilters() {
  const t = I18N[currentLang];
  const labels = { all: t.filterAll, char: t.filterChar, pinyin: t.filterPinyin, meaning: t.filterMeaning };
  filtersEl.querySelectorAll('button').forEach(btn => {
    btn.textContent = labels[btn.dataset.filter];
    btn.classList.toggle('active', btn.dataset.filter === searchFilter);
  });
}

filtersEl.querySelectorAll('button').forEach(btn => {
  btn.addEventListener('click', () => {
    searchFilter = btn.dataset.filter;
    buildFilters();
    buildCharList();
  });
});

searchInput.addEventListener('input', e => {
  searchQuery = e.target.value;
  listMax = 300;
  buildCharList();
  // sur téléphone c'est la page qui défile : on revient au premier résultat
  const panel = charListEl.closest('.sidebar');
  if (panel.getBoundingClientRect().top < 0) panel.scrollIntoView();
});

// =========================================================================
// CHAR LIST
// =========================================================================
/** Tous les niveaux déjà en mémoire. */
const allWords = () => HSK_LEVELS.flatMap(l => HSK_DATA[l] || []);
let listMax = 300;                 // lignes affichées ; « afficher la suite » en ajoute 300
let everything = null;             // chargement des autres niveaux, à la première recherche

function buildCharList() {
  const list = HSK_DATA[currentLevel] || [];
  const q = searchQuery.trim();
  const t = I18N[currentLang];
  // une recherche porte sur les six niveaux : l'apprenant ne sait pas à l'avance où est rangé son mot
  if (q && !everything) everything = Promise.all(HSK_LEVELS.map(loadLevel)).then(() => {
    if (searchQuery.trim()) buildCharList();
    if (HSK_LEVELS.some(l => !HSK_DATA[l])) everything = null;      // un niveau a manqué (réseau) : on réessaiera à la prochaine frappe
  });
  let filtered = q ? DictSearch.search(allWords(), q, searchFilter) : list;
  // 你好, « nihao » : pas une entrée, mais des mots à la suite
  const split = q && !filtered.length && HSK_LEVELS.every(l => loadingState[l] === 'loaded' || loadingState[l] === 'error') ? DictSearch.parts(allWords(), q, searchFilter) : [];
  if (split.length) filtered = split;

  resultsCountEl.textContent = split.length ? t.parts : q ? t.found(filtered.length) : t.resultsCount(list.length);
  charListEl.innerHTML = '';

  if (list.length === 0 && !filtered.length) {
    const msg = document.createElement('div');
    msg.className = 'empty';
    msg.textContent = loadingState[currentLevel] === 'error' ? t.error : t.loading;
    charListEl.appendChild(msg);
    return;
  }
  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = t.none;
    charListEl.appendChild(empty);
    return;
  }

  const MAX = listMax;
  const frag = document.createDocumentFragment();
  for (const item of filtered.slice(0, MAX)) {
    const row = document.createElement('div');
    const on = currentChar?.char === item.char;
    row.className = 'char-row' + (on ? ' active' : '');
    row.dataset.len = Math.min([...item.char].length, 5);
    row.tabIndex = 0;
    row.setAttribute('role', 'button');
    if (on) row.setAttribute('aria-current', 'true');
    row.innerHTML = `
      <div class="char-row-char" lang="zh-Hans">${esc(item.char)}</div>
      <div class="char-row-meta">
        <div class="char-row-pinyin">${esc(item.pinyin)}${q ? `<span class="char-row-level">HSK ${item.level}</span>` : ''}</div>
        <div class="char-row-meaning">${esc(item[currentLang])}</div>
      </div>`;
    row.addEventListener('click', () => selectChar(item));
    row.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectChar(item); } });
    frag.appendChild(row);
  }
  charListEl.appendChild(frag);

  if (filtered.length > MAX) {
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'btn char-more';
    more.textContent = t.more(filtered.length - MAX);
    more.addEventListener('click', () => { listMax += 300; buildCharList(); });
    charListEl.appendChild(more);
  }
}

function selectChar(item) {
  stopToneSession();                 // libère le micro si un essai était en cours
  currentChar = item;
  currentCharIndex = 0;
  const fromList = !!document.activeElement?.closest?.('.char-row');
  buildCharList();                   // redessine la liste : le clavier garde sa place
  if (fromList) charListEl.querySelector('.char-row.active')?.focus({ preventScroll: true });
  if (window.innerWidth <= 800) openPopup();
  else renderDetail(detailEl);
}

function renderDetail(container) {
  if (!currentChar) {
    container.innerHTML = '';
    container.appendChild(detailEmptyEl);
    return;
  }
  container.innerHTML = '';
  buildControls(container);
}

// =========================================================================
// POPUP
// =========================================================================
document.getElementById('popupClose').addEventListener('click', closePopup);
popupOverlay.addEventListener('click', e => { if (e.target === popupOverlay) closePopup(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closePopup(); });

function openPopup() {
  detailEl.innerHTML = '';              // téléphone tourné : la fiche de côté porte les mêmes ids et prendrait les clics
  popupTitle.textContent = currentChar.char;
  popupBody.innerHTML = '';
  popupOverlay.classList.add('open');
  document.body.style.overflow = 'hidden';
  requestAnimationFrame(() => {
    if (!popupOverlay.classList.contains('open')) return;
    buildControls(popupBody);
    document.querySelector('main').inert = true;           // Tab reste dans la fiche
    document.getElementById('popupClose').focus({ preventScroll: true });
  });
}

function closePopup() {
  const wasOpen = popupOverlay.classList.contains('open');
  popupOverlay.classList.remove('open');
  popupBody.innerHTML = '';           // arrête aussi la mini-animation
  document.body.style.overflow = '';
  currentWriter = null;
  document.querySelector('main').inert = false;
  if (wasOpen && window.innerWidth > 800) renderDetail(detailEl);     // tourné entre-temps : la fiche revient sur le côté
  if (wasOpen) charListEl.querySelector('.char-row.active')?.focus({ preventScroll: true });
  stopToneSession();                 // ne pas laisser le micro ouvert
}

// =========================================================================
// LANGUAGE SWITCH
// =========================================================================
document.querySelectorAll('.lang-switch button').forEach(btn => {
  btn.addEventListener('click', () => {
    currentLang = btn.dataset.lang;
    Lang.set(currentLang);
    applyI18n();
    buildCharList();
    if (currentChar) {
      if (window.innerWidth <= 800) {
        // Only refresh popup if it's already open
        if (popupOverlay.classList.contains('open')) {
          popupBody.innerHTML = '';
          buildControls(popupBody);
        }
      } else {
        renderDetail(detailEl);
      }
    }
  });
});

function applyI18n() {
  const t = I18N[currentLang];
  document.querySelectorAll('[data-i18n]').forEach(el => {
    if (t[el.dataset.i18n]) el.textContent = t[el.dataset.i18n];
  });
  searchInput.placeholder = t.search;
  buildFilters();
}

// =========================================================================
// INIT
// =========================================================================
// Lien direct depuis les pages statiques (SEO) : app.html?w=学&l=1 ouvre ce mot.
const deepLink = (() => {
  const p = new URLSearchParams(location.search);
  const lvl = Number(p.get('l'));
  return { word: p.get('w'), level: HSK_LEVELS.includes(lvl) ? lvl : null };
})();
if (deepLink.level) currentLevel = deepLink.level;

currentLang = Lang.get();
Lang.set(currentLang);
buildLevels();
applyI18n();
(async () => {
  await ensureLevelLoaded(currentLevel);
  buildCharList();
  const list = HSK_DATA[currentLevel] || [];
  const wanted = deepLink.word && list.find(it => it.char === deepLink.word);
  if (wanted) selectChar(wanted);
  else if (window.innerWidth > 800 && list.length) selectChar(list[0]);
})();