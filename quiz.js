// =========================================================================
// QUIZ D'IMAGES — tout le vocabulaire HSK 1 et HSK 2
// Trois modes : flashcards, image → mot, mot → image.
// Un mot a une illustration (.webp) ou, s'il ne se dessine pas en une image fixe, une mini-animation (scenes.js).
// Aucune dépendance, aucun build step. Données : assets/img/index.json + assets/img/hsk<n>/manifest.json
// =========================================================================

// -------------------------------------------------------------------------
// I18N
// -------------------------------------------------------------------------
// Escapes a value before it is interpolated into an HTML template.
function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const I18N = {
  fr: {
    navHome:      'Accueil',
    navDict:      'Dictionnaire',
    navQuiz:      'Quiz d\'images',
    navLessons:   'Leçons',
    tagline:       'apprendre le chinois librement',
    back:          '← Retour à l’app',
    lessonsLink:   'Leçons',
    home:          'Accueil',
    footerNote:    'Illustrations et animations créées pour ce projet',
    learn:         'Apprendre',
    learnSub:      (fresh, due) => [fresh ? `${fresh} ${fresh > 1 ? 'nouveaux mots' : 'nouveau mot'}` : '', due ? `${due} à revoir` : ''].filter(Boolean).join(' · ') || 'Tout est à jour : reviens plus tard',
    lessonWords:   (title, seen, total) => `Mots de la leçon <b>${title}</b> · ${seen} / ${total} vus`,
    textWords:     (title, seen, total) => `Mots du texte <b>${title}</b> · ${seen} / ${total} vus`,
    lessonLeave:   'Revenir à tous les mots',
    learnHint:     'Découvre chaque mot, puis retrouve-le en image, à l’oreille et à l’écrit.',
    freeTitle:     'Exercices libres',
    newWord:       'Nouveau mot',
    gotIt:         'J’ai compris',
    knowIt:        'Je le connais déjà',
    example:       'Exemple',
    modeListen:    'Écoute',
    modeListenHint: 'Quel mot entends-tu ?',
    pickHeard:     'Quel mot entends-tu ?',
    slow:          'Lentement',
    cantListen:    'Je ne peux pas écouter maintenant',
    myWords:       'Mes mots',
    legendNew:     'à découvrir',
    legendSeen:    'en cours',
    legendSolid:   'bien connus',
    solidCount:    (n) => n ? `, dont ${n} bien ${n > 1 ? 'ancrés' : 'ancré'}` : '',
    modeCards:     'Cartes',
    modeImg2Word:  'Image → Mot',
    modeWord2Img:  'Mot → Image',
    loading:       'Chargement…',
    error:         'Erreur de chargement',
    retrying:      'Chargement impossible pour l’instant, nouvel essai…',
    listen:        'Écouter',
    correct:       'Correct !',
    wrong:         'Pas tout à fait',
    next:          'Continuer',
    again:         'Recommencer',
    backToCards:   'Retour aux cartes',
    knew:          'Je connais',
    review:        'À revoir',
    known:         'connu',
    toReview:      'à revoir',
    score:         'Score',
    done:          'Terminé',
    summaryTitle:  'Session terminée',
    summaryScore:  (n, t) => `${n} / ${t}`,
    summaryGood:   'Très bien !',
    summaryMid:    'Bien joué, continue.',
    summaryLow:    'Reprends les mots à revoir, ils reviendront vite.',
    onlyReview:    'À revoir seulement',
    allWords:      'Tous les mots',
    wordCount:     (n) => `${n} mots`,
    tapToHear:     'Touche pour entendre',
    correctIs:     (w) => `${w.char} — ${w.fr}`,
    tryAgain:      'Réessayer',
    noWords:       'Aucun mot à réviser pour l’instant.',
    due:           'Révisions',
    noDue:         'Rien à réviser pour le moment — reviens plus tard.',
    pickImage:     'Choisis l’image qui correspond',
    pickWord:      'Choisis le mot qui correspond',
    hubTitle:      'Pratique du jour',
    hubHint:       'Objectif : pratiquer 10 mots par jour. Chaque carte ou question répondue compte pour 1 mot ; une leçon revue compte pour tous ses mots. Pratique chaque jour pour garder ta série.',
    statStreak:    'jours de suite',
    statStreak1:   'jour de suite',
    statGoal:      'mots pratiqués aujourd’hui',
    statDue:       'mots à réviser',
    setupLevel:    'Niveau',
    setupMode:     'Exercice',
    modeCardsHint: 'Retrouve le mot, puis note-toi',
    modeImg2WordHint: 'Quel mot va avec l’image ?',
    modeWord2ImgHint: 'Quelle image va avec le mot ?',
    start:         'Commencer',
    dueTitle:      'Réviser maintenant',
    dueSub:        (n, total) => total > n ? `${n} mots sur ${total} en retard` : `${n} mots à revoir`,
    reveal:        'Afficher la réponse',
    keySpace:      'Espace',
    cardsPrompt:   'Tu reconnais ce mot ?',
    continue:      'Continuer',
    finish:        'Terminer',
    newSession:    'Nouvelle session',
    missedTitle:   'À retravailler',
    goalSub:       (n, g) => `${n} / ${g} mots aujourd’hui`,
    streakDays:    (n) => n === 1 ? '1 jour de suite' : `${n} jours de suite`,
    masteryText:   (n, total) => `${n} / ${total} appris`,
  },
  en: {
    navHome:      'Home',
    navDict:      'Dictionary',
    navQuiz:      'Image quiz',
    navLessons:   'Lessons',
    tagline:       'learn Chinese freely',
    back:          '← Back to the app',
    lessonsLink:   'Lessons',
    home:          'Home',
    footerNote:    'Pictures and animations made for this project',
    learn:         'Learn',
    learnSub:      (fresh, due) => [fresh ? `${fresh} new ${fresh > 1 ? 'words' : 'word'}` : '', due ? `${due} to review` : ''].filter(Boolean).join(' · ') || 'All caught up: come back later',
    lessonWords:   (title, seen, total) => `Words of the lesson <b>${title}</b> · ${seen} / ${total} seen`,
    textWords:     (title, seen, total) => `Words of the text <b>${title}</b> · ${seen} / ${total} seen`,
    lessonLeave:   'Back to all the words',
    learnHint:     'Meet each word, then find it again from a picture, by ear and in writing.',
    freeTitle:     'Free practice',
    newWord:       'New word',
    gotIt:         'Got it',
    knowIt:        'I already know it',
    example:       'Example',
    modeListen:    'Listening',
    modeListenHint: 'Which word do you hear?',
    pickHeard:     'Which word do you hear?',
    slow:          'Slowly',
    cantListen:    'I can’t listen right now',
    myWords:       'My words',
    legendNew:     'to discover',
    legendSeen:    'in progress',
    legendSolid:   'well known',
    solidCount:    (n) => n ? `, ${n} of them firmly` : '',
    modeCards:     'Cards',
    modeImg2Word:  'Image → Word',
    modeWord2Img:  'Word → Image',
    loading:       'Loading…',
    error:         'Loading error',
    retrying:      'Could not load yet, trying again…',
    listen:        'Listen',
    correct:       'Correct!',
    wrong:         'Not quite',
    next:          'Continue',
    again:         'Start over',
    backToCards:   'Back to cards',
    knew:          'I know it',
    review:        'Review',
    known:         'known',
    toReview:      'to review',
    score:         'Score',
    done:          'Done',
    summaryTitle:  'Session complete',
    summaryScore:  (n, t) => `${n} / ${t}`,
    summaryGood:   'Excellent!',
    summaryMid:    'Well done, keep going.',
    summaryLow:    'Go back over the cards to review.',
    onlyReview:    'To review only',
    allWords:      'All words',
    wordCount:     (n) => `${n} words`,
    tapToHear:     'Tap to hear',
    correctIs:     (w) => `${w.char} — ${w.en}`,
    tryAgain:      'Try again',
    noWords:       'Nothing to review yet.',
    due:           'Due',
    noDue:         'Nothing due right now — come back later.',
    pickImage:     'Choose the matching image',
    pickWord:      'Choose the matching word',
    hubTitle:      'Today’s practice',
    hubHint:       'Goal: practise 10 words a day. Each card or question answered counts as 1 word; a reviewed lesson counts all its words. Practise every day to keep your streak.',
    statStreak:    'day streak',
    statStreak1:   'day streak',
    statGoal:      'words practised today',
    statDue:       'words due',
    setupLevel:    'Level',
    setupMode:     'Exercise',
    modeCardsHint: 'Recall the word, then rate yourself',
    modeImg2WordHint: 'Which word matches the picture?',
    modeWord2ImgHint: 'Which picture matches the word?',
    start:         'Start',
    dueTitle:      'Review now',
    dueSub:        (n, total) => total > n ? `${n} of ${total} overdue words` : `${n} words to review`,
    reveal:        'Show answer',
    keySpace:      'Space',
    cardsPrompt:   'Do you know this word?',
    continue:      'Continue',
    finish:        'Finish',
    newSession:    'New session',
    missedTitle:   'To work on',
    goalSub:       (n, g) => `${n} / ${g} words today`,
    streakDays:    (n) => n === 1 ? '1 day streak' : `${n} day streak`,
    masteryText:   (n, total) => `${n} / ${total} learned`,
  }
};

