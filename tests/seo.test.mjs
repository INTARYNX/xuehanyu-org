/**
 * tests/seo.test.mjs — Pages générées par scripts/build-seo.mjs : textes/, films/, dialogues/, grammaire/, mot/, vocabulaire-hsk-N.html
 * ------------------------------------------------------------------------
 * Ces pages sont ignorées par git : les tests sont sautés tant que `node scripts/build-seo.mjs` n'a pas tourné.
 * Lancer :  node --test tests/seo.test.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const read = f => readFileSync(join(ROOT, f), 'utf8');
const json = f => JSON.parse(read(f).replace(/^\ufeff/, ''));
const list = d => (existsSync(join(ROOT, d)) ? readdirSync(join(ROOT, d)).filter(f => f.endsWith('.html')).map(f => `${d}/${f}`) : []);

const reading = ['textes', 'films', 'dialogues', 'grammaire', 'en/texts', 'en/films', 'en/dialogues', 'en/grammar'].flatMap(list);
const lists = [1, 2, 3, 4, 5, 6].flatMap(n => [`vocabulaire-hsk-${n}.html`, `en/hsk-${n}-vocabulary.html`]).filter(f => existsSync(join(ROOT, f)));
const mots = [...list('mot'), ...list('en/word')];
const APP = ['index.html', 'app.html', 'quiz.html', 'lessons.html'], app = [...APP, ...APP.map(f => `en/${f}`).filter(f => existsSync(join(ROOT, f)))];
const skip = reading.length && mots.length ? false : 'pages non générées : node scripts/build-seo.mjs';
const all = [...reading, ...lists, ...mots];
const html = new Map(all.map(f => [f, read(f)]));
const texts = [1, 2].flatMap(n => (existsSync(join(ROOT, `texts/hsk${n}.json`)) ? json(`texts/hsk${n}.json`).texts.map(t => ({ ...t, level: n, page: `textes/${t.id}.html` })) : []))
  .concat(existsSync(join(ROOT, 'texts/films.json')) ? json('texts/films.json').texts.map(t => ({ ...t, page: `films/${t.id.replace(/^film-/, '')}.html` })) : []);

/** Le fichier servi pour une adresse du site. */
function target(href) {
  const p = decodeURIComponent(href.replace(/^https:\/\/www\.xuehanyu\.org/, '').replace(/[?#].*$/, ''));
  const f = join(ROOT, p);
  return existsSync(f) && statSync(f).isDirectory() ? join(f, 'index.html') : f;
}
const one = (s, rx) => (s.match(rx) || [])[1];

test('every internal link, script, stylesheet and image resolves to a file', { skip }, () => {
  const known = new Map(), bad = [];
  for (const [f, s] of [...html, ...app.map(f => [f, read(f)])]) for (const m of s.matchAll(/[\s](?:href|src)="([^"]+)"/g)) {
    let u = m[1].replace(/&amp;/g, '&');
    if (/^(https?:|mailto:|#|data:)/.test(u) && !u.startsWith('https://www.xuehanyu.org')) continue;
    if (!u.startsWith('/') && !u.startsWith('http')) u = '/' + u;
    if (!known.has(u)) known.set(u, existsSync(target(u)));
    if (!known.get(u)) bad.push(`${f} -> ${u}`);
  }
  assert.deepEqual(bad.slice(0, 10), []);
});

test('titles, descriptions and canonicals are unique', { skip }, () => {
  const pages = [...html, ...app.map(f => [f, read(f)])];
  for (const [what, rx] of [['title', /<title[^>]*>([^<]+)/], ['description', /name="description"[^>]* content="([^"]+)/], ['canonical', /rel="canonical" href="([^"]+)/]]) {
    const seen = new Map(), dup = [];
    for (const [f, s] of pages) { const v = one(s, rx); assert.ok(v, `${f}: ${what} missing`); if (seen.has(v)) dup.push(`${f} = ${seen.get(v)}`); seen.set(v, f); }
    assert.deepEqual(dup.slice(0, 10), [], what);
  }
});

