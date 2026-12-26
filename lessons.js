// =========================================================================
// LEÇONS DE CONVERSATION — HSK 1 et HSK 2
// Leçons HSK 1 : uniquement des mots HSK 1 (294). Leçons HSK 2 : uniquement des mots HSK 1 et HSK 2 (491).
// Aucune dépendance, aucun build step. Données : lessons/hsk<n>.json, -vocab.json, -grammar.json
// =========================================================================

// -------------------------------------------------------------------------
// I18N
// -------------------------------------------------------------------------
const I18N = {
  fr: {
    navHome:      'Accueil',
    navDict:      'Dictionnaire',
    navQuiz:      'Quiz d\'images',
    navLessons:   'Leçons',
    tagline: 'apprendre le chinois librement',
    back: "← Retour à l'app",
    navTitle: 'Leçons de conversation',
    pinyin: 'Pinyin',
    trans: 'Traduction',
    slow: 'Lent',
    practise: 'S’exercer',
    playAll: 'Écouter',
    stop: 'Arrêter',
    markReviewed: 'Marquer comme revu',
    markUnreviewed: 'À revoir',
    vocab: 'Vocabulaire de la leçon',
    grammar: 'Grammaire de la leçon',
    tagNew: 'Nouveau',
    tagReuse: 'Nouvel emploi',
    tagReuseHint: 'Ce mot est déjà apparu dans une leçon précédente, avec un autre emploi.',
    listenLine: 'Écouter la réplique',
    listenExample: 'Écouter l’exemple',
    close: 'Fermer',
    openWordHint: 'Voir le tracé',
    home: 'Accueil',
    footerNote: level => `Dialogues restreints au vocabulaire ${level === 1 ? 'HSK 1' : 'HSK 1 et 2'}`,
    ofLevel: (n, level) => `dont ${n} du HSK\u00a0${level}`,
    lines: 'répliques',
    lessons: 'leçons',
    words: 'mots',
    reviewed: 'Revue',
    nextLesson: 'Suivante',
    upNext: 'À suivre',
    pathCount: (n, total) => `${n} / ${total} revues`,
    firstName: 'prénom',
    learnWords: 'Apprendre ces mots',
    loading: 'Chargement…',
    loadError: 'Chargement impossible pour l’instant. Nouvel essai dans quelques secondes…',
  },
  en: {
    navHome:      'Home',
    navDict:      'Dictionary',
    navQuiz:      'Image quiz',
    navLessons:   'Lessons',
    tagline: 'learn Chinese freely',
    back: '← Back to the app',
    navTitle: 'Conversation lessons',
    pinyin: 'Pinyin',
    trans: 'Translation',
    slow: 'Slow',
    practise: 'Practise',
    playAll: 'Listen',
    stop: 'Stop',
    markReviewed: 'Mark as reviewed',
    markUnreviewed: 'Needs review',
    vocab: 'Lesson vocabulary',
    grammar: 'Grammar of the lesson',
    tagNew: 'New',
    tagReuse: 'New use',
    tagReuseHint: 'This word appeared in an earlier lesson, with a different use.',
    listenLine: 'Listen to this line',
    listenExample: 'Listen to the example',
    close: 'Close',
    openWordHint: 'See the strokes',
    home: 'Home',
    footerNote: level => `Dialogues restricted to ${level === 1 ? 'HSK 1' : 'HSK 1 and 2'} vocabulary`,
    ofLevel: (n, level) => `${n} from HSK\u00a0${level}`,
    lines: 'lines',
    lessons: 'lessons',
    words: 'words',
    reviewed: 'Reviewed',
    nextLesson: 'Next',
    upNext: 'Up next',
    pathCount: (n, total) => `${n} / ${total} reviewed`,
    firstName: 'first name',
    learnWords: 'Learn these words',
    loading: 'Loading…',
    loadError: 'Could not load yet. Trying again in a few seconds…',
  },
};

let lang = 'fr';
const t = (k) => (I18N[lang] && I18N[lang][k]) || k;



// -------------------------------------------------------------------------
// TON — sandhi : la logique vit dans lessons-pinyin.js (partagé avec les tests)
// -------------------------------------------------------------------------
const { phrasePinyin } = window.LessonsPinyin;

// -------------------------------------------------------------------------
// SPEECH — voir speech.js (voix chinoise du système, message clair si elle manque)
// -------------------------------------------------------------------------
let slow = false;              // lecture ralentie (bouton « Lent »)
const speak = (text, opts) => Speech.speak(text, { ...opts, slow });
/** Fichier audio d'une réplique (voir scripts/build_audio.py). */
const lineSrc = (lesson, i) => `audio/l/${lesson.id}-${i}.mp3`;
const stopSpeech = () => Speech.stop();