let lang = 'fr';
const t = () => I18N[lang];

/** Version du quiz — affichée dans le pied de page (repère de déploiement). */
const QUIZ_VERSION = '1.3';

function setVersion() {
  document.documentElement.dataset.quizVersion = QUIZ_VERSION;
  const v = document.getElementById('quizVersion');
  if (v) v.textContent = 'v' + QUIZ_VERSION;
  const n = document.getElementById('footerNote');
  if (n) {
    n.textContent = lang === 'fr'
      ? `Illustrations et animations créées pour ce projet · vocabulaire HSK ${currentLevel}`
      : `Pictures and animations made for this project · HSK ${currentLevel} vocabulary`;
  }
}



// -------------------------------------------------------------------------
// DATA
// -------------------------------------------------------------------------
const INDEX_URL   = 'assets/img/index.json';
/** À changer quand les illustrations sont refaites : Cloudflare et le service worker les gardent sous leur nom. */
const IMG_VERSION = '20261225b';
const imgUrl = w => `assets/img/hsk${w.level}/${w.image}?v=${IMG_VERSION}`;
/** L'image d'un mot : son illustration, sinon sa mini-animation (à lancer avec playScenes). */
function picture(w, cls = '', attrs = '') {
  if (w.scene) return typeof Scenes !== 'undefined' ? Scenes.html(w.char, cls) : '';
  return `<img src="${esc(imgUrl(w))}" alt=""${cls ? ` class="${cls}"` : ''}${attrs}>`;
}
function playScenes(root) { if (typeof Scenes !== 'undefined') Scenes.mount(root); }
const meaningOf = w => (lang === 'fr' ? w.fr : w.en);

const STORE_KEY   = 'xuehanyu.quiz.v1';
const SRS_KEY     = 'xuehanyu.srs.v1';

let LEVELS      = [];       // [{id, label, manifest, count}]
let LEVEL_WORDS = {};       // { 1: [...], 2: [...] }
let WORDS       = [];       // tous les mots — réserve de distracteurs
let deck  = [];
let idx   = 0;
let score = 0;
let mode  = 'cards';
let currentLevel = 1;
let answered = false;
let onlyReview = false;
let kinds = null;         // parcours « Apprendre » : le type de chaque étape (sinon : `mode` pour toutes)
let onlyDue = false;      // deck = every word whose review is due
let known = new Set();   // slugs que l'apprenant maîtrise
let cards = {};          // slug -> carte de répétition espacée (srs.js)

const stage   = document.getElementById('quizStage');
const progFill = document.getElementById('progressFill');
const progText = document.getElementById('progressText');
const scoreText = document.getElementById('scoreText');

