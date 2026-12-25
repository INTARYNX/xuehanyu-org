'use strict';

// ========================================================================
// I18N — every key maps to a [data-t] attribute. Values may contain HTML.
// ========================================================================
const COPY = {
  fr: {
    tagline:    'Apprendre le chinois librement',
    cta:        'Commencer à apprendre',
    ctaLessons: 'Leçons',
    ctaDict:    'Dictionnaire',
    label2:     'Fonctionnalités',
    h2:         'Ce que vous pouvez faire ici',
    label3:     'À propos',
    h3:         'Un projet signé intarynx',
    p3a:        'xuehanyu.org est développé par <a href="https://www.intarynx.com" target="_blank" rel="noopener">intarynx</a>, passionné par les langues, la calligraphie et l\'open source depuis 2006.',
    p3b:        'Le site repose sur des données libres : <a href="https://hanziwriter.org" target="_blank" rel="noopener">Hanzi Writer</a> pour les tracés, <a href="https://www.mdbg.net/chinese/dictionary?page=cc-cedict" target="_blank" rel="noopener">CC-CEDICT</a> et <a href="https://chine.in/mandarin/open/CFDICT/" target="_blank" rel="noopener">CFDICT</a> pour les dictionnaires, <a href="https://github.com/drkameleon/complete-hsk-vocabulary" target="_blank" rel="noopener">complete-hsk-vocabulary</a> pour le corpus HSK.',
    label4:     'Open source',
    h4:         'Gratuit, sans publicité, sans traçage',
    p4a:        'Le code est publié sur <a href="https://github.com/INTARYNX/xuehanyu-org" target="_blank" rel="noopener">GitHub</a> sous licence MIT. Les retours et les contributions sont les bienvenus.',
    p4b:        "Votre progression reste dans votre navigateur. Nous comptons seulement les visites, de façon anonyme, avec Umami installé sur notre propre serveur : pas de cookie, pas de profil, rien n'est transmis à des tiers. Si vous activez le rappel quotidien, le serveur garde uniquement de quoi vous l'envoyer.",
    label5:     'Vocabulaire',
    h5:         'Le vocabulaire HSK 1 à 6, niveau par niveau',
    p5:         "Chaque niveau a sa liste complète : caractères simplifiés, pinyin avec les tons, traduction française et anglaise. Ouvrez la fiche d'un mot, puis entraînez-vous à le tracer et à le prononcer.",
    words:      'mots',
    label6:     'Méthode',
    h6:         'Apprendre le chinois en ligne, pas à pas',
    s1t:        'Commencez par le HSK 1',
    s1b:        "Apprenez les 294 premiers mots par l'image, avec le quiz. L'objectif proposé est de dix mots par jour.",
    s2t:        'Écoutez et répétez',
    s2b:        'Écoutez chaque mot et chaque réplique, à vitesse lente si besoin. Le détecteur de tons compare votre voix à la courbe attendue.',
    s3t:        'Écrivez à la main',
    s3b:        "Le tracé animé montre l'ordre des traits, puis vous le reproduisez. Les leçons replacent ensuite les mots dans un dialogue, avec des exercices.",
    s4t:        'Revenez chaque jour',
    s4b:        "Le quiz vous repropose chaque mot au moment de le réviser. Un rappel facultatif vous prévient les jours où vous n'avez pas encore pratiqué.",
    label7:     'Questions fréquentes',
    h7:         'Avant de commencer',
    q1:         'Est-ce vraiment gratuit, sans publicité et sans traçage ?',
    a1:         "Oui. Il n'y a ni version payante, ni publicité, ni compte, ni cookie. Votre progression reste dans votre navigateur. Nous comptons seulement les visites, de façon anonyme, sur notre propre serveur (Umami) : aucun profil n'est créé et rien n'est transmis à des tiers.",
    q2:         'Quels niveaux HSK sont couverts ?',
    a2:         "Les niveaux 1 à 6, soit plus de 5 000 mots, avec pinyin et traduction française et anglaise. Les leçons, le quiz d'images et les fichiers audio couvrent les niveaux 1 et 2.",
    q3:         'Peut-on apprendre à écrire les caractères ?',
    a3:         "Oui. Le dictionnaire anime chaque caractère trait par trait, dans le bon ordre, et un mode d'entraînement vous le fait tracer vous-même.",
    q4:         "Qu'est-ce que le HSK ?",
    a4:         "Le HSK (Hanyu Shuiping Kaoshi) est l'examen officiel de chinois pour les non-natifs. Son programme actuel compte neuf niveaux. xuehanyu.org suit les listes de mots des six premiers, qui vous indiquent quel vocabulaire apprendre d'abord.",
    q5:         "Peut-on utiliser l'application hors ligne ?",
    a5:         "Oui, pour ce que vous avez déjà ouvert : les pages, les mots et les sons consultés restent disponibles sans connexion. Vous pouvez aussi installer l'application sur l'écran d'accueil de votre téléphone.",
    q6:         'Comment fonctionne le rappel quotidien ?',
    a6:         "Sur la page Quiz, choisissez une heure : vous recevez une notification seulement si vous n'avez pas encore pratiqué ce jour-là. Aucun compte n'est nécessaire et vous pouvez le désactiver à tout moment. Sur iPhone, il faut d'abord ajouter l'application à l'écran d'accueil.",
    shareLabel: 'Partager :',
    badge:      'un projet',
    lead:       'Des images et des animations pour retenir les 491 mots du HSK 1 et 2, des dialogues à écouter pour les employer, et un dictionnaire des six premiers niveaux.',
    demoTitle:  'Dans la leçon « Faire des courses »',
    wApple:     'pomme',
    wBuy:       'acheter',
    wDear:      'cher',
    line1:      'Cinq yuans la pièce.',
    line2:      "C'est trop cher ! Tu en as des moins chers ?",
    tryT:       "Apprenez par l'image",
    tryB:       "Chacun des 491 mots HSK 1 et 2 a son illustration ou son animation. Vous découvrez le mot, puis vous le retrouvez en image, à l'oreille et à l'écrit. Essayez :",
    tryQ:       'Quelle image correspond à ce mot ?',
    tryGo:      'Continuer avec le quiz',
    strokeT:    'Tracez les caractères',
    strokeB:    'Regardez chaque caractère se dessiner trait par trait, dans le bon ordre, puis tracez-le vous-même au doigt ou à la souris.',
    strokeGo:   'Ouvrir le dictionnaire',
    toneT:      'Travaillez les tons',
    toneB:      'Écoutez un mot, enregistrez-vous : le détecteur affiche la courbe de votre voix et la compare au ton attendu.',
    toneGo:     'Choisir un mot',
    lesT:       'Suivez un dialogue',
    lesB:       '25 dialogues HSK 1 et 20 dialogues HSK 2, écrits avec les seuls mots de leur niveau et des niveaux précédents. Chacun a son audio, sa traduction, ses points de grammaire et ses exercices.',
    lesEx:      'trop cher !',
    lesRule:    '<span lang="zh-Hans">太</span> + adjectif + <span lang="zh-Hans">了</span> : trop…',
    lesGo:      'Voir les leçons',
    seaT:       'Cherchez un mot',
    seaB:       'Par caractère, par pinyin (avec ou sans les tons) ou par sens, dans plus de 5 000 mots. La fiche donne aussi le radical, la forme traditionnelle et les classificateurs.',
    seaGo:      'Chercher',
    endT:       'Commencez par les 294 mots du HSK 1',
    endB:       'Une séance présente quelques mots nouveaux et vous les fait réviser aussitôt.',
    b1:         'Entièrement gratuit',
    b2:         'Sans publicité',
    b3:         'Sans traçage'
  },
  en: {
    tagline:    'Learn Chinese freely',
    cta:        'Start learning',
    ctaLessons: 'Lessons',
    ctaDict:    'Dictionary',
    label2:     'Features',
    h2:         'What you can do here',
    label3:     'About',
    h3:         'A project by intarynx',
    p3a:        'xuehanyu.org is built by <a href="https://www.intarynx.com" target="_blank" rel="noopener">intarynx</a>, passionate about languages, calligraphy and open source since 2006.',
    p3b:        'The site is powered by open data: <a href="https://hanziwriter.org" target="_blank" rel="noopener">Hanzi Writer</a> for stroke data, <a href="https://www.mdbg.net/chinese/dictionary?page=cc-cedict" target="_blank" rel="noopener">CC-CEDICT</a> and <a href="https://chine.in/mandarin/open/CFDICT/" target="_blank" rel="noopener">CFDICT</a> for dictionaries, <a href="https://github.com/drkameleon/complete-hsk-vocabulary" target="_blank" rel="noopener">complete-hsk-vocabulary</a> for the HSK corpus.',
    label4:     'Open source',
    h4:         'Free, no ads, no tracking',
    p4a:        'The code is published on <a href="https://github.com/INTARYNX/xuehanyu-org" target="_blank" rel="noopener">GitHub</a> under the MIT licence. Feedback and contributions are welcome.',
    p4b:        'Your progress stays in your browser. We only count visits, anonymously, with Umami installed on our own server: no cookies, no profile, nothing passed to third parties. If you turn on the daily reminder, the server keeps only what it needs to send it.',
    label5:     'Vocabulary',
    h5:         'HSK 1 to 6 vocabulary, level by level',
    p5:         "Each level has its complete list: simplified characters, pinyin with tones, French and English translations. Open a word's page, then practise writing and pronouncing it.",
    words:      'words',
    label6:     'Method',
    h6:         'Learn Chinese online, step by step',
    s1t:        'Start with HSK 1',
    s1b:        'Learn the first 294 words from pictures, with the quiz. The suggested goal is ten words a day.',
    s2t:        'Listen and repeat',
    s2b:        'Hear every word and every line, slowly if you need to. The tone detector compares your voice with the expected pitch curve.',
    s3t:        'Write by hand',
    s3b:        'The animation shows the stroke order, then you reproduce it. The lessons then put the words into a dialogue, with exercises.',
    s4t:        'Come back every day',
    s4b:        'The quiz brings each word back when it is due for review. An optional reminder tells you on days when you have not practised yet.',
    label7:     'Frequently asked questions',
    h7:         'Before you start',
    q1:         'Is it really free, with no ads and no tracking?',
    a1:         'Yes. There is no paid version, no advertising, no account and no cookie. Your progress stays in your browser. We only count visits, anonymously, on our own server (Umami): no profile is created and nothing is passed to third parties.',
    q2:         'Which HSK levels are covered?',
    a2:         'Levels 1 to 6, over 5,000 words, with pinyin and French and English translations. The lessons, the image quiz and the audio files cover levels 1 and 2.',
    q3:         'Can I learn to write the characters?',
    a3:         'Yes. The dictionary animates every character stroke by stroke, in the right order, and a practice mode has you trace it yourself.',
    q4:         'What is the HSK?',
    a4:         'The HSK (Hanyu Shuiping Kaoshi) is the official Chinese proficiency test for non-native speakers. Its current syllabus has nine levels. xuehanyu.org follows the word lists of the first six, which tell you which vocabulary to learn first.',
    q5:         'Can I use the app offline?',
    a5:         "Yes, for whatever you have already opened: the pages, words and sounds you have used stay available without a connection. You can also install the app on your phone's home screen.",
    q6:         'How does the daily reminder work?',
    a6:         'On the Quiz page, choose a time: you get a notification only if you have not practised yet that day. No account is needed and you can turn it off at any time. On iPhone, add the app to the home screen first.',
    shareLabel: 'Share:',
    badge:      'a project by',
    lead:       'Pictures and animations to remember the 491 words of HSK 1 and 2, dialogues to hear them in use, and a dictionary of the first six levels.',
    demoTitle:  'From the lesson “Going shopping”',
    wApple:     'apple',
    wBuy:       'to buy',
    wDear:      'expensive',
    line1:      'Five yuan each.',
    line2:      "That's too expensive! Do you have cheaper ones?",
    tryT:       'Learn from pictures',
    tryB:       'Each of the 491 HSK 1 and 2 words has its illustration or animation. You meet the word, then recall it from its picture, by ear and in writing. Try it:',
    tryQ:       'Which picture matches this word?',
    tryGo:      'Continue with the quiz',
    strokeT:    'Write the characters',
    strokeB:    'Watch each character being drawn stroke by stroke, in the right order, then trace it yourself with a finger or the mouse.',
    strokeGo:   'Open the dictionary',
    toneT:      'Practise the tones',
    toneB:      'Listen to a word and record yourself: the detector shows the curve of your voice and compares it with the expected tone.',
    toneGo:     'Pick a word',
    lesT:       'Follow a dialogue',
    lesB:       '25 HSK 1 and 20 HSK 2 dialogues, written only with words of their level and the levels before. Each has audio, a translation, grammar points and exercises.',
    lesEx:      'too expensive!',
    lesRule:    '<span lang="zh-Hans">太</span> + adjective + <span lang="zh-Hans">了</span>: too…',
    lesGo:      'See the lessons',
    seaT:       'Look up a word',
    seaB:       'By character, pinyin (with or without tones) or meaning, across more than 5,000 words. The word card also gives the radical, traditional form and classifiers.',
    seaGo:      'Search',
    endT:       'Start with the 294 words of HSK 1',
    endB:       'A session introduces a few new words and has you review them straight away.',
    b1:         'Completely free',
    b2:         'No ads',
    b3:         'No tracking'
  }
};