// -------------------------------------------------------------------------
// DATA
// -------------------------------------------------------------------------
const LEVELS      = [1, 2];
const STORE_KEY   = 'xuehanyu.lessons.v1';
const LEVEL_KEY   = 'xuehanyu.lessons.level';
const COUNTED_KEY = 'xuehanyu.lessons.counted';

let SETS = {};                 // niveau -> { lessons, words }
let lessonLevel = 1;           // niveau des leçons affichées (currentLevel est celui de la fiche, word-detail.js)
let LESSONS = [];              // les leçons du niveau affiché
let VOCAB = {};                // mots des deux niveaux
let GRAMMAR = [];
let currentLesson = 0;
let showPinyin = true;
let showTrans = true;
let reviewed = new Set();
let playing = false;
let playToken = 0;

// -------------------------------------------------------------------------
// PERSISTANCE — leçons revues
// -------------------------------------------------------------------------
function loadReviewed() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    reviewed = new Set((raw && JSON.parse(raw).reviewed) || []);
  } catch {}
}
function saveReviewed() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify({ reviewed: [...reviewed] }));
  } catch {}
}

// -------------------------------------------------------------------------
// RENDU
// -------------------------------------------------------------------------
const lessonList = document.getElementById('lessonList');
const dialogue   = document.getElementById('dialogue');
const vocabBox   = document.getElementById('vocab');
const grammarBox = document.getElementById('grammar');
const lessonSelect = document.getElementById('lessonSelect');
lessonSelect.addEventListener('change', () => selectLesson(Number(lessonSelect.value)));

/** First lesson not yet reviewed — the one to do next (-1 when all are done). */
function nextLessonIndex() {
  return LESSONS.findIndex(l => !reviewed.has(l.id));
}

function renderList() {
  const next = nextLessonIndex();
  const doneCount = LESSONS.filter(l => reviewed.has(l.id)).length;
  document.getElementById('pathCount').textContent = t('pathCount')(doneCount, LESSONS.length);
  document.getElementById('pathFill').style.width = (LESSONS.length ? (doneCount / LESSONS.length) * 100 : 0) + '%';

  lessonList.innerHTML = LESSONS.map((l, i) => {
    const done = reviewed.has(l.id);
    const cls = [i === currentLesson ? 'active' : '', done ? 'done' : '', i === next ? 'next' : ''].filter(Boolean).join(' ');
    return `<button type="button" class="lesson-item ${cls}" data-i="${i}"${i === currentLesson ? ' aria-current="true"' : ''}>
      <span class="lesson-node">${done ? '<i class="fa-solid fa-check"></i>' : i + 1}</span>
      <span class="lesson-item-title">${esc(l.title[lang])}</span>
      <span class="lesson-item-meta">${l.exchanges.length} ${t('lines')}${i === next ? `<span class="lesson-item-tag">${t('upNext')}</span>` : ''}</span>
    </button>`;
  }).join('');
  lessonSelect.innerHTML = LESSONS.map((l, i) =>
    `<option value="${i}"${i === currentLesson ? ' selected' : ''}>${String(i + 1).padStart(2, '0')} · ${esc(l.title[lang])}${reviewed.has(l.id) ? ' ✓' : ''}</option>`).join('');
  lessonList.querySelectorAll('.lesson-item').forEach(b =>
    b.addEventListener('click', () => selectLesson(Number(b.dataset.i))));
}

/** Les prénoms des dialogues : un seul mot à l'affichage, pas « petit » + « neige ». */
const NAMES = { 小雪: 'Xiǎo Xuě', 小雨: 'Xiǎo Yǔ' };

/** Les mots d'une réplique, prénoms recollés. */
function shownWords(e) {
  const out = [];
  for (let i = 0; i < e.words.length; i++) {
    const name = e.words[i] + (e.words[i + 1] || '');
    if (Object.hasOwn(NAMES, name) && e.hanzi.includes(name)) { out.push(name); i++; } else out.push(e.words[i]);
  }
  return out;
}