function shuffle(a) {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

/**
 * Vivier des distracteurs : le niveau courant PLUS les niveaux précédents.
 * Le deck, lui, ne contient que les mots du niveau courant — mais les
 * distracteurs peuvent venir des niveaux déjà connus, ce qui les rend plus
 * discriminants et évite de tourner en rond sur un deck court.
 */
function pool() {
  const out = [];
  for (const lvl of LEVELS) {
    if (lvl.id > currentLevel) continue;
    out.push(...(LEVEL_WORDS[lvl.id] || []));
  }
  return out.length ? out : WORDS;
}

/** Mots du niveau courant : c'est le deck du quiz. */
function levelPool() {
  return LEVEL_WORDS[currentLevel] || pool();
}

/** Deux mots que l'apprenant ne peut pas distinguer sur l'image seule. */
function isConfusable(a, b) {
  if (!a || !b) return false;
  return (a.confusable || []).includes(b.slug) || (b.confusable || []).includes(a.slug);
}

/** Distracteurs : même catégorie d'abord (plus discriminant), jamais de paire indiscernable. */
function pickDistractors(word, n = 3, byEar = false) {
  // à l'oreille, 他 / 她 / 它 sont le même mot : jamais deux homophones ensemble
  const others  = pool().filter(w => w.slug !== word.slug && !isConfusable(word, w) && !(byEar && w.pinyin === word.pinyin));
  const sameCat = others.filter(w => w.cat === word.cat);
  const rest    = others.filter(w => w.cat !== word.cat);
  // file prioritaire : la même catégorie d'abord, le reste complète si besoin
  const poolOrdered = shuffle(sameCat).concat(shuffle(rest));

  const picked = [];
  for (const w of poolOrdered) {
    // jamais deux options indiscernables l'une de l'autre dans le même jeu
    if (picked.some(p => isConfusable(p, w) || (byEar && p.pinyin === w.pinyin))) continue;
    picked.push(w);
    if (picked.length === n) break;
  }
  return picked;
}

// -------------------------------------------------------------------------
// SPEECH — voir speech.js (voix chinoise du système, message clair si elle manque)
// -------------------------------------------------------------------------
const speak = text => { Speech.speak(text); };

/** Coupe toute lecture en cours (changement de question). */
function stopSpeech() { Speech.stop(); }

// -------------------------------------------------------------------------
// PERSISTANCE — mots maîtrisés (localStorage)
// -------------------------------------------------------------------------
function loadStore() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    if (Array.isArray(d.known)) known = new Set(d.known);
  } catch {}
  try {
    const raw = localStorage.getItem(SRS_KEY);
    const saved = raw ? JSON.parse(raw) : null;
    if (raw) cards = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};     // contenu abîmé : on repart de zéro plutôt que de ne plus rien retenir
    // first run with the scheduler: words already marked as known join it
    else if (known.size) cards = SRS.seedFromKnown(known);
  } catch {}
}
function saveStore() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify({ known: [...known] }));
    localStorage.setItem(SRS_KEY, JSON.stringify(cards));
  } catch {}
}

/** Records one review of a word in the scheduler. */
function gradeWord(word, ok) {
  cards[word.slug] = SRS.grade(cards[word.slug], ok);
  if (ok) known.add(word.slug); else known.delete(word.slug);      // quel que soit l'exercice
  saveStore();
  if (view === 'hub') updateHub();                                 // caché pendant une séance : showHub le remet à jour
}

// -------------------------------------------------------------------------
// ACTIVITÉ — série, objectif du jour (progress.js ; absent dans les tests)
// -------------------------------------------------------------------------
const SESSION_SIZE = 10;

function noteActivity(n = 1) {
  if (typeof Progress !== 'undefined') Progress.add(n);
}

// -------------------------------------------------------------------------
// ÉTAT DE SESSION
// -------------------------------------------------------------------------
let loadFailed = false;    // le dernier chargement a échoué (nouvel essai prévu)
let view = 'hub';          // 'hub' | 'session'
let revealed = false;      // flashcard : réponse affichée ?
let sessionTotal = 0;      // taille initiale du deck (sans les mots remis en jeu)
let sessionKind = 'free';  // comment la session a été lancée (voir startSession)
let attempted = new Set(); // mots déjà répondus au moins une fois
let requeued = new Set();  // mots déjà remis en fin de session
let missed = [];           // mots ratés à la première tentative

const hubEl     = document.getElementById('hub');
const sessionEl = document.getElementById('session');
const dockEl    = document.getElementById('dock');
const progTrack = document.getElementById('progressTrack');
const hubNote   = document.getElementById('hubNote');

/** L'exercice affiché : celui de l'étape dans « Apprendre », sinon le mode choisi. */
const kindNow = () => (kinds ? kinds[idx] : mode);

function speakButton() {
  return `<button class="speak-btn" id="speakBtn" type="button">
            <i class="fa-solid fa-volume-high"></i><span>${t().listen}</span>
          </button>`;
}

/** Remplit le bandeau du bas (révéler / noter / retour / continuer). */
/**
 * Double tape : le second appui tombait sur le bouton de l'écran suivant (carte notée sans avoir été lue,
 * mot suivant marqué « connu », bilan sauté). On l'ignore juste après un appui sur le bandeau.
 */
let dockClickAt = -1e9;
sessionEl.addEventListener('click', e => {
  if ((e.detail > 1 || e.pointerType === 'touch') && e.timeStamp - dockClickAt < 400) { e.stopPropagation(); e.preventDefault(); return; }
  if (dockEl.contains(e.target)) dockClickAt = e.timeStamp;
}, true);

function setDock(html, cls = '') {
  dockEl.className = 'dock' + (cls ? ' ' + cls : '');
  dockEl.innerHTML = html ? `<div class="dock-inner">${html}</div>` : '';
}

function updateProgress() {
  const total = deck.length || 1;
  const done = Math.min(deck.length, idx + (answered ? 1 : 0));
  const pct = Math.round((done / total) * 100);
  progFill.style.width = pct + '%';
  progTrack.setAttribute('aria-valuenow', String(pct));
  progText.textContent = `${Math.min(idx + 1, deck.length)} / ${deck.length}`;
  scoreText.textContent = '';
}

// -------------------------------------------------------------------------
// HUB — série, objectif, révisions, maîtrise du niveau
// -------------------------------------------------------------------------
function updateHub() {
  const st = typeof Progress !== 'undefined' ? Progress.load() : { goal: 10, days: {} };
  const streak = typeof Progress !== 'undefined' ? Progress.streak(st) : 0;
  const today = typeof Progress !== 'undefined' ? Progress.today(st) : 0;
  const goal = st.goal || 10;
  const ratio = Math.min(1, today / goal);
  const due = SRS.dueCount(cards);

  document.getElementById('statStreak').textContent = String(streak);
  const unit = document.querySelector('[data-i18n="statStreak"]');
  if (unit) unit.textContent = streak < 2 ? t().statStreak1 : t().statStreak;
  document.querySelector('.stat-icon.flame')?.classList.toggle('off', streak === 0);

  const ring = document.getElementById('goalRing');
  ring.setAttribute('style', `--p:${Math.round(ratio * 100)}`);
  ring.classList.toggle('done', ratio >= 1);
  document.getElementById('goalText').textContent = ratio >= 1 ? '✓' : String(today);
  document.getElementById('goalSub').textContent = `${Math.min(today, goal)} / ${goal}`;

  document.getElementById('statDue').textContent = String(due);
  const dueBtn = document.getElementById('dueBtn');
  dueBtn.hidden = due === 0;
  document.getElementById('dueBtnTitle').textContent = t().dueTitle;
  document.getElementById('dueBtnSub').textContent = t().dueSub(Math.min(due, SESSION_SIZE), due);

  const words = LEVEL_WORDS[currentLevel] || [];
  const mastered = words.filter(w => known.has(w.slug)).length;
  const solid = words.filter(isSolid).length;
  const pct = n => (words.length ? (n / words.length) * 100 : 0) + '%';
  document.getElementById('masteryFill').style.width = pct(mastered);
  document.getElementById('solidFill').style.width = pct(solid);
  document.getElementById('masteryText').textContent = t().masteryText(mastered, words.length) + t().solidCount(solid);

  const plan = learnPlan();
  document.getElementById('learnBtnTitle').textContent = t().learn;
  document.getElementById('learnBtnSub').textContent = WORDS.length ? t().learnSub(plan.fresh.length, plan.due.length) : loadFailed ? t().retrying : t().loading;
  document.getElementById('learnBtn').disabled = WORDS.length > 0 && !plan.fresh.length && !plan.due.length;      // pas encore chargé : un appui relance
  updateFocus();
  updateNextWords(plan.fresh);
  updateWordMap(words);

  document.getElementById('startBtnLabel').textContent = t().start;
  const lbl = document.getElementById('reviewToggleLabel');
  if (lbl) lbl.textContent = t().onlyReview;
  reviewToggle.classList.toggle('active', onlyReview);
  reviewToggle.setAttribute('aria-checked', String(onlyReview));
}