test('one h1, one valid JSON-LD block with a breadcrumb, no third-party resource', { skip }, () => {
  for (const [f, s] of html) {
    assert.equal((s.match(/<h1[ >]/g) || []).length, 1, `${f}: h1`);
    const blocks = [...s.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    assert.equal(blocks.length, 1, `${f}: JSON-LD`);
    const crumbs = JSON.parse(blocks[0][1])['@graph'].find(x => x['@type'] === 'BreadcrumbList');
    for (const c of crumbs.itemListElement) assert.ok(existsSync(target(c.item)), `${f}: breadcrumb ${c.item}`);
    for (const m of s.matchAll(/<(?:script|link|img)[^>]+(?:src|href)="(https?:[^"]+)"/g)) assert.match(m[1], /^https:\/\/(www\.xuehanyu\.org|analytics\.mintaka\.cc)\//, f);
  }
});

test('every page is in the sitemap, and the sitemap lists only existing pages', { skip }, () => {
  const locs = [...read('sitemap-mots.xml').matchAll(/<loc>([^<]+)/g)].map(m => m[1]);
  assert.equal(new Set(locs).size, locs.length);
  for (const l of locs) assert.ok(existsSync(target(l)), l);
  const inMap = new Set(locs);
  for (const [f, s] of html) assert.ok(inMap.has(one(s, /rel="canonical" href="([^"]+)/)), `${f} absent du sitemap`);
});

test('every page has its twin in the other language, linked both ways, and speaks one language only', { skip }, () => {
  const all = new Map([...html, ...app.map(f => [f, read(f)])]), bad = [];
  const byUrl = new Map([...all].map(([f, s]) => [one(s, /rel="canonical" href="([^"]+)/), f]));
  for (const [f, s] of all) {
    const lang = f.startsWith('en/') ? 'en' : 'fr', alt = Object.fromEntries([...s.matchAll(/rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map(m => [m[1], m[2]]));
    const twin = all.get(byUrl.get(alt[lang === 'en' ? 'fr' : 'en']));
    if (one(s, /<html lang="(\w+)"/) !== lang || alt[lang] !== one(s, /rel="canonical" href="([^"]+)/) || alt['x-default'] !== alt.en || !twin) { bad.push(`${f}: hreflang`); continue; }
    for (const a of Object.values(alt)) if (!twin.includes(`href="${a}"`)) bad.push(`${f}: twin does not link back`);
    // les liens restent dans la langue de la page (sauf le sélecteur FR / EN)
    for (const m of s.matchAll(/<a (?![^>]*data-lang=)[^>]*?(?<!-)href="(\/[^"]*)"/g)) if (m[1].startsWith('/en/') !== (lang === 'en')) bad.push(`${f} -> ${m[1]}`);
    if (!app.includes(f) && / data-(en|only)/.test(s)) bad.push(`${f}: template attribute left`);
  }
  assert.deepEqual(bad.slice(0, 10), []);
});