/** L'image d'une leçon : celle d'un mot qui la résume. */
const COVERS = {
  presentation: '叫', restaurant: '吃', shopping: '买', street: '走', work: '工作', family: '家', weather: '天气', health: '医院', leisure: '电影',
  meeting: '认识', 'day-rhythm': '起床', 'family-numbers': '孩子', 'at-home': '房间', phone: '打电话', 'weather-talk': '下雨', writing: '写', dates: '月',
  travel: '飞机', school: '学校', 'home-shop': '商店', 'numbers-money': '钱', people: '人', week: '星期', politeness: '谢谢', misc: '问',
  'h2-birthday': '生日', 'h2-cafe': '咖啡', 'h2-directions': '左边', 'h2-doctor': '药', 'h2-sport': '运动', 'h2-exam': '考试', 'h2-clothes': '穿',
  'h2-travel': '旅游', 'h2-visit': '进', 'h2-outside': '晴', 'h2-eating': '饭馆', 'h2-family': '奶奶', 'h2-memories': '教室', 'h2-lost': '找',
  'h2-newyear': '火车', 'h2-late': '票', 'h2-museum': '画', 'h2-job': '医生', 'h2-sunday': '睡觉', 'h2-park': '玩',
};

/** Les deux interlocuteurs, dessinés comme les animations. A parle avec une voix de femme, B avec une voix d'homme (build_audio.py). */
const FACES = {
  B: '<path d="M6 48c1-10 9-13 18-13s17 3 18 13z" fill="#e23b32"/><circle cx="24" cy="22" r="12.5" fill="#ffd0a8"/><path d="M11.5 22c-1-9 5-14 12.5-14s13.5 5 12.5 14c-2-1-3-4-4-6-5 2-12 2-17 0-1 2-2 5-4 6z" fill="#26306b"/>',
  A: '<path d="M10 34c-3-18 2-28 14-28s17 10 14 28z" fill="#8a4b2a"/><path d="M6 48c1-10 9-13 18-13s17 3 18 13z" fill="#2e86de"/><circle cx="24" cy="23" r="11.5" fill="#ffd0a8"/><path d="M12.5 22c0-8 5-11 11.5-11s11.5 3 11.5 11c-6-1-10-3-13-6-2 3-6 5-10 6z" fill="#8a4b2a"/>',
};
const face = who => `<svg viewBox="0 0 48 48"><g stroke="#1b2559" stroke-width="2.2" stroke-linejoin="round">${FACES[who] || FACES.A}</g><g fill="#1b2559"><circle cx="19.5" cy="24" r="1.7"/><circle cx="28.5" cy="24" r="1.7"/></g><path d="M20.5 28.5q3.5 3 7 0" fill="none" stroke="#1b2559" stroke-width="2" stroke-linecap="round"/></svg>`;

function renderDialogue() {
  const l = LESSONS[currentLesson];
  document.getElementById('lessonTitle').textContent = l.title[lang];
  document.getElementById('lessonScene').textContent = l.scene[lang];
  const cover = document.getElementById('lessonCover');
  if (cover.dataset.id !== l.id) {                   // pas à chaque bascule du pinyin : l'animation repartirait de zéro
    cover.dataset.id = l.id;
    cover.innerHTML = wordPicture(COVERS[l.id] || '');
    cover.hidden = !cover.innerHTML;
    if (typeof Scenes !== 'undefined') Scenes.mount(cover);
  }
  const used = [...new Set(l.exchanges.flatMap(shownWords))].filter(w => !NAMES[w]);
  const own = used.filter(w => wordLevel(w) === lessonLevel).length;
  document.getElementById('lessonSub').textContent = `${l.exchanges.length} ${t('lines')} · ${used.length} ${t('words')}`
    + (lessonLevel === 1 ? ' HSK\u00a01' : `, ${t('ofLevel')(own, lessonLevel)}`);

  dialogue.innerHTML = l.exchanges.map((e, i) => `
    <div class="exchange ${e.who === 'B' ? 'b' : 'a'}" data-i="${i}">
      <div class="exchange-who" aria-hidden="true">${face(e.who)}</div>
      <div class="exchange-bubble">
        <div class="exchange-body">
          <div class="exchange-hanzi" lang="zh-Hans">${esc(e.hanzi)}</div>
          <div class="exchange-pinyin${showPinyin ? '' : ' hidden'}">${esc(phrasePinyin(e.pinyin, e.hanzi))}</div>
          <div class="exchange-tr${showTrans ? '' : ' hidden'}">${esc(e[lang])}</div>
          <div class="exchange-chips">${shownWords(e).map(w =>
            `<button type="button" class="chip" data-w="${esc(w)}" lang="zh-Hans">${esc(w)}</button>`).join('')}</div>
        </div>
        <button type="button" class="speak-btn" data-speak="${i}" title="${t('listenLine')}" aria-label="${t('listenLine')}">
          <i class="fa-solid fa-volume-high"></i>
        </button>
      </div>
    </div>`).join('');

  dialogue.querySelectorAll('[data-speak]').forEach(b =>
    b.addEventListener('click', () => {
      const lesson = LESSONS[currentLesson], i = Number(b.dataset.speak);
      stopPlayback();                                  // sinon le dialogue reprenait et coupait la réplique choisie
      speak(lesson.exchanges[i].hanzi, { src: lineSrc(lesson, i) });
    }));
  dialogue.querySelectorAll('.chip').forEach(c =>
    c.addEventListener('mouseenter', ev => showWordPop(ev, c.dataset.w)));
  dialogue.querySelectorAll('.chip').forEach(c =>
    c.addEventListener('mouseleave', hideWordPop));
  dialogue.querySelectorAll('.chip').forEach(c =>
    c.addEventListener('click', ev => { ev.stopPropagation(); showWordPop(ev, c.dataset.w, true); }));
}