/** Bien ancré : la prochaine révision est à une semaine ou plus. */
const isSolid = w => (cards[w.slug]?.interval || 0) >= 7;

/** Aperçu des mots neufs de la prochaine séance ; redessiné seulement quand ils changent. */
let nextShown = '';
function updateNextWords(fresh) {
  const box = document.getElementById('nextWords');
  const key = lang + fresh.map(w => w.slug).join();
  if (!box || key === nextShown || !WORDS.length) return;
  nextShown = key;
  box.hidden = !fresh.length;
  box.innerHTML = fresh.map(w => `<button type="button" class="nw" aria-label="${esc(w.char)}, ${esc(w.pinyin)} : ${esc(meaningOf(w))}" title="${esc(w.pinyin)} — ${esc(meaningOf(w))}">${picture(w)}<b lang="zh-Hans">${esc(w.char)}</b></button>`).join('');
  box.querySelectorAll('.nw').forEach((b, i) => b.addEventListener('click', () => {
    speak(fresh[i].char);
    if (typeof Scenes !== 'undefined') Scenes.play(b.querySelector('canvas'));
  }));
  if (typeof Scenes !== 'undefined') Scenes.mount(box, { still: true });      // cinq animations en continu occupaient tout le téléphone : chacune se lance au toucher
}

const wordMapCard = document.querySelector('.word-map-card');
wordMapCard?.addEventListener('toggle', () => updateWordMap());

/** « Mes mots » : tout le niveau d'un coup d'œil, chaque mot mène à sa fiche du dictionnaire. */
function updateWordMap(words = LEVEL_WORDS[currentLevel] || []) {
  if (wordMapCard && !wordMapCard.open) return;       // replié : des centaines de liens pour rien
  document.getElementById('wordMap').innerHTML = words.map(w => {
    const cls = isSolid(w) ? 'solid' : cards[w.slug] || known.has(w.slug) ? 'seen' : '';
    return `<a class="wm ${cls}" lang="zh-Hans" href="${Lang.url(`app.html?w=${encodeURIComponent(w.char)}&l=${currentLevel}`)}" title="${esc(w.pinyin)} — ${esc(meaningOf(w))}">${esc(w.char)}</a>`;
  }).join('');
}

// -------------------------------------------------------------------------
// APPRENDRE — le parcours guidé : présenter un mot, puis le faire retrouver
// -------------------------------------------------------------------------
const FRESH_SIZE = 5;            // nouveaux mots par séance
const DUE_SIZE = 6;              // révisions mêlées à la séance

/** Leçon ou texte dont on apprend les mots (quiz.html?lesson=… ou ?text=…, depuis les leçons et les pages de lecture) ; null : tout le niveau. */
let focusLesson = null;

/** Un texte gradué ou un film (texts/*.json) ; null s'il n'existe pas ou hors ligne. */
async function readingText(id) {
  for (const file of id.startsWith('film-') ? ['films'] : ['hsk1', 'hsk2']) {
    try {
      const found = (await getJson(`texts/${file}.json`)).texts.find(x => x.id === id);
      if (found) return { title: found.film || found.title, level: found.level, isText: true, words: found.paragraphs.flat().flatMap(s => s.words) };
    } catch { /* hors ligne : tout le niveau */ }
  }
  return null;
}

async function focusFromUrl() {
  const q = new URLSearchParams(location.search);
  const l = q.has('text') ? await readingText(q.get('text')) : Examples.lessons.get(q.get('lesson'));
  if (!l) return;
  focusLesson = { title: l.title, level: l.level, words: new Set(l.words), isText: l.isText };
  if (LEVEL_WORDS[l.level]) currentLevel = l.level;
}

function leaveLesson() {
  focusLesson = null;
  history.replaceState(null, '', location.pathname);
  updateHub();
}

function updateFocus() {
  const box = document.getElementById('focusLesson');
  if (!box) return;
  box.hidden = !focusLesson;
  if (!focusLesson) { box.innerHTML = ''; return; }
  const words = WORDS.filter(w => focusLesson.words.has(w.char));
  box.innerHTML = `<i class="fa-solid fa-comments" aria-hidden="true"></i><span>${t()[focusLesson.isText ? 'textWords' : 'lessonWords'](esc(focusLesson.title[lang]), words.filter(w => cards[w.slug]).length, words.length)}</span>
    <button type="button" class="btn icon" aria-label="${t().lessonLeave}" title="${t().lessonLeave}"><i class="fa-solid fa-xmark"></i></button>`;
  box.querySelector('button').addEventListener('click', () => { leaveLesson(); document.getElementById('learnBtn').focus({ preventScroll: true }); });
}

/** Mots de la prochaine séance : les révisions les plus en retard, puis les mots neufs dans l'ordre des leçons. */
function learnPlan() {
  const inFocus = w => !focusLesson || focusLesson.words.has(w.char);
  const now = Date.now();
  const due = WORDS.filter(w => inFocus(w) && SRS.isDue(cards[w.slug], now))
    .sort((a, b) => cards[a.slug].due - cards[b.slug].due).slice(0, DUE_SIZE);
  return { due, fresh: freshWords().slice(0, FRESH_SIZE) };
}

/** Les mots du niveau jamais vus, dans l'ordre où les leçons les emploient ; les autres à la suite. */
function freshWords() {
  const rank = w => Examples.order.get(w.char) ?? Infinity;
  const pool = focusLesson ? WORDS.filter(w => focusLesson.words.has(w.char)) : LEVEL_WORDS[currentLevel] || [];
  const own = w => (focusLesson && w.level === focusLesson.level ? 1 : 0);      // d'abord ce que la leçon apporte, pas ce que le HSK 1 a déjà vu
  return pool.filter(w => !cards[w.slug])
    .map((w, i) => [w, rank(w), i]).sort((a, b) => own(b[0]) - own(a[0]) || (a[1] === b[1] ? 0 : a[1] - b[1]) || a[2] - b[2]).map(x => x[0]);
}