test('no French is left in the English pages', { skip }, () => {
  const bad = [], fr = /[«»œç]|\b(les|des|mots|avec|une|dans|sont|cette|sens|voir|verbe|lieu|leçons?|dictionnaire|traduction|écouter|réponse)\b/i   /* des mots qui n'existent pas en anglais */;
  for (const [f, s] of [...html, ...app.map(x => [x, read(x)])]) {
    if (!f.startsWith('en/')) continue;
    const clean = s.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<(\w+)[^>]* class="(?:py|seo-pinyin|ex-py|read-py|line-py|rule-py|from)"[^>]*>[^<]*/g, '').replace(/ (?:rel="(?:prev|next)"|data-[\w-]+="[^"]*")/g, '').replace(/ (?:href|src|class|id|name|property|lang)="[^"]*"/g, '');
    const text = [clean.replace(/<[^>]+>/g, '\n'), ...[...clean.matchAll(/ (?:aria-label|alt|title|placeholder|content)="([^"]*)"/g)].map(m => m[1])].join('\n');
    for (const l of text.split('\n')) if (fr.test(l) && !/^(Français|CFDICT)$/.test(l.trim())) bad.push(`${f}: ${l.trim().slice(0, 90)}`);
  }
  assert.deepEqual([...new Set(bad)].slice(0, 25), []);
});

test('Chinese is always marked lang="zh-Hans" (or zh-Hant)', { skip }, () => {
  for (const f of [...reading, ...lists]) {
    const body = html.get(f).replace(/^[\s\S]*<body/, '').replace(/<script[\s\S]*?<\/script>/g, '');
    let depth = 0, zh = 0;
    for (const m of body.matchAll(/<(\/?)(\w+)([^>]*)>|([^<]+)/g)) {
      if (m[4]) { if (!zh) assert.doesNotMatch(m[4], /[\u4e00-\u9fff]/, `${f}: ${m[4].slice(0, 40)}`); continue; }
      if (/^(meta|link|br|img|hr|input|path|circle)$/.test(m[2])) continue;
      if (m[1]) { if (depth === zh) zh = 0; depth--; } else { depth++; if (!zh && /lang="zh-/.test(m[3])) zh = depth; }
    }
  }
});

test('texts use only the words of their level, and each has its page', { skip: skip || (!texts.length && 'pas encore de textes') }, () => {
  const words = n => json(`data/hsk${n}.json`).map(w => w.simplified);
  const allowed = { 1: new Set(words(1)), 2: new Set([...words(1), ...words(2)]) };
  for (const t of texts) {
    const page = html.get(t.page);
    assert.ok(page, `${t.page} absent`);
    assert.ok(page.includes(`href="/quiz.html?text=${t.id}"`), `${t.page}: lien vers le quiz du texte`);
    const english = html.get(one(page, /hreflang="en" href="https:\/\/www\.xuehanyu\.org\/([^"]+)/));
    assert.ok(english.includes(`href="/en/quiz.html?text=${t.id}"`) && t.paragraphs.flat().every(l => english.includes(l.hanzi)), `${t.page}: page anglaise`);
    const lines = [t.title, ...t.paragraphs.flat(), ...t.questions.flatMap(q => [q.q, q.a])];
    for (const s of lines) {
      for (const w of s.words) assert.ok(allowed[t.level].has(w), `${t.id}: « ${w} » hors du HSK ${t.level}`);
      assert.ok(page.includes(s.hanzi), `${t.id}: « ${s.hanzi} » absent de la page`);
    }
  }
});

test('every sentence button names an existing recording', { skip }, () => {
  const bad = [];
  for (const f of reading) for (const m of html.get(f).matchAll(/data-src="(audio\/(\w+)\/[^"?]+)/g)) {
    if (!existsSync(join(ROOT, m[1]))) bad.push(`${f}: ${m[1]}`);
  }
  assert.deepEqual([...new Set(bad)].slice(0, 10), []);
});

test('film pages name the film, warn about the ending, and show no rating or poster', { skip: skip || (!texts.some(t => t.film) && 'pas de films') }, () => {
  const index = html.get('films/index.html');
  for (const t of texts.filter(x => x.film)) {
    const s = html.get(t.page), ld = JSON.parse(one(s, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/))['@graph'];
    const movie = ld.find(x => x['@type'] === 'LearningResource').about;
    assert.equal(movie['@type'], 'Movie');
    assert.equal(movie.name, t.film.fr);
    assert.equal(movie.datePublished, String(t.film.year));
    assert.equal(movie.director.map(d => d.name).join(', '), t.film.director);
    assert.doesNotMatch(JSON.stringify(ld), /Review|Rating/i);
    assert.match(s, /raconte aussi la fin/);
    assert.match(s, /ni au film ni à ses ayants droit/);
    assert.ok(s.includes(t.film.zh) && s.includes(t.film.pinyin), t.page);
    assert.ok(index.includes(`href="/${t.page}"`), t.page);
    for (const m of s.matchAll(/<img[^>]+src="([^"]+)"/g)) assert.match(m[1], /^\/(assets\/img\/hsk[12]\/|favicon|icon|assets\/(icons?|logo))/, t.page);
  }
});
