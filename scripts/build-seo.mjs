// Génère les pages statiques indexables par les moteurs de recherche :
//   mot/<pinyin>-<codepoints>.html   une page par mot (5 000+), contenu en dur dans le HTML
//   vocabulaire-hsk-<n>.html         la liste complète d'un niveau
//   textes/ films/ dialogues/ grammaire/    les pages de lecture HSK 1-2 (voir seo-corpus.mjs)
//   sitemap-mots.xml                 toutes ces URLs, datées du dernier changement de contenu
// Sans cela, le dictionnaire n'est qu'une coquille JavaScript : un moteur ne voit aucun mot.
// Les fichiers générés sont ignorés par git ; deploy.ps1 relance ce script avant chaque envoi.
//
//   node scripts/build-seo.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { buildCorpus } from './seo-corpus.mjs';

const { WORD_FIXES, reviewedSenses } = createRequire(import.meta.url)('../word-fixes.js');   // HSK 1-2 : pinyin et sens relus
const { FR_TYPOS } = createRequire(import.meta.url)('../fr-typos.js');
const { WORD_READINGS } = createRequire(import.meta.url)('../word-readings.js');                    // HSK 3-6 : idem

const Scenes = createRequire(import.meta.url)('../scenes.js');
const Examples = createRequire(import.meta.url)('../examples.js');
const LessonsPinyin = createRequire(import.meta.url)('../lessons-pinyin.js');

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const SITE = 'https://www.xuehanyu.org';
const LEVELS = [1, 2, 3, 4, 5, 6];
const TODAY = new Date().toISOString().slice(0, 10);
// Même paramètre de version que les pages de l'app : un nouveau déploiement contourne le cache de Cloudflare.
const V = (readFileSync(join(ROOT, 'quiz.html'), 'utf8').match(/style\.css\?v=(\w+)/) || [])[1] || TODAY.replace(/-/g, '');

const POS = {
  v: 'verbe', n: 'nom', vn: 'nom verbal', m: 'nombre', t: 'temps', b: 'attribut', r: 'pronom',
  a: 'adjectif', d: 'adverbe', p: 'préposition', c: 'conjonction', u: 'particule',
  e: 'exclamation', q: 'classificateur', s: 'lieu', f: 'direction', o: 'onomatopée',
  y: 'particule modale', k: 'suffixe', an: 'adjectif nominal', g: 'morphème', qt: 'classificateur de durée', nr: 'nom de personne', ad: 'adverbe adjectival', nz: 'nom propre', cc: 'conjonction', qv: 'classificateur verbal', tg: 'morphème de temps', mq: 'numéral-classificateur', ns: 'nom de lieu', l: 'expression figée', z: 'verbe d’état', h: 'préfixe', Mg: 'morphème numérique', nt: 'nom d’organisation',
};