/**
 * « Je le connais déjà » : le mot sort de la séance, vérifié dans une semaine, et le mot neuf suivant prend
 * sa place. Qui arrive avec des bases ne repasse pas cinq mots connus à chaque séance.
 */
function skipKnown() {
  const w = deck[idx];
  cards[w.slug] = SRS.known();
  known.add(w.slug);
  saveStore();
  const steps = deck.map((x, i) => [x, kinds[i]]).filter(([x], i) => i < idx || x !== w);
  const next = freshWords().find(x => !deck.includes(x));
  if (next) {
    steps.splice(idx, 0, [next, 'intro'], [next, 'img2word']);
    steps.push([next, 'listen'], [next, 'word2img']);
  }
  deck = steps.map(s => s[0]);
  kinds = steps.map(s => s[1]);
  sessionTotal = new Set(deck.map(x => x.slug)).size;
  stopSpeech();
  render();
}

/**
 * L'ordre des étapes. Un mot neuf est présenté, reconnu en image juste après, puis revient deux fois en
 * s'espaçant (à l'oreille, puis du mot vers l'image) ; les révisions s'intercalent entre ces retours.
 */
function learnSteps({ due, fresh }) {
  const steps = [];
  const reviews = due.map((w, i) => [w, ['word2img', 'listen', 'img2word'][i % 3]]);
  const review = () => { if (reviews.length) steps.push(reviews.shift()); };
  fresh.forEach((w, i) => {
    steps.push([w, 'intro'], [w, 'img2word']);
    if (i >= 1) steps.push([fresh[i - 1], 'listen']);
    if (i >= 2) steps.push([fresh[i - 2], 'word2img']);
    review();
  });
  const n = fresh.length;
  if (n) steps.push([fresh[n - 1], 'listen']);
  steps.push(...reviews);
  if (n > 1) steps.push([fresh[n - 2], 'word2img']);
  if (n) steps.push([fresh[n - 1], 'word2img']);
  return steps;
}

/** La phrase d'exemple d'un mot (tirée des leçons, examples.js). */
const exampleHtml = w => { const ex = Examples.best(w.char); return ex ? Examples.html(ex, w.char, lang) : ''; };

function renderIntro() {
  const w = deck[idx];
  stage.innerHTML = `
    <div class="q-card intro-card">
      <span class="new-tag">${t().newWord}</span>
      <div class="intro-top">
        ${picture(w, 'q-image')}
        <div class="intro-word">
          <div class="flash-hanzi" lang="zh-Hans">${esc(w.char)}</div>
          <div class="flash-pinyin">${esc(w.pinyin)}</div>
          <div class="flash-meaning">${esc(meaningOf(w))}</div>
          ${speakButton()}
        </div>
      </div>
      ${exampleHtml(w)}
    </div>`;
  setDock(`<div class="dock-row">
      <button class="btn" id="btnKnown" type="button">${t().knowIt}</button>
      <button class="btn primary" id="btnCont" type="button">${t().gotIt} <span class="kbd-hint">↵</span></button>
    </div>`);
  playScenes(stage);
  document.getElementById('btnKnown').addEventListener('click', skipKnown);
  document.getElementById('speakBtn').addEventListener('click', () => speak(w.char));
  Examples.bind(stage);
  document.getElementById('btnCont').addEventListener('click', () => { answered = true; updateProgress(); go(1); });
  document.getElementById('btnCont').focus({ preventScroll: true });
  setTimeout(() => { if (deck[idx] === w && kindNow() === 'intro') speak(w.char); }, 350);
}

// -------------------------------------------------------------------------
// FLASHCARDS — retrouver le mot, révéler, se noter
// -------------------------------------------------------------------------
function renderCards() {
  const w = deck[idx];
  revealed = false;
  stage.innerHTML = `
    <div class="q-card card-flash">
      <div class="flash-image-wrap">
        ${picture(w, 'q-image', ' loading="eager"')}
        ${speakButton()}
      </div>
      <div class="flash-reveal" id="flashReveal"><span class="flash-q" aria-hidden="true">?</span><span class="flash-hint">${t().cardsPrompt}</span></div>
    </div>`;
  setDock(`<button class="btn primary big" id="btnReveal" type="button">${t().reveal} <span class="kbd-hint">${t().keySpace}</span></button>`);
  playScenes(stage);

  document.getElementById('speakBtn').addEventListener('click', () => speak(w.char));
  document.getElementById('btnReveal').addEventListener('click', revealCard);
}

function revealCard() {
  if (kindNow() !== 'cards' || revealed || view !== 'session') return;
  const w = deck[idx];
  revealed = true;
  const box = document.getElementById('flashReveal');
  box.classList.add('shown');
  box.innerHTML = `
    <div class="flash-hanzi" lang="zh-Hans">${esc(w.char)}</div>
    <div class="flash-pinyin">${esc(w.pinyin)}</div>
    <div class="flash-meaning">${esc(meaningOf(w))}</div>
    ${exampleHtml(w)}`;
  Examples.bind(box);
  setDock(`<div class="dock-row">
      <button class="btn again" id="btnReview" type="button"><i class="fa-solid fa-rotate-left"></i> ${t().review} <span class="kbd-hint">1</span></button>
      <button class="btn know" id="btnKnew" type="button"><i class="fa-solid fa-check"></i> ${t().knew} <span class="kbd-hint">2</span></button>
    </div>`);
  document.getElementById('btnReview').addEventListener('click', () => rateCard(false));
  document.getElementById('btnKnew').addEventListener('click', () => rateCard(true));
  box.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });      // petit écran : la réponse était sous le bandeau
  speak(w.char);
}

function rateCard(ok) {
  if (!revealed || !deck[idx]) return;
  const w = deck[idx];
  gradeWord(w, ok);
  recordResult(w, ok);
  answered = true;
  updateProgress();
  go(1);
}

/** Score = mots jamais ratés de la session ; remet un mot raté en fin de session (une fois). */
function recordResult(w, ok) {
  if (!attempted.has(w.slug)) {
    attempted.add(w.slug);
    noteActivity();                                  // un mot compte une fois, même s'il revient trois fois
  }
  if (!ok && !missed.includes(w)) missed.push(w);
  score = attempted.size - missed.length;
  if (!ok && !requeued.has(w.slug)) {
    requeued.add(w.slug);
    if (kinds) kinds.push(kinds[idx]);
    deck.push(w);
  }
}

