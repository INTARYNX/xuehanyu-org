// =========================================================================
// DICT-SEARCH — chercher un mot : caractère, pinyin (avec ou sans accents, espaces ou chiffres de ton), sens.
// Logique pure, testée dans tests/dict-search.test.mjs.
// =========================================================================
const DictSearch = (() => {
  const TONES = { '\u0304': '1', '\u0301': '2', '\u030c': '3', '\u0300': '4' };
  /** « Médecin » -> « medecin » : minuscules, sans accents. */
  const plain = s => String(s || '').toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  /** Pinyin sans ton ni séparateur (ü -> v) : « nǐ hǎo », « ni hao », « ni3hao3 » -> « nihao ». */
  const bare = s => plain(String(s || '').toLowerCase().replace(/ü|u\u0308|u:/g, 'v').replace(/[ǖǘǚǜ]/g, 'v')).replace(/[\s'’·-]+/g, '').replace(/[1-5]/g, '');

  /** Avec les tons en chiffres : « nǐ hǎo » -> « ni3hao3 ». */
  const toned = s => String(s || '').toLowerCase().trim().split(/[\s'’·-]+/).map(syl => {
    let tone = '';
    const letters = syl.replace(/ü/g, 'v').normalize('NFD')
      .replace(/[\u0304\u0301\u030c\u0300]/g, m => { tone = TONES[m]; return ''; }).replace(/u\u0308/g, 'v');
    return letters + tone;
  }).join('');
  const hasDigit = q => /[1-4]/.test(q);
  const hasAccent = q => /[\u0304\u0301\u030c\u0300]/.test(q.normalize('NFD'));

  /** Chaque lettre avec son ton, sans séparateur : [['l',''],['v','4'],['s',''],['e','4']]. */
  const letters = s => {
    const out = [];
    for (const c of String(s || '').toLowerCase().replace(/[\s'’·-]+/g, '').normalize('NFD')) {
      if (TONES[c]) out[out.length - 1][1] = TONES[c];
      else if (c === '\u0308') out[out.length - 1][0] = 'v';
      else out.push([c, '']);
    }
    return out;
  };
  /** « lüsè » trouve lǜ sè : un ton tapé doit être juste, un ton oublié n'exclut rien. */
  const accentMatch = (q, p) => q.length <= p.length && q.every(([c, tone], i) => c === p[i][0] && (!tone || tone === p[i][1]));

  /** Prépare un mot une fois pour toutes. */
  function key(item) {
    const senses = [item.fr, item.en].flatMap(s => plain(s).split(';')).map(s => s.trim()).filter(Boolean);
    return { bare: bare(item.pinyin), toned: toned(item.pinyin), letters: letters(item.pinyin), senses };
  }

  /** Rang d'un mot pour la recherche : 0 = exactement ça, plus grand = plus lointain, -1 = rien à voir. */
  function rank(item, q, filter = 'all') {
    const query = q.trim();
    if (!query) return 0;
    const k = (item._key ??= key(item));
    const found = [];
    if (/[\u3400-\u9fff]/.test(query)) {
      if (filter !== 'all' && filter !== 'char') return -1;
      return item.char === query ? 0 : item.char.startsWith(query) ? 2 : item.char.includes(query) ? 3 : -1;
    }
    if (filter === 'all' || filter === 'pinyin') {
      const b = bare(query);
      if (b) {
        if (hasDigit(query)) {
          const t = toned(query);
          if (k.toned === t) found.push(0); else if (k.toned.startsWith(t)) found.push(2);
        } else if (hasAccent(query)) {
          const l = letters(query);
          if (accentMatch(l, k.letters)) found.push(l.length === k.letters.length ? 0 : 2);
        } else if (k.bare === b) found.push(1);
        else if (b.length > 1 && k.bare.startsWith(b)) found.push(4);
        else if (filter === 'pinyin' && k.bare.includes(b)) found.push(7);
      }
    }
    if (filter === 'all' || filter === 'meaning') {
      const m = plain(query);
      for (const s of k.senses) {
        const core = s.replace(/^(to |the |a |an |le |la |les |l'|un |une |des |se |s')/, '').replace(/\s*\(.*?\)/g, '').trim();
        if (s === m || core === m) found.push(1);
        else if (core.startsWith(m + ' ')) found.push(3);
        else if (new RegExp(`(^|[^a-z])${m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`).test(s)) found.push(5);
        else if (m.length > 2 && core.startsWith(m)) found.push(5);
        else if (m.length > 3 && s.includes(m)) found.push(8);
      }
    }
    return found.length ? Math.min(...found) : -1;
  }

  /** Les mots qui répondent à la recherche, du plus proche au plus lointain ; à rang égal, le niveau le plus bas puis le plus courant. */
  function search(items, q, filter) {
    return items.map((item, i) => [item, rank(item, q, filter), i]).filter(x => x[1] >= 0)
      .sort((a, b) => a[1] - b[1] || (a[0].level || 0) - (b[0].level || 0) || (a[0].frequency ?? 1e9) - (b[0].frequency ?? 1e9) || a[2] - b[2])
      .map(x => x[0]);
  }
  /** Le plus simple des deux mots : niveau le plus bas, puis le plus courant. */
  const best = (a, b) => (a && ((a.level || 0) - (b.level || 0) || (a.frequency ?? 1e9) - (b.frequency ?? 1e9)) <= 0 ? a : b);

  /**
   * Rien ne répond à 你好 ou « nihao » : ce ne sont pas des entrées, mais deux mots à la suite. Rend les mots
   * qui composent la recherche ([] si elle ne se découpe pas). En pinyin, seulement avec des mots HSK 1-2 :
   * plus loin, n'importe quel mot français finirait par se découper.
   */
  function parts(items, q, filter = 'all') {
    if (filter === 'meaning') return [];
    const byKey = new Map();
    const hanzi = /[\u3400-\u9fff]/.test(q);
    if (hanzi ? filter === 'pinyin' : filter === 'char') return [];
    const text = hanzi ? q.replace(/[^\u3400-\u9fff]/g, '') : bare(q);
    for (const item of items) {
      if (!hanzi && !(item.level <= 2)) continue;
      const k = hanzi ? item.char : (item._key ??= key(item)).bare;
      if (k) byKey.set(k, best(byKey.get(k), item));
    }
    // le moins de morceaux possible : reach[i] = la meilleure coupe des i premiers signes
    const reach = [[]];
    for (let i = 1; i <= text.length; i++) {
      for (let j = Math.max(0, i - 12); j < i; j++) {
        const item = reach[j] && byKey.get(text.slice(j, i));
        if (item && (!reach[i] || reach[j].length + 1 < reach[i].length)) reach[i] = [...reach[j], item];
      }
    }
    const found = reach[text.length] || [];
    return found.length > 1 ? [...new Set(found)] : [];
  }
  return { plain, bare, toned, rank, search, parts };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = DictSearch;