function renderVocab() {
  const l = LESSONS[currentLesson];
  const items = [];
  // les mots du niveau d'abord : ce sont eux que la leçon apporte
  const words = [...new Set(l.exchanges.flatMap(shownWords))].filter(w => !NAMES[w]);
  const own = w => wordLevel(w) === lessonLevel;
  for (const w of [...words.filter(own), ...words.filter(w => !own(w))]) {
      const v = VOCAB[w] || {};
      items.push(`<button type="button" class="vocab-item${lessonLevel > 1 && own(w) ? ' own' : ''}" data-word="${esc(w)}" title="${esc(t('openWordHint'))}">
        <span class="vocab-char" lang="zh-Hans">${esc(w)}</span>
        <span class="vocab-pinyin">${esc(v.p)}</span>
        <span class="vocab-fr">${esc(((lang === 'fr' ? v.fr : v.en) || v.fr || v.en || '').split(';')[0])}</span>
      </button>`);
  }
  for (const name of Object.keys(NAMES).filter(n => l.exchanges.some(e => shownWords(e).includes(n)))) {
    items.push(`<span class="vocab-item name">
        <span class="vocab-char" lang="zh-Hans">${name}</span><span class="vocab-pinyin">${NAMES[name]}</span><span class="vocab-fr">${t('firstName')}</span>
      </span>`);
  }
  vocabBox.innerHTML = `<div class="lesson-vocab-head"><h2 class="lesson-vocab-title">${t('vocab')}</h2>
      <a class="btn" href="${Lang.url(`quiz.html?lesson=${encodeURIComponent(l.id)}`)}"><i class="fa-solid fa-images" aria-hidden="true"></i> ${t('learnWords')}</a></div>
    <div class="vocab-grid">${items.join('')}</div>`;
}

// -------------------------------------------------------------------------
// GRAMMAIRE — les points de la leçon, avec une phrase du dialogue pour exemple
// Données : lessons/hsk<n>-grammar.json (chaque exemple est vérifié par les tests : la phrase existe bien dans la leçon).
// « Nouveau » = aucune leçon précédente ne contient la construction ; sinon « Nouvel emploi ».
// -------------------------------------------------------------------------
/** Le mot-clé du point (regex `rx`) apparaît-il dans une leçon précédente ? null si le point n'a pas de repère. */
function grammarSeenBefore(point, lessonIndex) {
  if (!point.rx) return null;
  const rx = new RegExp(point.rx);
  const earlier = LEVELS.filter(n => n < lessonLevel).flatMap(n => SETS[n].lessons).concat(LESSONS.slice(0, lessonIndex));
  return earlier.some(l => l.exchanges.some(e => rx.test(e.hanzi)));
}

/** La phrase avec la partie étudiée en évidence (échappée : le balisage est le nôtre). */
function highlightMark(hanzi, mark) {
  const i = hanzi.indexOf(mark);
  if (!mark || i < 0) return esc(hanzi);
  return esc(hanzi.slice(0, i)) + '<mark>' + esc(mark) + '</mark>' + esc(hanzi.slice(i + mark.length));
}

/** Texte échappé où chaque passage chinois porte sa langue : sinon le navigateur mélange glyphes japonais et chinois. */
const zh = text => esc(text).replace(/[\u4e00-\u9fff]+/g, m => `<span lang="zh-Hans">${m}</span>`);