// -------------------------------------------------------------------------
// QUIZ À CHOIX — image → mot, mot → image
// -------------------------------------------------------------------------
function choiceKey(i) {
  return `<span class="choice-key" aria-hidden="true">${i + 1}</span>`;
}

function renderImg2Word() {
  const w = deck[idx];
  const choices = shuffle([w, ...pickDistractors(w, 3)]);
  stage.innerHTML = `
    <h2 class="q-prompt">${t().pickWord}</h2>
    <div class="q-card quiz-card">
      <div class="flash-image-wrap big">
        ${picture(w, 'q-image')}
        ${w.hint ? `<p class="q-hint">${esc(meaningOf(w))}</p>` : ''}
      </div>
    </div>
    <div class="choices choices-text" id="choices"></div>`;
  setDock('');
  playScenes(stage);

  const box = document.getElementById('choices');
  choices.forEach((c, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'choice';
    b.dataset.slug = c.slug;
    b.innerHTML = `${choiceKey(i)}<span class="choice-body"><span class="choice-hanzi" lang="zh-Hans">${esc(c.char)}</span><span class="choice-pinyin">${esc(c.pinyin)}</span></span>`;
    b.addEventListener('click', () => answer(b, c.slug === w.slug, w, box));
    box.appendChild(b);
  });

}

/** Écoute : le mot n'est que prononcé ; les choix n'ont pas de pinyin, il apparaît avec la correction. */
function renderListen() {
  const w = deck[idx];
  const choices = shuffle([w, ...pickDistractors(w, 3, true)]);
  stage.innerHTML = `
    <h2 class="q-prompt">${t().pickHeard}</h2>
    <div class="q-card quiz-card listen-card">
      <button class="listen-btn" id="speakBtn" type="button" aria-label="${t().listen}"><i class="fa-solid fa-volume-high"></i></button>
      <button class="speak-btn" id="slowBtn" type="button"><i class="fa-solid fa-gauge-simple"></i><span>${t().slow}</span></button>
    </div>
    <div class="choices choices-text" id="choices"></div>
    <button class="link-btn" id="cantListen" type="button">${t().cantListen}</button>`;
  setDock('');

  const box = document.getElementById('choices');
  choices.forEach((c, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'choice';
    b.dataset.slug = c.slug;
    b.innerHTML = `${choiceKey(i)}<span class="choice-body"><span class="choice-hanzi" lang="zh-Hans">${esc(c.char)}</span><span class="choice-pinyin late">${esc(c.pinyin)}</span></span>`;
    b.addEventListener('click', () => answer(b, c.slug === w.slug, w, box));
    box.appendChild(b);
  });
  document.getElementById('speakBtn').addEventListener('click', () => speak(w.char));
  document.getElementById('slowBtn').addEventListener('click', () => Speech.speak(w.char, { slow: true }));
  document.getElementById('cantListen').addEventListener('click', skipListening);
  setTimeout(() => { if (deck[idx] === w && kindNow() === 'listen' && !answered) speak(w.char); }, 350);
}

/** Pas de son possible maintenant : les écoutes restantes deviennent des « image → mot ». */
function skipListening() {
  if (kinds) kinds = kinds.map((k, i) => (i >= idx && k === 'listen' ? 'img2word' : k));
  else setMode('img2word');
  stopSpeech();
  render();
}

function renderWord2Img() {
  const w = deck[idx];
  const choices = shuffle([w, ...pickDistractors(w, 3)]);
  stage.innerHTML = `
    <h2 class="q-prompt">${t().pickImage}</h2>
    <div class="q-card quiz-card">
      <div class="word-head">
        <div class="flash-hanzi" lang="zh-Hans">${esc(w.char)}</div>
        <div class="flash-pinyin">${esc(w.pinyin)}</div>
        ${speakButton()}
      </div>
    </div>
    <div class="choices choices-image" id="choices"></div>`;
  setDock('');

  const box = document.getElementById('choices');
  choices.forEach((c, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'choice choice-img';
    b.dataset.slug = c.slug;
    b.setAttribute('aria-label', String(i + 1));
    // mot grammatical : le dessin seul ne suffit pas à le reconnaître, chaque choix porte sa traduction
    b.innerHTML = picture(c) + (w.hint ? `<span class="choice-cap">${esc(meaningOf(c))}</span>` : '');
    b.addEventListener('click', () => answer(b, c.slug === w.slug, w, box));
    box.appendChild(b);
  });

  playScenes(box);
  document.getElementById('speakBtn').addEventListener('click', () => speak(w.char));
  setTimeout(() => { if (deck[idx] === w && kindNow() === 'word2img' && !answered) speak(w.char); }, 350);
}

function answer(btn, ok, word, box) {
  if (answered) return;
  answered = true;
  gradeWord(word, ok);
  recordResult(word, ok);
  if (kindNow() === 'img2word') speak(word.char);     // l'image était la question : le son vient avec la réponse
  box.classList.add('locked');
  const cant = document.getElementById('cantListen');
  if (cant) cant.hidden = true;                       // la question est jouée
  box.querySelectorAll('.choice').forEach(c => { c.disabled = true; });
  btn.classList.add(ok ? 'right' : 'wrong');
  const right = box.querySelector(`.choice[data-slug="${word.slug}"]`);
  if (!ok && right) right.classList.add('right');
  if (right && right.scrollIntoView) right.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  updateProgress();

  setDock(`
    <div class="fb" role="status">
      <i class="fa-solid ${ok ? 'fa-circle-check' : 'fa-circle-xmark'}"></i>
      <div class="fb-text">
        <span class="fb-title">${ok ? t().correct : t().wrong}</span>
        <span class="fb-answer"><span class="hz" lang="zh-Hans">${esc(word.char)}</span> · ${esc(word.pinyin)} — ${esc(lang === 'fr' ? word.fr : word.en)}</span>
      </div>
    </div>
    <button class="btn primary big" id="btnCont" type="button">${t().next} <span class="kbd-hint">↵</span></button>`,
    ok ? 'ok' : 'ko');
  document.getElementById('btnCont').addEventListener('click', () => go(1));
  document.getElementById('btnCont').focus();
}

