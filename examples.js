// =========================================================================
// EXAMPLES — les phrases des leçons HSK 1-2, rangées par mot.
// Le quiz (phrase d'exemple, ordre des mots neufs) et la fiche d'un mot s'en servent : une seule lecture,
// des phrases qui n'emploient que le vocabulaire du niveau, chacune avec son enregistrement.
// =========================================================================
const Examples = (() => {
  const LEVELS = [1, 2];
  const byWord = new Map();        // mot -> répliques qui l'emploient, la meilleure d'abord
  const order = new Map();         // mot -> rang de sa première apparition dans les leçons
  const lessons = new Map();       // leçon -> { title, level, words } : ses mots, dans l'ordre du dialogue
  let loading = null;

  /** Range les répliques d'un niveau. */
  function index(level, list) {
    for (const l of list) lessons.set(l.id, { title: l.title, level, words: [...new Set(l.exchanges.flatMap(e => e.words))] });
    for (const l of list) l.exchanges.forEach((e, i) => {
      const ex = { ...e, level, lesson: l.id, title: l.title, src: `audio/l/${l.id}-${i}.mp3` };
      for (const w of new Set(e.words)) {
        if (!order.has(w)) order.set(w, order.size);
        if (!byWord.has(w)) byWord.set(w, []);
        byWord.get(w).push(ex);
      }
    });
  }

  /** La plus courte phrase du niveau le plus bas passe devant ; « 好。 » n'apprend rien, elle passe derrière. */
  const score = ex => ex.level * 1000 + (ex.words.length < 3 ? 500 : 0) + ex.hanzi.length;
  function sort() { for (const list of byWord.values()) list.sort((a, b) => score(a) - score(b)); }

  /**
   * Charge les leçons une seule fois. Sans réseau ni cache, tout reste vide (l'exemple est un plus) et le prochain appel
   * réessaie. `again` : ne pas attendre un essai en cours, peut-être bloqué ; le premier qui aboutit l'emporte.
   */
  const loaded = new Set();        // niveaux déjà rangés
  function load(again = false) {
    if (loading && !again) return loading;
    const mine = loading = Promise.all(LEVELS.filter(n => !loaded.has(n)).map(async n => {
      try { return [n, (await getJson(`lessons/hsk${n}.json`)).lessons]; } catch { return null; }
    })).then(sets => {
      for (const set of sets) if (set && !loaded.has(set[0])) { loaded.add(set[0]); index(...set); }
      sort();
      if (loaded.size < LEVELS.length && loading === mine) loading = null;
    });
    return mine;
  }

  const best = w => (byWord.get(w) || [])[0] || null;

  /** Jusqu'à n phrases de leçons différentes. */
  function list(w, n = 3) {
    const out = [], seen = new Set();
    for (const ex of byWord.get(w) || []) {
      if (seen.has(ex.lesson) || (ex.words.length < 3 && out.length)) continue;
      seen.add(ex.lesson);
      out.push(ex);
      if (out.length === n) break;
    }
    return out;
  }

  /** Position du mot dans la phrase (par le découpage en mots : 大 ne s'allume pas dans 大学). */
  function locate(ex, w) {
    let target = ex.words.slice(0, ex.words.indexOf(w)).join('').length;
    for (let i = 0; i < ex.hanzi.length; i++) {
      if (!/[\u4e00-\u9fff]/.test(ex.hanzi[i])) continue;
      if (target-- === 0) return i;
    }
    return 0;
  }

  /** Le bouton « phrase d'exemple » : un clic la lit (voir bind). */
  function html(ex, w, lang) {
    const e = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const i = locate(ex, w);
    const pinyin = typeof LessonsPinyin !== 'undefined' ? LessonsPinyin.phrasePinyin(ex.pinyin, ex.hanzi) : ex.pinyin;
    return `<button type="button" class="q-example" data-src="${e(ex.src)}" data-text="${e(ex.hanzi)}">
      <i class="fa-solid fa-volume-high" aria-hidden="true"></i>
      <span><span class="ex-hanzi" lang="zh-Hans">${e(ex.hanzi.slice(0, i))}<mark>${e(w)}</mark>${e(ex.hanzi.slice(i + w.length))}</span>
      <span class="ex-pinyin">${e(pinyin)}</span><span class="ex-tr">${e(ex[lang])}</span></span>
    </button>`;
  }
  function bind(root) {
    root.querySelectorAll('.q-example').forEach(b =>
      b.addEventListener('click', () => Speech.speak(b.dataset.text, { src: b.dataset.src })));
  }

  return { load, index, sort, best, list, locate, order, lessons, html, bind };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Examples;