function renderGrammar() {
  const lesson = LESSONS[currentLesson];
  const points = lesson ? GRAMMAR.filter(p => p.lesson === lesson.id) : [];
  grammarBox.hidden = points.length === 0;
  if (!points.length) { grammarBox.innerHTML = ''; return; }
  grammarBox.innerHTML = `<h2 class="lesson-grammar-title" id="grammarTitle">${t('grammar')} <span class="count">${points.length}</span></h2>
    <div class="grammar-list">${points.map(p => {
      const e = lesson.exchanges[p.line];
      const seen = grammarSeenBefore(p, currentLesson);
      const tag = seen === null ? '' : seen
        ? `<span class="gp-tag reuse" title="${esc(t('tagReuseHint'))}">${t('tagReuse')}</span>`
        : `<span class="gp-tag new">${t('tagNew')}</span>`;
      return `<article class="gp" data-gp="${esc(p.id)}">
        <div class="gp-head"><span class="gp-pattern" lang="zh-Hans">${esc(lang === 'en' ? LessonsPinyin.patternEn(p.pattern) : p.pattern)}</span>${tag}</div>
        <h3 class="gp-title">${zh(p.title[lang])}</h3>
        <p class="gp-text">${zh(p.text[lang])}</p>
        <button type="button" class="gp-example" data-line="${p.line}" title="${esc(t('listenExample'))}">
          <i class="fa-solid fa-volume-high" aria-hidden="true"></i>
          <span class="gp-ex-body">
            <span class="gp-hanzi" lang="zh-Hans">${highlightMark(e.hanzi, p.mark)}</span>
            <span class="gp-pinyin${showPinyin ? '' : ' hidden'}">${esc(phrasePinyin(e.pinyin, e.hanzi))}</span>
            <span class="gp-tr${showTrans ? '' : ' hidden'}">${esc(e[lang])}</span>
          </span>
        </button>
      </article>`;
    }).join('')}</div>`;

  grammarBox.querySelectorAll('.gp-example').forEach(b => b.addEventListener('click', () => {
    const i = Number(b.dataset.line);
    stopPlayback();
    speak(lesson.exchanges[i].hanzi, { src: lineSrc(lesson, i) });
    // la même réplique dans le dialogue, brièvement en évidence
    dialogue.querySelectorAll('.exchange.speaking').forEach(el => el.classList.remove('speaking'));
    const row = dialogue.querySelector(`.exchange[data-i="${i}"]`);
    if (row) {
      row.classList.add('speaking');
      setTimeout(() => row.classList.remove('speaking'), 2200);
    }
  }));
}

// -------------------------------------------------------------------------
// POPUP MOT (signification d'un mot du vocabulaire)
// -------------------------------------------------------------------------
let pop = null, popTimer = 0;
function showWordPop(ev, w, sticky = false) {
  const v = NAMES[w] ? { p: NAMES[w], fr: t('firstName'), en: t('firstName') } : VOCAB[w] || {};
  hideWordPop();
  pop = document.createElement('div');
  pop.className = 'word-pop';
  const meaning = (lang === 'fr' ? v.fr : v.en) || '';
  pop.innerHTML = `<b lang="zh-Hans">${esc(w)}</b> ${v.p ? '· ' + esc(v.p) : ''}${meaning ? '<br>' + esc(meaning) : ''}`;
  document.body.appendChild(pop);
  const r = pop.getBoundingClientRect();
  const chip = ev.currentTarget.getBoundingClientRect();        // au-dessus du mot, à la souris comme au clavier
  const x = Math.min(Math.max(8, chip.left + chip.width / 2 - r.width / 2), window.innerWidth - r.width - 8);
  const y = chip.top - r.height - 8 < 8 ? chip.bottom + 8 : chip.top - r.height - 8;
  pop.style.left = x + 'px';
  pop.style.top = y + 'px';
  if (sticky) {
    popTimer = setTimeout(hideWordPop, 2600);
  }
}
function hideWordPop() {
  clearTimeout(popTimer);                            // sinon la bulle suivante se fermait trop tôt
  if (pop) { pop.remove(); pop = null; }
}

// -------------------------------------------------------------------------
// FICHE D'UN MOT — clic sur un mot du vocabulaire : LA MÊME fiche que dans le dictionnaire
// (word-detail.js : tracé animé, tracé à refaire, écoute, entraînement aux tons, infos du mot)
// -------------------------------------------------------------------------
const wordOverlay = document.getElementById('wordOverlay');
const wordBody    = document.getElementById('wordBody');
let wordOpen = null;           // le mot dont la fiche est ouverte
let wordReturnFocus = null;
const DICT = {};               // niveau -> data/hsk<n>.json indexé par mot, chargé au premier clic