// -------------------------------------------------------------------------
// FIN DE SESSION
// -------------------------------------------------------------------------
function renderSummary() {
  const total = sessionTotal || deck.length;
  const ratio = total ? score / total : 0;
  const msg = ratio >= 0.8 ? t().summaryGood : ratio >= 0.5 ? t().summaryMid : t().summaryLow;
  const st = typeof Progress !== 'undefined' ? Progress.load() : { goal: 10, days: {} };
  const streak = typeof Progress !== 'undefined' ? Progress.streak(st) : 0;
  const today = typeof Progress !== 'undefined' ? Progress.today(st) : 0;
  const goal = st.goal || 10;

  const chips = [];
  if (streak > 0) chips.push(`<span class="sum-chip"><i class="fa-solid fa-fire"></i> ${t().streakDays(streak)}</span>`);
  chips.push(`<span class="sum-chip"><i class="fa-solid ${today >= goal ? 'fa-circle-check' : 'fa-bullseye'}" style="color:var(--good)"></i> ${t().goalSub(Math.min(today, goal), goal)}</span>`);

  const missedHtml = missed.length ? `
    <div class="missed">
      <h3 class="missed-h">${t().missedTitle}</h3>
      <div class="missed-list">${missed.map(w => `
        <div class="missed-item">
          <span class="hz" lang="zh-Hans">${esc(w.char)}</span><span class="py">${esc(w.pinyin)}</span>
          <span class="mn">${esc(lang === 'fr' ? w.fr : w.en)}</span>
        </div>`).join('')}</div>
    </div>` : '';

  stage.innerHTML = `
    <div class="q-card summary-card">
      <div class="summary-icon"><i class="fa-solid fa-trophy"></i></div>
      <h2>${t().summaryTitle}</h2>
      <div class="summary-score">${t().summaryScore(score, total)}</div>
      <p class="summary-msg">${msg}</p>
      <div class="summary-chips">${chips.join('')}</div>
      ${missedHtml}
    </div>`;
  setDock(`<div class="dock-row">
      <button class="btn" id="btnFinish" type="button">${t().finish}</button>
      <button class="btn primary" id="btnAgain" type="button"><i class="fa-solid fa-rotate-right"></i> ${t().newSession}</button>
    </div>`);
  if (ratio >= 0.8 && typeof Confetti !== 'undefined') Confetti.burst(document.querySelector('.summary-icon'));
  progFill.style.width = '100%';
  progTrack.setAttribute('aria-valuenow', '100');
  progText.textContent = t().done;
  scoreText.textContent = '';
  document.getElementById('btnFinish').addEventListener('click', showHub);
  document.getElementById('btnAgain').addEventListener('click', () => startSession(sessionKind));
}

function render() {
  if (view !== 'session') return;
  if (!deck.length) { showHub(); return; }
  window.scrollTo({ top: 0 });
  if (idx >= deck.length) { renderSummary(); return; }
  answered = false;
  updateProgress();
  ({ intro: renderIntro, cards: renderCards, img2word: renderImg2Word, listen: renderListen, word2img: renderWord2Img })[kindNow()]();
}

// -------------------------------------------------------------------------
// NAVIGATION
// -------------------------------------------------------------------------
function go(d) {
  stopSpeech();
  idx += d;
  if (idx < 0) idx = 0;
  render();
}

/** Ordre d'une session : mots échus, puis jamais vus, puis le reste. */
function prioritize(words) {
  const now = Date.now();
  const rank = w => SRS.isDue(cards[w.slug], now) ? 0 : (cards[w.slug] ? 2 : 1);
  return words.map((w, i) => [w, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(p => p[0]);
}

function buildDeck() {
  if (onlyDue) {
    const now = Date.now();
    deck = shuffle(WORDS.filter(w => SRS.isDue(cards[w.slug], now)));
    return;
  }
  let words = levelPool();
  if (onlyReview) words = words.filter(w => cards[w.slug] && !known.has(w.slug));   // vus et pas encore sus ; les mots neufs sont dans « Apprendre »
  deck = shuffle(words);
}

/** `kind` : 'learn' (parcours guidé), 'due' (révisions), 'free' (le mode choisi). */
function startSession(kind = 'free') {
  stopSpeech();
  sessionKind = kind;
  const due = kind === 'due';
  kinds = null;
  if (kind === 'learn') {
    const steps = learnSteps(learnPlan());
    deck = steps.map(s => s[0]);
    kinds = steps.map(s => s[1]);
  } else {
    onlyDue = due;
    buildDeck();
    onlyDue = false;
  }
  if (!deck.length) {
    if (!WORDS.length) init();                         // un nouvel essai : le réseau est peut-être revenu
    hubNote.textContent = !WORDS.length ? (loadFailed ? t().error : t().loading) : due ? t().noDue : t().noWords;
    showHub();
    return;
  }
  if (!kinds) deck = prioritize(deck).slice(0, SESSION_SIZE);
  sessionTotal = new Set(deck.map(w => w.slug)).size;
  idx = 0;
  score = 0;
  attempted = new Set();
  requeued = new Set();
  missed = [];
  view = 'session';
  hubNote.textContent = '';
  hubEl.hidden = true;
  sessionEl.hidden = false;
  document.body.classList.add('in-session');
  window.scrollTo({ top: 0 });
  render();
  preloadSession();
}

/** Images et sons de la séance, pris d'avance : pas d'attente entre deux questions, ni de trou si le réseau tombe. */
function preloadSession() {
  if (typeof Image === 'undefined' || !Speech.preload) return;
  const words = [...new Set(deck)];
  for (const w of words) if (w.image && !w.scene) new Image().src = imgUrl(w);
  Speech.preload(words.flatMap(w => { const ex = Examples.best(w.char); return ex ? [{ text: w.char }, { src: ex.src }] : [{ text: w.char }]; }));
}

function showHub() {
  const back = view === 'session';
  stopSpeech();
  view = 'hub';
  setDock('');
  sessionEl.hidden = true;
  hubEl.hidden = false;
  document.body.classList.remove('in-session');
  updateHub();
  if (back) document.getElementById(sessionKind === 'learn' ? 'learnBtn' : 'startBtn')?.focus?.({ preventScroll: true });
  window.scrollTo({ top: 0 });
}

function setMode(m) {
  mode = m;
  document.querySelectorAll('.mode-tab').forEach(b => {
    const on = b.dataset.mode === m;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  });
}

/** Change de niveau HSK : nouveau deck au prochain démarrage. */
function setLevel(level) {
  currentLevel = level;
  if (focusLesson) leaveLesson();                     // choisir un niveau, c'est quitter la leçon
  document.querySelectorAll('.level-tab').forEach(b =>
    b.classList.toggle('active', Number(b.dataset.level) === level));
  hubNote.textContent = '';
  setVersion();
  updateHub();
}

// -------------------------------------------------------------------------
// LANGUE
// -------------------------------------------------------------------------
function translatePage() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const k = el.dataset.i18n;
    if (typeof t()[k] === 'string') el.textContent = t()[k];
  });
  document.documentElement.lang = lang;
  setVersion();
}
function applyI18n() {
  translatePage();
  updateHub();
  render();
  window.dispatchEvent(new Event('langchange'));
}

