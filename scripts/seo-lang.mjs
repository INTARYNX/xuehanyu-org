// Les deux langues des pages statiques : chaque page française a une jumelle anglaise sous en/, à une adresse anglaise.
//   enUrl(url)              l'adresse anglaise d'une adresse française du site
//   localize(html, lang)    un gabarit qui porte les deux langues (data-en…, .tr-fr / .tr-en) -> une page dans une seule langue
//   englishApp(ROOT, file)  la version anglaise d'une page de l'app (index, app, quiz, lessons), tirée de la page française
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const SITE = 'https://www.xuehanyu.org';
export const APP_PAGES = ['index.html', 'app.html', 'quiz.html', 'lessons.html'];

const unesc = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** « Hachi: A Dog's Tale » -> « hachi-a-dogs-tale » */
export const slugify = s => s.normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ------------------------------------------------------------------ adresses
const FIXED = { '/': '/en/', '/textes/': '/en/texts/', '/films/': '/en/films/', '/dialogues/': '/en/dialogues/', '/grammaire/': '/en/grammar/' };
for (const f of APP_PAGES.slice(1)) FIXED[`/${f}`] = `/en/${f}`;
const named = new Map(), taken = new Set();
/** Textes, films, dialogues, grammaire : l'adresse anglaise vient du titre anglais. */
export function nameEn(url, en) {
  if (taken.has(en)) throw new Error(`deux pages anglaises à la même adresse : ${en}`);
  taken.add(en);
  named.set(url, en);
}
export function enUrl(url) {
  const [, path, rest] = url.match(/^([^?#]*)(.*)$/);
  const en = FIXED[path] || named.get(path)
    || (/^\/mot\//.test(path) && path.replace('/mot/', '/en/word/')) || (/^\/vocabulaire-hsk-\d\.html$/.test(path) && path.replace(/^\/vocabulaire-hsk-(\d)/, '/en/hsk-$1-vocabulary'));
  if (!en) throw new Error(`pas d'adresse anglaise pour ${url}`);
  return en + rest;
}
/** Les liens d'un morceau de page vers les pages du site, dans la langue voulue. */
export const localLinks = (html, lang) => (lang === 'fr' ? html : html.replace(/(<a [^>]*?href=")(\/[^"]*)"/g, (_, a, u) => `${a}${enUrl(u)}"`));

// ------------------------------------------------------------------ gabarits
/** Fin de l'élément `tag` dont le contenu commence en `from` : [début de la balise fermante, sa fin]. */
function endOf(html, tag, from) {
  const rx = new RegExp(`<(/?)${tag}(?=[\\s>])[^>]*>`, 'g');
  rx.lastIndex = from;
  for (let m, depth = 1; (m = rx.exec(html));) {
    depth += m[1] ? -1 : 1;
    if (!depth) return [m.index, rx.lastIndex];
  }
  throw new Error(`<${tag}> non fermé : ${html.slice(from, from + 80)}`);
}
/** Parcourt les balises ouvrantes ; `fn(tag, attrs, inner)` rend null (rien à changer) ou { attrs, inner?, drop? }. */
function walk(html, fn) {
  const rx = /<([a-z]\w*)((?:\s[^<>]*)?)>/g;
  let out = '', pos = 0;
  for (let m; (m = rx.exec(html));) {
    const r = fn(m[1], m[2], () => { const [a] = endOf(html, m[1], rx.lastIndex); return html.slice(rx.lastIndex, a); });
    if (!r) continue;
    out += html.slice(pos, m.index);
    if (r.drop) pos = endOf(html, m[1], rx.lastIndex)[1];
    else {
      out += `<${m[1]}${r.attrs}>`;
      pos = rx.lastIndex;
      if (r.inner !== undefined) { out += r.inner; pos = endOf(html, m[1], rx.lastIndex)[0]; }
    }
    rx.lastIndex = pos;
  }
  return out + html.slice(pos);
}

export function localize(html, lang) {
  return walk(html, (tag, attrs) => {
    const only = (attrs.match(/class="[^"]*\btr-(fr|en)\b/) || attrs.match(/ data-only="(fr|en)"/) || [])[1];
    if (only && only !== lang) return { drop: true };
    if (!/ data-(en|only)/.test(attrs)) return null;
    const en = {};
    let clean = attrs.replace(/ data-only="\w+"/, '').replace(/ data-en(-html|-label)?="([^"]*)"/g, (_, k, v) => { en[k || ''] = v; return ''; });
    if (lang === 'fr') return { attrs: clean };
    if (en['-label'] !== undefined) clean = clean.replace(/ aria-label="[^"]*"/, () => ` aria-label="${en['-label']}"`);
    return { attrs: clean, inner: en[''] ?? (en['-html'] === undefined ? undefined : unesc(en['-html'])) };
  });
}

// ------------------------------------------------------------------ pages de l'app
/** L'objet `name` d'un script de l'app : les textes de l'interface y sont écrits dans les deux langues. */
function objectOf(js, name) {
  const m = js.match(new RegExp(`^const ${name} = (\\{[\\s\\S]*?^\\});?$`, 'm'));
  if (!m) throw new Error(`const ${name} introuvable`);
  return new Function(`return (${m[1]})`)();
}
/** Textes que le script de la page remplit au chargement : l'anglais est déjà là en attendant. */
const FILLED = {
  'app.html': { tout: 'all', 'caractère': 'character', sens: 'meaning' },
  'quiz.html': {
    Apprendre: 'Learn', 'Réviser maintenant': 'Review now', 'À revoir seulement': 'To review only', Commencer: 'Start', 'Rappel quotidien': 'Daily reminder',
    'Heure du rappel': 'Reminder time', "Installer l'app": 'Install the app', 'Activer le rappel': 'Turn on the reminder', 'Illustrations et animations créées pour ce projet': 'Illustrations and animations made for this project',
  },
  'lessons.html': { 'Dialogues restreints au vocabulaire HSK 1': 'Dialogues restricted to HSK 1 vocabulary' },
};
/**
 * La page anglaise porte l'anglais dans son HTML, et le français en data-fr… : le sélecteur FR / EN reste immédiat (lang.js).
 */
export function englishApp(ROOT, file) {
  const read = f => readFileSync(join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
  const script = { 'index.html': 'index.js', 'app.html': 'app.js', 'quiz.html': 'quiz.js', 'lessons.html': 'lessons.js' }[file];
  const T = objectOf(read(script), file === 'index.html' ? 'COPY' : 'I18N').en;
  const ATTR = { '-label': 'aria-label', '-content': 'content', '-href': 'href' };
  let html = walk(read(file), (tag, attrs, inner) => {
    const key = (attrs.match(/ data-(?:t|i18n)="(\w+)"/) || [])[1];
    if (key) {
      if (typeof T[key] !== 'string') { if (file === 'index.html') throw new Error(`${script} : « ${key} » sans anglais`); return null; }
      return { attrs, inner: file === 'index.html' ? T[key] : esc(T[key]) };
    }
    const n = (attrs.match(/ data-n="(\d+)"/) || [])[1];
    if (n) return { attrs, inner: n.replace(/^(\d)(\d{3})$/, '$1,$2') };
    if (!/ data-en(-html|-label|-content|-href)?="/.test(attrs)) return null;
    let out = attrs, text;
    for (const [, k = '', v] of attrs.matchAll(/ data-en(-html|-label|-content|-href)?="([^"]*)"/g)) {
      if (ATTR[k]) {
        const rx = new RegExp(`( ${ATTR[k]}=")([^"]*)"`);
        out = out.replace(rx, (_, a, fr) => `${a}${v}" data-fr${k}="${fr}"`);
      } else {
        out += ` data-fr${k}="${k ? esc(inner()) : inner()}"`;
        text = k ? unesc(v) : v;
      }
    }
    return { attrs: out, inner: text };
  });
  const own = file === 'index.html' ? '' : file;
  const swap = (a, b) => { if (!html.includes(a)) throw new Error(`${file} : ${a} introuvable`); html = html.replace(a, () => b); };
  swap('<html lang="fr">', '<html lang="en">');
  swap(`<link rel="canonical" href="${SITE}/${own}">`, `<link rel="canonical" href="${SITE}/en/${own}">`);
  swap(`<meta property="og:url" content="${SITE}/${own}">`, `<meta property="og:url" content="${SITE}/en/${own}">`);
  swap('<meta property="og:locale" content="fr_FR">', '<meta property="og:locale" content="en_GB">');
  swap('<meta property="og:locale:alternate" content="en_GB">', '<meta property="og:locale:alternate" content="fr_FR">');
  html = html.replace(/(data-lang="fr") class="active"( aria-pressed=")?(true)?/, (_, a, b) => a + (b ? `${b}false` : '')).replace(/(data-lang="en")( aria-pressed=")?(false)?/, (_, a, b) => `${a} class="active"${b ? `${b}true` : ''}`);
  for (const [fr, en] of Object.entries(FILLED[file] || {})) swap(`>${fr}<`, `>${en}<`);
  if (file !== 'index.html') html = html.replaceAll('Audio : <a', 'Audio: <a');
  if (T.search) html = html.replace(/ placeholder="[^"]*"/, ` placeholder="${esc(T.search)}"`);
  if (file === 'index.html') {
    html = html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/, (_, a, json, b) => {
      const ld = JSON.parse(json), [app, faq] = ld['@graph'];
      const desc = html.match(/<meta name="description"[^>]* content="([^"]*)"/)[1];
      Object.assign(app, { url: `${SITE}/en/`, description: unesc(desc), headline: T.tagline });
      faq.inLanguage = 'en';
      const plain = s => unesc(s.replace(/<[^>]+>/g, ''));
      if (faq.mainEntity.length !== Object.keys(T).filter(k => /^q\d$/.test(k)).length) throw new Error('FAQ : la page et index.js ne disent pas la même chose');
      faq.mainEntity.forEach((q, i) => { q.name = plain(T[`q${i + 1}`]); q.acceptedAnswer.text = plain(T[`a${i + 1}`]); });
      return `${a}\n${JSON.stringify(ld, null, 2).replace(/</g, '\\u003c')}\n${b}`;
    });
  }
  return html;
}