/** Niveau HSK d'un mot des leçons. */
const wordLevel = w => LEVELS.find(n => SETS[n] && Object.hasOwn(SETS[n].words, w)) || 1;

async function dictionaryEntry(w) {
  const level = wordLevel(w);
  if (!DICT[level]) {
    try {
      const raw = await fetch(`data/hsk${level}.json`).then(r => r.json());
      DICT[level] = new Map(raw.map(e => [e.simplified, toWordItem(e)]));
    } catch { DICT[level] = new Map(); }
  }
  if (DICT[level].has(w)) return DICT[level].get(w);
  const v = VOCAB[w] || {};    // repli (dictionnaire injoignable) : ce que la leçon sait du mot
  return { char: w, pinyin: v.p || '', fr: v.fr || '', en: v.en || '', pos: [], classifiers: [] };
}

async function openWord(w) {
  stopPlayback();
  wordReturnFocus = document.activeElement;
  wordOpen = w;
  document.getElementById('wordTitle').textContent = w;
  wordOverlay.classList.add('open');
  document.body.style.overflow = 'hidden';
  const item = await dictionaryEntry(w);
  if (wordOpen !== w) return;                       // refermée pendant le chargement
  // après l'affichage : le tracé se dimensionne sur la largeur réelle du cadre
  requestAnimationFrame(() => {
    if (wordOpen !== w) return;
    showWordDetail(wordBody, item, { lang, level: wordLevel(w) });
    document.getElementById('wordClose').focus();
  });
}

function closeWord() {
  if (!wordOpen) return;
  wordOpen = null;
  wordOverlay.classList.remove('open');
  document.body.style.overflow = '';
  hideWordDetail();
  stopSpeech();
  if (wordReturnFocus && wordReturnFocus.focus) wordReturnFocus.focus();
}