document.querySelectorAll('.lang-switch button').forEach(btn => {
  btn.addEventListener('click', () => {
    lang = btn.dataset.lang;
    Lang.set(lang);
    applyI18n();
  });
});

document.getElementById('modeTabs').addEventListener('click', e => {
  const btn = e.target.closest('.mode-tab');
  if (btn) setMode(btn.dataset.mode);
});

document.getElementById('levelTabs').addEventListener('click', e => {
  const btn = e.target.closest('.level-tab');
  if (btn) setLevel(Number(btn.dataset.level));
});

/** « À revoir seulement » : restreint le deck aux mots non maîtrisés. */
const reviewToggle = document.getElementById('reviewToggle');
reviewToggle.addEventListener('click', () => {
  onlyReview = !onlyReview;
  hubNote.textContent = '';
  updateHub();
});

document.getElementById('startBtn').addEventListener('click', () => startSession('free'));
document.getElementById('learnBtn').addEventListener('click', () => startSession('learn'));
document.getElementById('dueBtn').addEventListener('click', () => startSession('due'));
document.getElementById('sessionClose').addEventListener('click', showHub);

// Clavier : espace = révéler, 1 / 2 = noter, 1–4 = choisir, entrée = continuer
document.addEventListener('keydown', e => {
  if (view !== 'session' || e.ctrlKey || e.metaKey || e.altKey) return;
  const onButton = e.target && e.target.tagName === 'BUTTON';
  if (e.key === 'Escape') { showHub(); return; }
  if (kindNow() === 'intro') {
    if ((e.key === 'Enter' || e.key === ' ') && !onButton) { e.preventDefault(); document.getElementById('btnCont')?.click(); }
    return;
  }
  if (kindNow() === 'cards') {
    if (!revealed && (e.key === ' ' || e.key === 'Enter') && !onButton) { e.preventDefault(); revealCard(); }
    else if (revealed && (e.key === '1' || e.key === 'ArrowLeft')) rateCard(false);
    else if (revealed && (e.key === '2' || e.key === 'ArrowRight')) rateCard(true);
    return;
  }
  if (answered) {
    if ((e.key === 'Enter' || e.key === ' ') && !onButton) { e.preventDefault(); document.getElementById('btnCont')?.click(); }
    return;
  }
  const n = Number(e.key);
  if (n >= 1 && n <= 4) document.querySelectorAll('#choices .choice')[n - 1]?.click();
});

// -------------------------------------------------------------------------
// INIT
// -------------------------------------------------------------------------
loadStore();

// une autre fenêtre a enregistré des réponses : on repart d'elles, sinon la prochaine sauvegarde les effacerait
window.addEventListener('storage', e => {
  if (e.key !== STORE_KEY && e.key !== SRS_KEY) return;
  loadStore();
  if (view === 'hub' && WORDS.length) updateHub();
});
// app rouverte le lendemain : les révisions du jour et la série ont changé
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && view === 'hub' && WORDS.length) updateHub();
});

/** Charge l'index des niveaux puis le manifeste de chaque niveau. */
async function loadData() {
  const levels = (await getJson(INDEX_URL)).levels || [];
  const manifests = await Promise.all(levels.map(l => getJson(`assets/img/${l.manifest}`)));       // ensemble, pas l'un après l'autre
  if (WORDS.length) return;                           // un autre essai a déjà abouti
  LEVELS = levels;
  LEVELS.forEach((l, i) => { LEVEL_WORDS[l.id] = (manifests[i].words || []).map(w => ({ ...w, level: l.id })); });
  WORDS = Object.values(LEVEL_WORDS).flat();
  if (!LEVEL_WORDS[currentLevel]) {
    currentLevel = LEVELS.length ? LEVELS[0].id : 1;
  }
}

/** Construit les onglets de niveau. */
function buildLevelTabs() {
  const box = document.getElementById('levelTabs');
  box.innerHTML = LEVELS.map(l => `
    <button type="button" class="level-tab${l.id === currentLevel ? ' active' : ''}" data-level="${l.id}">
      HSK ${l.id}<span class="level-count">${(LEVEL_WORDS[l.id] || []).length}</span>
    </button>`).join('');
}

let ready = false;            // les mots sont chargés, l'écran est à jour
let retryTimer = 0, retryWait = 2000;
const EXAMPLES_WAIT = 4000;   // au-delà, le quiz s'ouvre sans l'ordre des leçons ni les phrases d'exemple

/** Peut être relancé pendant un essai resté bloqué : le premier qui aboutit remplit l'écran. */
async function init() {
  if (ready) return;
  clearTimeout(retryTimer);
  loadFailed = false;
  try {
    const examples = Examples.load(true);   // ordre des mots neufs et phrases d'exemple, demandés en même temps
    await loadData();
    if (ready) return;
    buildLevelTabs();                       // les niveaux n'attendent pas les phrases d'exemple
    const late = !new URLSearchParams(location.search).has('lesson') && new Promise(r => setTimeout(r, EXAMPLES_WAIT));
    await (late ? Promise.race([examples, late]) : examples);
    await focusFromUrl();
    if (ready) return;
    ready = true;
    buildLevelTabs();
    hubNote.textContent = '';
    if (view === 'hub') { buildDeck(); applyI18n(); }      // une séance déjà commencée continue telle quelle
    document.documentElement.dataset.ready = '';
    examples.then(() => { if (view === 'hub') updateHub(); });
  } catch (err) {
    if (ready || WORDS.length) return;
    console.error(err);
    loadFailed = true;
    hubNote.textContent = t().error;
    updateHub();
    clearTimeout(retryTimer);
    retryTimer = setTimeout(init, retryWait);
    retryWait = Math.min(retryWait * 2, 15000);
  }
}

/** Retour dans l'app ou réseau revenu : ce qui n'est pas arrivé est redemandé sans attendre. */
function ensureQuiz() {
  if (document.hidden) return;
  if (!ready) { retryWait = 2000; init(); }
  document.querySelectorAll('.quiz-main img').forEach(i => { if (!i.complete || !i.naturalWidth) i.src = i.src; });
}
document.addEventListener('visibilitychange', ensureQuiz);
window.addEventListener('pageshow', e => { if (e.persisted) ensureQuiz(); });
window.addEventListener('online', ensureQuiz);

document.documentElement.dataset.started = '';      // voir le script de secours de quiz.html
lang = Lang.get();
Lang.set(lang);
translatePage();                                    // tout de suite : la page ne reste pas en français pendant le chargement
updateHub();
init();