const esc = v => String(v ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Texte échappé dont les passages chinois portent lang="zh-Hans" (sinon le navigateur mélange glyphes japonais et chinois). */
const CJK = /[\u2e80-\u303f\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]+/g;
/** Espace insécable de la typographie française : ni « : » ni « ! » en début de ligne, ni guillemet seul en fin de ligne. */
const frSpaces = v => String(v ?? '').replace(/« /g, '«\u00a0').replace(/ ([»:;!?])/g, '\u00a0$1');
const zh = v => esc(frSpaces(v)).replace(CJK, m => `<span lang="zh-Hans">${m}</span>`);
const nb = n => String(n).replace(/(\d)(?=(\d{3})+$)/g, '$1\u00a0');           // 1547 -> « 1 547 »
const fixFr = s => Object.entries(FR_TYPOS).reduce((o, [a, b]) => o.split(a).join(b), s);

/** « nǐ hǎo » -> « ni3-hao3 » : ASCII, une syllabe par segment. */
function numbered(pinyin) {
  return pinyin.trim().split(/[\s']+/).map(syl => {
    let tone = '';
    const letters = syl.normalize('NFD').replace(/[̀-̄̌]/g, m => {
      tone = { '̄': '1', '́': '2', '̌': '3', '̀': '4' }[m] || tone;
      return '';
    }).toLowerCase().replace(/ü|ü/g, 'v').replace(/[^a-z]/g, '');
    return letters + tone;
  }).filter(Boolean).join('-');
}
const hex = s => [...s].map(c => c.codePointAt(0).toString(16)).join('-');

function load() {
  const words = [];
  const used = new Set();
  for (const level of LEVELS) {
    const raw = JSON.parse(readFileSync(join(ROOT, 'data', `hsk${level}.json`), 'utf8').replace(/^﻿/, ''));
    for (const e of raw) {
      let slug = `${numbered(e.pinyin) || 'mot'}-${hex(e.simplified)}`;
      for (let i = 2; used.has(slug); i++) slug = `${numbered(e.pinyin)}-${hex(e.simplified)}-${i}`;
      used.add(slug);             // l'adresse vient du pinyin amont : elle ne change pas quand on corrige l'affichage
      const fix = WORD_FIXES[e.simplified] || WORD_READINGS[e.simplified];
      const senses = (reviewed, v) => { const s = reviewedSenses(reviewed || '', v); return s.length ? s : [v].flat().filter(Boolean); };
      words.push({
        level, slug, char: e.simplified, trad: e.traditional, radical: e.radical, pinyin: fix ? fix[0] : e.pinyin.replace(/ r(?= |$)/g, 'r'),
        pos: e.pos || [], classifiers: e.classifiers || [],
        fr: senses(fix && fix[1], e.french).map(fixFr),
        en: senses(fix && fix[2], e.english),
      });
    }
  }
  return words;
}

// HSK 1-2 : l'illustration (ou la scène animée) du mot et une phrase des leçons.
const json = file => JSON.parse(readFileSync(join(ROOT, file), 'utf8'));
const pictures = new Map();
for (const level of [1, 2]) {
  Examples.index(level, json(`lessons/hsk${level}.json`).lessons);
  for (const w of json(`assets/img/hsk${level}/manifest.json`).words) {
    const file = w.image && `assets/img/hsk${level}/${w.image}`;
    if (file && existsSync(join(ROOT, file))) pictures.set(`${level} ${w.char}`, { file });
    else if (Scenes.has(w.char)) pictures.set(`${level} ${w.char}`, { scene: true });
  }
}
Examples.sort();

function exampleHtml(w) {
  const ex = w.level <= 2 && Examples.best(w.char);
  if (!ex) return '';
  const i = Examples.locate(ex, w.char);
  return `      <h2>Exemple</h2>
      <figure class="seo-example">
        <p class="ex-zh" lang="zh-Hans">${esc(ex.hanzi.slice(0, i))}<mark>${esc(w.char)}</mark>${esc(ex.hanzi.slice(i + w.char.length))}</p>
        <p class="ex-py">${esc(LessonsPinyin.phrasePinyin(ex.pinyin, ex.hanzi))}</p>
        <p>${zh(ex.fr)}</p>
        <p lang="en">${zh(ex.en)}</p>
        <figcaption><span>Leçon HSK ${ex.level} « ${esc(ex.title.fr)} »</span> <a href="/lessons.html">Voir les leçons</a></figcaption>
      </figure>
`;
}

const short = (arr, n) => arr.slice(0, n).join(' ; ');

// Les moteurs coupent les titres à ~580 px (≈ 58 caractères latins, un idéogramme compte double) et les
// descriptions à ~155 caractères : on raccourcit nous-mêmes plutôt que de laisser un « … » arbitraire.
const width = s => [...s].reduce((n, c) => n + (c.codePointAt(0) > 0x2e80 ? 2 : 1), 0);
function fit(text, max, measure = s => s.length) {
  if (measure(text) <= max) return text;
  const words = text.split(' ');
  while (words.length > 1 && measure(words.join(' ') + '…') > max) words.pop();
  return words.join(' ').replace(/[ ;,:—-]+$/, '') + '…';
}
const BRAND = ' | xuehanyu';
const titleOf = base => (width(base + BRAND) <= 58 ? base + BRAND : fit(base, 58, width));
const wordUrl = w => `/mot/${w.slug}.html`;
const deepLink = w => `/app.html?w=${encodeURIComponent(w.char)}&l=${w.level}`;

const FOOTER = [['/textes/', 'Textes', 'Texts'], ['/films/', 'Films', 'Films'], ['/dialogues/', 'Dialogues', 'Dialogues'], ['/grammaire/', 'Grammaire', 'Grammar'], ['/vocabulaire-hsk-1.html', 'Vocabulaire HSK 1', 'HSK 1 vocabulary'], ['/vocabulaire-hsk-2.html', 'Vocabulaire HSK 2', 'HSK 2 vocabulary']]
  .filter(([u]) => existsSync(join(ROOT, 'texts', { '/textes/': 'hsk1.json', '/films/': 'films.json' }[u] || '')));

/** `titleEn` : la page existe aussi en anglais ; elle reçoit le sélecteur FR / EN (lang.js, seo.js). */
function shell({ title, desc, canonical, body, jsonld, extraHead = '', base = false, titleEn = '' }) {
  const L = (en, attr = 'data-en') => (titleEn ? ` ${attr}="${esc(en)}"` : '');
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
${base ? '<base href="/">\n' : ''}<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${SITE}${canonical}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="xuehanyu">
<meta property="og:url" content="${SITE}${canonical}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:locale" content="fr_FR">
<meta property="og:image" content="${SITE}/xuehanyu.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="theme-color" content="#fffbf2">
${extraHead}<link rel="stylesheet" href="/fonts/manrope.css?v=${V}">
<link rel="stylesheet" href="/style.css?v=${V}">
<link rel="stylesheet" href="/seo.css?v=${V}">
<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>
<script defer src="https://analytics.mintaka.cc/script.js" data-website-id="c0e37aec-f56b-4e80-b592-3365e058f635" data-domains="www.xuehanyu.org" data-do-not-track="true"></script>
</head>
<body class="seo-body">
<div id="paper-bg" aria-hidden="true"></div>
<div class="app">
  <header class="topbar">
    <a class="brand" href="/" aria-label="xuehanyu.org"><span class="zh" lang="zh-Hans">学汉语</span><span class="brand-name sr-only">xuehanyu.org</span></a>${titleEn ? `
    <div class="header-right">
      <div class="lang-switch" role="group" aria-label="Langue" data-en-label="Language">
        <button type="button" data-lang="fr" class="active" aria-pressed="true" aria-label="Français" lang="fr">FR</button>
        <button type="button" data-lang="en" aria-pressed="false" aria-label="English" lang="en">EN</button>
      </div>
    </div>` : ''}
  </header>
  <nav class="site-nav" aria-label="Navigation">
    <a href="/"><i class="fa-solid fa-house"></i><span${L('Home')}>Accueil</span></a>
    <a href="/app.html"><i class="fa-solid fa-book-open"></i><span${L('Dictionary')}>Dictionnaire</span></a>
    <a href="/quiz.html"><i class="fa-solid fa-images"></i><span${L('Image quiz')}>Quiz d'images</span></a>
    <a href="/lessons.html"><i class="fa-solid fa-comments"></i><span${L('Lessons')}>Leçons</span></a>
  </nav>
  <main class="seo-main"${L(titleEn, 'data-title-en')}>
${body}
  </main>
  <footer class="seo-footer">
    <nav aria-label="Lire et réviser"${L('Read and review', 'data-en-label')}>${FOOTER.map(([u, t, en]) => `<a href="${u}"${L(en)}>${t}</a>`).join(' ')}</nav>
    <p${L('Completely free · no ads · no tracking')}>Entièrement gratuit · sans publicité · sans traçage</p>
    ${titleEn ? '<span data-en="Data:">Données</span>' : 'Données'} <a href="https://www.mdbg.net/chinese/dictionary?page=cc-cedict" rel="noopener">CC-CEDICT</a> ${titleEn ? '<span data-en="and">et</span>' : 'et'}
    <a href="https://chine.in/mandarin/open/CFDICT/" rel="noopener">CFDICT</a> (CC BY-SA) ·
    <a href="/">xuehanyu.org</a>
  </footer>
</div>
<link rel="stylesheet" href="/vendor/fontawesome/all.min.css?v=${V}">
</body>
</html>
`;
}

function wordPage(w, i, list) {
  const prev = list[i - 1], next = list[i + 1];
  const meaning = short(w.fr, 3) || short(w.en, 3);
  const head = `${w.char} (${w.pinyin})`;
  const suffix = ` — chinois HSK ${w.level}`;
  const senses = w.fr.length ? w.fr : w.en;
  const base = n => `${head} : ${short(senses, n)}${suffix}`;
  // deux sens et la marque si tout tient, sinon un seul sens, sinon sans la marque, sinon le premier sens raccourci
  const title = [base(2) + BRAND, base(1) + BRAND, base(2), base(1)].find(t => width(t) <= 58)
    || `${head} : ${fit(senses[0] || '', Math.max(58 - width(`${head} : ${suffix}`), 12))}${suffix}`;
  const tail = ` Mot chinois HSK ${w.level} : prononciation, sens en français et en anglais, ordre des traits.`;
  const gloss = fit(meaning, 152 - head.length - tail.length);
  const desc = `${head} : ${gloss}${/[.…!?]$/.test(gloss) ? '' : '.'}${tail}`;
  const canonical = wordUrl(w);
  const badges = [`<span class="level-badge">HSK ${w.level}</span>`]
    .concat(w.pos.map(p => `<span class="pos-badge">${esc(POS[p] || p)}</span>`)).join(' ');
  const facts = [
    w.trad && w.trad !== w.char ? ['Caractères traditionnels', `<span lang="zh-Hant">${esc(w.trad)}</span>`] : null,
    w.radical ? ['Radical', `<span lang="zh-Hans">${esc(w.radical)}</span>`] : null,
    w.classifiers.length ? ['Classificateurs', w.classifiers.map(c => `<span lang="zh-Hans">${esc(typeof c === 'string' ? c : c.simplified || '')}</span>`).join(', ')] : null,
  ].filter(Boolean);
  const pic = pictures.get(`${w.level} ${w.char}`);
  const picture = !pic ? '' : `\n        ${pic.scene ? Scenes.html(w.char, 'seo-picture')
    : `<img class="seo-picture" src="/${pic.file}?v=${V}" width="512" height="512" alt="${esc(w.fr[0] || w.en[0])}">`}`;
  const extraHead = pic && pic.scene ? `<script defer src="/scenes-kit.js?v=${V}"></script>
<script defer src="/scenes.js?v=${V}"></script>
<script>addEventListener('DOMContentLoaded', () => Scenes.mount(document));</script>
` : '';
  const body = `    <nav class="crumbs" aria-label="Fil d'Ariane"><a href="/">Accueil</a> › <a href="/vocabulaire-hsk-${w.level}.html">Vocabulaire HSK ${w.level}</a> › <span lang="zh-Hans">${esc(w.char)}</span></nav>
    <article class="card seo-word">
      <div class="seo-head">
        <div>
          <h1><span class="seo-hanzi" lang="zh-Hans">${esc(w.char)}</span> <span class="seo-pinyin">${esc(w.pinyin)}</span></h1>
          <p class="seo-badges">${badges}</p>
        </div>${picture}
      </div>
      <h2>Signification en français</h2>
      <ul>${w.fr.map(m => `<li>${zh(m)}</li>`).join('') || '<li>—</li>'}</ul>
      <h2>Meaning in English</h2>
      <ul lang="en">${w.en.map(m => `<li>${zh(m)}</li>`).join('') || '<li>—</li>'}</ul>
${exampleHtml(w)}${facts.length ? `      <dl class="seo-facts">${facts.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>\n` : ''}      <p><a class="btn primary" href="${deepLink(w)}">Voir le tracé et s'entraîner</a></p>
${corpus.wordLinks(w)}    </article>
    <nav class="seo-pager" aria-label="Mots voisins">
      ${prev ? `<a href="${wordUrl(prev)}" rel="prev">← <span lang="zh-Hans">${esc(prev.char)}</span> ${esc(prev.pinyin)}</a>` : '<span></span>'}
      <a href="/vocabulaire-hsk-${w.level}.html">Tout le HSK ${w.level}</a>
      ${next ? `<a href="${wordUrl(next)}" rel="next"><span lang="zh-Hans">${esc(next.char)}</span> ${esc(next.pinyin)} →</a>` : '<span></span>'}
    </nav>`;
  const jsonld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'DefinedTerm', name: w.char, alternateName: w.pinyin,
        description: meaning, url: SITE + canonical,
        inDefinedTermSet: { '@type': 'DefinedTermSet', inLanguage: 'zh-Hans', name: `Vocabulaire HSK ${w.level}`, url: `${SITE}/vocabulaire-hsk-${w.level}.html` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Accueil', item: SITE + '/' },
          { '@type': 'ListItem', position: 2, name: `Vocabulaire HSK ${w.level}`, item: `${SITE}/vocabulaire-hsk-${w.level}.html` },
          { '@type': 'ListItem', position: 3, name: w.char, item: SITE + canonical },
        ],
      },
    ],
  };
  return shell({ title, desc, canonical, body, jsonld, extraHead });
}

function levelPage(level, words) {
  const title = titleOf(`Vocabulaire HSK ${level} : ${nb(words.length)} mots chinois avec pinyin`);
  const desc = `Liste complète du vocabulaire HSK ${level} : ${nb(words.length)} mots chinois avec pinyin, sens en français et en anglais, et une fiche par mot.`;
  const canonical = `/vocabulaire-hsk-${level}.html`;
  const rows = words.map(w => `<tr><th scope="row" lang="zh-Hans"><a href="${wordUrl(w)}">${esc(w.char)}</a></th><td class="py">${esc(w.pinyin)}</td><td>${zh(short(w.fr, 3) || '—')}</td><td lang="en">${zh(short(w.en, 2) || '—')}</td></tr>`).join('\n');
  const others = LEVELS.filter(l => l !== level).map(l => `<a href="/vocabulaire-hsk-${l}.html">HSK ${l}</a>`).join(' ');
  const body = `    <nav class="crumbs" aria-label="Fil d'Ariane"><a href="/">Accueil</a> › Vocabulaire HSK ${level}</nav>
    <article class="card">
      <h1>Vocabulaire chinois HSK ${level}</h1>
      <p>${nb(words.length)} mots du niveau HSK ${level}, avec le pinyin et la traduction en français et en anglais. Touchez un mot pour sa fiche, puis ouvrez le dictionnaire pour voir l'ordre des traits.</p>
      <p class="seo-levels"><span>Autres niveaux :</span> ${others}</p>
      <div class="seo-table-wrap"><table class="seo-table">
        <thead><tr><th scope="col">Mot</th><th scope="col">Pinyin</th><th scope="col">Français</th><th scope="col">English</th></tr></thead>
        <tbody>
${rows}
        </tbody>
      </table></div>
    </article>${corpus.levelLinks(level)}`;
  const jsonld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'CollectionPage', name: `Vocabulaire HSK ${level}`, url: SITE + canonical, inLanguage: 'fr', description: desc },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Accueil', item: SITE + '/' },
          { '@type': 'ListItem', position: 2, name: `Vocabulaire HSK ${level}`, item: SITE + canonical },
        ],
      },
    ],
  };
  return shell({ title, desc, canonical, body, jsonld });
}

// ------------------------------------------------------------------ main
const words = load();
const corpus = buildCorpus({ ROOT, SITE, V, esc, zh, nb, fit, width, short, shell, words, wordUrl, pictures });

// Date d'une page = dernier changement de son contenu : si le HTML (hors ?v=) est celui de la génération précédente,
// la date du sitemap précédent est gardée. Sur une copie neuve, tout porte la date du jour.
const oldMap = existsSync(join(ROOT, 'sitemap-mots.xml')) ? readFileSync(join(ROOT, 'sitemap-mots.xml'), 'utf8') : '';
const oldDates = new Map([...oldMap.matchAll(/<loc>([^<]+)<\/loc><lastmod>([^<]+)/g)].map(m => [m[1], m[2]]));
const plain = html => html.replace(/\?v=\w+/g, '');
const DIRS = ['mot', 'textes', 'films', 'dialogues', 'grammaire'];
for (const d of DIRS) mkdirSync(join(ROOT, d), { recursive: true });
const urls = [], written = new Set();
function put(url, html, priority) {
  const rel = url.slice(1) + (url.endsWith('/') ? 'index.html' : ''), file = join(ROOT, rel);
  const old = existsSync(file) ? readFileSync(file, 'utf8') : null;
  if (old !== html) writeFileSync(file, html);
  const date = old !== null && plain(old) === plain(html) ? oldDates.get(SITE + url) : null;
  urls.push({ loc: url, priority, date: date || TODAY });
  written.add(rel);
}

for (const level of LEVELS) put(`/vocabulaire-hsk-${level}.html`, levelPage(level, words.filter(w => w.level === level)), '0.8');
for (const p of corpus.pages) put(p.url, p.html, p.priority);
for (const level of LEVELS) words.filter(w => w.level === level).forEach((w, i, list) => put(wordUrl(w), wordPage(w, i, list), level <= 2 ? '0.6' : '0.5'));
for (const d of DIRS) for (const f of readdirSync(join(ROOT, d))) if (!written.has(`${d}/${f}`)) rmSync(join(ROOT, d, f), { recursive: true });

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${SITE}${u.loc}</loc><lastmod>${u.date}</lastmod><priority>${u.priority}</priority></url>`).join('\n')}
</urlset>
`;
writeFileSync(join(ROOT, 'sitemap-mots.xml'), sitemap);
const n = corpus.counts;
console.log(`${words.length} pages de mots, ${LEVELS.length} pages de niveau, ${n.textes} textes, ${n.films} films, ${n.dialogues} dialogues, ${n.grammaire} pages de grammaire, ${urls.length} URLs dans sitemap-mots.xml`);