// Titre et description de l'onglet ; ceux du français sont dans index.html.
const HEAD = {
  fr: { title: document.title, desc: document.querySelector('meta[name="description"]').content },
  en: {
    title: 'xuehanyu — learn Chinese freely',
    desc: 'Learn Chinese completely free, with no ads and no tracking: over 5,000 HSK 1 to 6 words, pictures, stroke order, dialogues with audio. No account.'
  }
};

function applyLang(l) {
  const t = COPY[l];
  if (!t) return;
  document.title = HEAD[l].title;
  document.querySelector('meta[name="description"]').content = HEAD[l].desc;
  Lang.set(l);
  // Generic: fill every [data-t] node from the dictionary. No hardcoded ids.
  document.querySelectorAll('[data-t]').forEach(el => {
    const val = t[el.dataset.t];
    if (val !== undefined) el.innerHTML = val;
  });
  document.querySelectorAll('[data-n]').forEach(el => {
    el.textContent = el.dataset.n.replace(/^(\d)(\d{3})$/, l === 'en' ? '$1,$2' : '$1\u00a0$2');
  });
  document.querySelectorAll('#langToggle button').forEach(b => {
    b.classList.toggle('active', b.dataset.lang === l);
    b.setAttribute('aria-pressed', String(b.dataset.lang === l));
  });
}