document.getElementById('wordClose').addEventListener('click', closeWord);
wordOverlay.addEventListener('click', e => { if (e.target === wordOverlay) closeWord(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeWord(); });
vocabBox.addEventListener('click', e => {
  const item = e.target.closest('.vocab-item');
  if (item?.dataset.word) openWord(item.dataset.word);
});

// -------------------------------------------------------------------------
// NAVIGATION / ACTIONS
// -------------------------------------------------------------------------
function selectLesson(i) {
  currentLesson = i;
  stopSpeech();
  playing = false;
  playToken++;
  updatePlayButton();
  renderList();
  renderDialogue();
  renderGrammar();
  renderVocab();
  updateReviewButton();
  Speech.preload(LESSONS[i].exchanges.map((_, k) => ({ src: lineSrc(LESSONS[i], k) })));
}

/** Le niveau qui suit celui des leçons affichées (undefined au dernier). */
const nextLevel = () => LEVELS.find(n => n > lessonLevel && SETS[n] && SETS[n].lessons.length);

/** Affiche les leçons d'un niveau, à la première leçon pas encore revue. */
function selectLevel(level) {
  lessonLevel = level;
  LESSONS = SETS[level].lessons;
  try { localStorage.setItem(LEVEL_KEY, String(level)); } catch {}
  renderLevel();
  selectLesson(Math.max(0, nextLessonIndex()));
}

function renderLevel() {
  document.querySelectorAll('#levelTabs button').forEach(b => {
    const on = Number(b.dataset.level) === lessonLevel;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
  document.getElementById('footerNote').textContent = t('footerNote')(lessonLevel);
  const n = LEVELS.reduce((sum, lv) => sum + SETS[lv].lessons.length, 0);
  document.getElementById('lessonVersion').textContent = `${n} ${t('lessons')} · ${Object.keys(VOCAB).length} ${t('words')} HSK 1-2`;
}

function updatePlayButton() {
  const btn = document.getElementById('btnPlay');
  btn.querySelector('span').textContent = playing ? t('stop') : t('playAll');
  btn.querySelector('i').className = playing ? 'fa-solid fa-stop' : 'fa-solid fa-play';
}

async function playConversation() {
  if (playing) { stopPlayback(); return; }
  playing = true;
  const token = ++playToken;
  updatePlayButton();
  const lines = LESSONS[currentLesson].exchanges;
  for (let i = 0; i < lines.length; i++) {
    if (token !== playToken) return;
    dialogue.querySelectorAll('.exchange').forEach(el => el.classList.remove('speaking'));
    const row = dialogue.querySelector(`.exchange[data-i="${i}"]`);
    if (row) {
      row.classList.add('speaking');
      row.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    // wait for the voice to finish, then a short beat, before moving on and scrolling
    const spoken = await speak(lines[i].hanzi, { src: lineSrc(LESSONS[currentLesson], i) });
    if (token !== playToken) return;
    if (spoken === 'no-voice') { stopPlayback(); return; }   // inutile de dérouler tout le dialogue en silence
    if (spoken === 'stopped') {                              // une autre lecture l'a coupée : le bouton redevient « Écouter »
      playing = false;
      playToken++;
      updatePlayButton();
      row?.classList.remove('speaking');
      return;
    }
    await new Promise(r => setTimeout(r, 450));
  }
  if (token === playToken) {
    playing = false;
    updatePlayButton();
    dialogue.querySelectorAll('.exchange').forEach(el => el.classList.remove('speaking'));
  }
}
function stopPlayback() {
  playing = false;
  playToken++;
  stopSpeech();
  updatePlayButton();
  dialogue.querySelectorAll('.exchange').forEach(el => el.classList.remove('speaking'));
}

/** Une leçon compte une fois par jour dans l'objectif : cocher, décocher, recocher n'y ajoute rien. */
function firstTimeToday(id) {
  let c = {};
  try { c = JSON.parse(localStorage.getItem(COUNTED_KEY)) || {}; } catch {}
  const day = Progress.dayKey();
  if (c.day !== day || !Array.isArray(c.ids)) c = { day, ids: [] };
  if (c.ids.includes(id)) return false;
  c.ids.push(id);
  try { localStorage.setItem(COUNTED_KEY, JSON.stringify(c)); } catch {}
  return true;
}

function toggleReviewed() {
  const id = LESSONS[currentLesson].id;
  if (reviewed.has(id)) reviewed.delete(id);
  else {
    reviewed.add(id);
    // counts toward today's goal (in words) and the streak: every distinct word of the lesson
    if (typeof Progress !== 'undefined') {
      const l = LESSONS[currentLesson];
      if (firstTimeToday(id)) Progress.add(new Set(l.exchanges.flatMap(e => e.words)).size);
    }
  }
  saveReviewed();
  renderList();
  updateReviewButton();
}
function updateReviewButton() {
  const btn = document.getElementById('btnReview');
  const done = reviewed.has(LESSONS[currentLesson].id);
  btn.querySelector('span').textContent = btn.title = done ? t('reviewed') : t('markReviewed');
  btn.classList.toggle('active', done);
  btn.classList.toggle('done', done);
  btn.setAttribute('aria-pressed', String(done));
  btn.querySelector('i').className = done ? 'fa-solid fa-circle-check' : 'fa-solid fa-check';
  // offer the way forward once this lesson is done
  const next = document.getElementById('btnNext');
  next.hidden = !(done && (currentLesson < LESSONS.length - 1 || nextLevel()));
}

// -------------------------------------------------------------------------
// LANGUE
// -------------------------------------------------------------------------
function setLang(l) {
  lang = l;
  Lang.set(l);
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const v = I18N[l][el.dataset.i18n];
    if (typeof v === 'string') el.textContent = v;
  });
  if (!LESSONS.length) return;                      // langue changée avant la fin du chargement
  const speaking = dialogue.querySelector('.exchange.speaking')?.dataset.i;
  renderLevel();
  renderList();
  renderDialogue();
  if (speaking !== undefined) dialogue.querySelector(`.exchange[data-i="${speaking}"]`)?.classList.add('speaking');
  renderGrammar();
  renderVocab();
  updateReviewButton();
  updatePlayButton();
  if (wordOpen && currentChar) showWordDetail(wordBody, currentChar, { lang: l, level: wordLevel(wordOpen) });   // la fiche ouverte suit la langue
}

// -------------------------------------------------------------------------
// INIT
// -------------------------------------------------------------------------
// leçon cochée dans une autre fenêtre
window.addEventListener('storage', e => {
  if (e.key !== STORE_KEY || !LESSONS.length) return;
  loadReviewed();
  renderList();
  updateReviewButton();
});

const CACHE_AFTER = 3000, GIVE_UP_AFTER = 20000;
/** Un fichier de données. Réseau figé ou en échec (fréquent quand l'app installée se réveille) : la copie en cache. */
async function getJson(url) {
  const ctl = new AbortController();
  const giveUp = setTimeout(() => ctl.abort(), GIVE_UP_AFTER);
  const net = fetch(url, { signal: ctl.signal }).then(r => {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  });
  const cached = async () => {
    const hit = await caches.match(url, { ignoreSearch: true });
    if (!hit) throw new Error('hors cache : ' + url);
    return hit.json();
  };
  const late = new Promise(r => setTimeout(r, CACHE_AFTER)).then(cached).catch(() => net);
  try { return await Promise.race([net.catch(cached), late]); }
  finally { clearTimeout(giveUp); }
}

let retryTimer = 0, retryWait = 2000;
/** Retour dans l'app ou réseau revenu : si la leçon n'est pas à l'écran, on la recharge sans attendre. */
function ensureLesson() {
  if (document.hidden) return;
  if (!LESSONS.length) { retryWait = 2000; init(); }
  else if (!dialogue.querySelector('.exchange')) selectLesson(currentLesson);
}
document.addEventListener('visibilitychange', ensureLesson);
window.addEventListener('pageshow', e => { if (e.persisted) ensureLesson(); });
window.addEventListener('online', ensureLesson);

/** Peut être relancé pendant un essai resté bloqué : le premier qui aboutit affiche la leçon. */
async function init() {
  clearTimeout(retryTimer);
  loadReviewed();
  if (Lang.get() !== lang) setLang(Lang.get());      // tout de suite : la page ne reste pas en français pendant le chargement
  const load = (level, file) => getJson(`lessons/hsk${level}${file}.json`);
  try {
    const sets = {}, points = [];
    await Promise.all(LEVELS.map(async level => {
      const [lr, vr, gr] = await Promise.all([
        load(level, ''),
        load(level, '-vocab'),
        load(level, '-grammar').catch(() => ({ points: [] })),   // la grammaire est un plus : sans elle, la leçon reste complète
      ]);
      sets[level] = { lessons: lr.lessons || [], words: vr.words || {} };
      points.push(...(gr.points || []));
    }));
    if (LESSONS.length) return;                      // un autre essai a déjà abouti
    SETS = sets;
    GRAMMAR = points;
    VOCAB = Object.assign({}, ...LEVELS.map(level => SETS[level].words));
  } catch (err) {
    if (LESSONS.length) return;
    console.error(err);
    dialogue.innerHTML = `<div class="loading" data-i18n="loadError">${t('loadError')}</div>`;
    clearTimeout(retryTimer);
    retryTimer = setTimeout(init, retryWait);
    retryWait = Math.min(retryWait * 2, 15000);
    return;
  }
  // resume where the learner left off: the last level opened, its first lesson not reviewed yet
  let level = 1;
  try { level = Number(localStorage.getItem(LEVEL_KEY)) || 1; } catch {}
  selectLevel(SETS[level] ? level : 1);
}

document.getElementById('levelTabs').addEventListener('click', e => {
  const btn = e.target.closest('button[data-level]');
  if (btn && LESSONS.length) selectLevel(Number(btn.dataset.level));
});
document.getElementById('btnNext').addEventListener('click', () => {
  if (currentLesson < LESSONS.length - 1) selectLesson(currentLesson + 1);
  else selectLevel(nextLevel());
  window.scrollTo({ top: 0, behavior: 'smooth' });
});
document.getElementById('btnPinyin').addEventListener('click', e => {
  showPinyin = !showPinyin;
  document.getElementById('sandhiNote').hidden = !showPinyin;
  e.currentTarget.classList.toggle('active', showPinyin);
  e.currentTarget.setAttribute('aria-pressed', showPinyin);
  renderDialogue();
  renderGrammar();
});
document.getElementById('btnTrans').addEventListener('click', e => {
  showTrans = !showTrans;
  e.currentTarget.classList.toggle('active', showTrans);
  e.currentTarget.setAttribute('aria-pressed', showTrans);
  renderDialogue();
  renderGrammar();
});
document.getElementById('btnSlow').addEventListener('click', e => {
  slow = !slow;
  e.currentTarget.classList.toggle('active', slow);
  e.currentTarget.setAttribute('aria-pressed', slow);
});
document.getElementById('btnPractice').addEventListener('click', () => {
  if (!LESSONS.length) return;
  stopPlayback();
  Practice.open(LESSONS[currentLesson], {
    lang, vocab: VOCAB, own: w => wordLevel(w) === lessonLevel,
    onDone: () => { if (!reviewed.has(LESSONS[currentLesson].id)) toggleReviewed(); },
  });
});
document.getElementById('btnPlay').addEventListener('click', playConversation);
document.getElementById('btnReview').addEventListener('click', toggleReviewed);
document.querySelectorAll('.lang-switch button').forEach(b =>
  b.addEventListener('click', () => setLang(b.dataset.lang)));

init();