document.getElementById('langToggle').addEventListener('click', e => {
  const btn = e.target.closest('button');
  if (!btn) return;
  if (urlLang) {                       // le choix du visiteur l'emporte sur ?lang=
    history.replaceState(null, '', location.pathname + location.hash);
    document.querySelector('link[rel="canonical"]').href = 'https://www.xuehanyu.org/';
  }
  applyLang(btn.dataset.lang);
});

// ?lang=en : l'adresse anglaise déclarée en hreflang. Elle est sa propre page canonique.
const asked = new URLSearchParams(location.search).get('lang');
const urlLang = asked === 'fr' || asked === 'en' ? asked : null;
if (urlLang === 'en') document.querySelector('link[rel="canonical"]').href = 'https://www.xuehanyu.org/?lang=en';
applyLang(urlLang || Lang.get());

const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ========================================================================
// EXEMPLES DE L'ACCUEIL
// ========================================================================
/** Appelle fn(true) quand `el` entre à l'écran, fn(false) quand il en sort. */
const watch = (el, fn) => new IntersectionObserver(es => fn(es[es.length - 1].isIntersecting)).observe(el);

// Les scènes des mots. Hors de l'écran, le canvas est masqué : scenes.js ne le dessine plus.
if (typeof Scenes !== 'undefined') {
  Scenes.mount(document.querySelector('.words'));
  document.querySelectorAll('.words canvas').forEach(cv => watch(cv.parentElement, on => { cv.style.display = on ? '' : 'none'; }));
}

// Une réplique de leçon, avec son enregistrement.
document.querySelectorAll('.play').forEach(b => b.addEventListener('click', async () => {
  if (typeof Speech === 'undefined' || !Speech.speak) return;
  document.querySelectorAll('.play.on').forEach(o => o.classList.remove('on'));
  b.classList.add('on');
  await Speech.speak(b.dataset.zh, { src: b.dataset.src });
  b.classList.remove('on');
}));

// Une question du quiz.
document.querySelector('.try-pics').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const en = document.documentElement.lang === 'en', ok = b.dataset.ok === '1';
  document.querySelectorAll('.try-pics button').forEach(o => o.classList.remove('good', 'bad'));
  b.classList.add(ok ? 'good' : 'bad');
  const word = `<b lang="zh-Hans">${b.dataset.zh}</b> (${b.dataset.py})`, sense = en ? b.dataset.enW : b.dataset.frW;
  document.getElementById('tryOut').innerHTML = ok
    ? (en ? `Correct: ${word} is ${sense}.` : `Exact : ${word}, c'est ${sense}.`)
    : (en ? `This one is ${word}, ${sense}. Try again.` : `Ici, c'est ${word}, ${sense}. Essayez encore.`);
});

// 学汉语 tracé trait par trait, un caractère après l'autre. Sans Hanzi Writer, le caractère imprimé reste en place.
(() => {
  const box = document.getElementById('strokeGrid');
  if (typeof HanziWriter === 'undefined') return;
  const word = ['学', '汉', '语'];
  let i = 0, visible = false, busy = false, writer = null;
  const pause = ms => new Promise(r => setTimeout(r, ms));
  async function run() {
    if (busy) return;
    busy = true;
    while (visible) {
      await writer.animateCharacter();
      await pause(1600);
      if (!visible) break;
      i = (i + 1) % word.length;
      await writer.setCharacter(word[i]);
    }
    busy = false;
  }
  const start = () => {
    const size = box.clientWidth;
    writer = HanziWriter.create(box, word[0], {
      width: size, height: size, padding: size * 0.08, strokeColor: '#1a1310', outlineColor: '#e3d2a8',
      charDataLoader: (char, done, fail) => {               // les traits sont sur le site : aucun appel à un tiers
        fetch(`/strokes/${char.codePointAt(0).toString(16)}.json`).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(done, fail);
      },
      showCharacter: STILL, showOutline: true, delayBetweenStrokes: 220,
      onLoadCharDataSuccess: () => { box.firstChild.nodeType === 3 && box.firstChild.remove(); },
      onLoadCharDataError: () => { box.textContent = word[0]; visible = false; }
    });
  };
  watch(box, on => {
    visible = on;
    if (on && !writer) start();
    if (on && !STILL) run().catch(() => { busy = false; });
  });
})();
