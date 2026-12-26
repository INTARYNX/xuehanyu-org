// =========================================================================
// TON — pinyin « en phrase » (sandhi) — module partagé, testable
// -------------------------------------------------------------------------
// Mêmes règles que app.js :
//   • 3 + 3   → 2 + 3   (le premier ton 3 devient 2)
//   • 不 + 4  → bú       (2e ton) ; neutre dans « A 不 A » (是不是)
//   • 一 + 4  → yí       (2e ton) ; sinon yì (4e ton) ; neutre dans « V 一 V » (看一看)
//   • 一 reste yī quand il compte ou classe : 第一, 十一, 一月, 一楼, 星期一…
// 不 et 一 se reconnaissent au caractère, pas à la syllabe : 医院 (yī yuàn) et 衣服 (yī fu) ne changent pas.
// Le sandhi ne traverse PAS une ponctuation : « hǎo! hěn » reste hǎo hěn.
//
// Utilisable dans le navigateur (window.LessonsPinyin) et en Node
// (require('./lessons-pinyin.js')), sans build step.
// =========================================================================
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LessonsPinyin = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TONE_MARKS = {
    a: 'āáǎà', o: 'ōóǒò', e: 'ēéěè',
    i: 'īíǐì', u: 'ūúǔù', 'ü': 'ǖǘǚǜ',
  };

  /** Ton d'une syllabe (1-4), 0 si neutre. */
  function toneOf(syllable) {
    const s = (syllable || '').toLowerCase();
    for (const [base, marks] of Object.entries(TONE_MARKS)) {
      for (let tn = 1; tn <= 4; tn++) if (s.includes(marks[tn - 1])) return tn;
    }
    return 0;
  }

  /** Réaccentue une syllabe avec le ton demandé. */
  function applyTone(syllable, tone) {
    if (!syllable || tone > 4) return syllable;
    let s = syllable.toLowerCase();
    for (const [base, marks] of Object.entries(TONE_MARKS)) {
      const plain = base === 'ü' ? 'v' : base;
      for (const m of marks) s = s.split(m).join(plain);
    }
    if (!tone) return s.replace(/v/g, 'ü');            // ton neutre : aucun accent
    let idx = -1;
    if (s.includes('iu'))       idx = s.lastIndexOf('u');
    else if (s.includes('ui'))  idx = s.indexOf('i');
    else {
      for (const v of ['a', 'o', 'e']) { const i = s.indexOf(v); if (i >= 0) { idx = i; break; } }
      if (idx < 0) for (const v of ['i', 'u', 'v']) { const i = s.indexOf(v); if (i >= 0) { idx = i; break; } }
    }
    if (idx < 0) return syllable;
    const base = s[idx] === 'v' ? 'ü' : s[idx];
    const mark = TONE_MARKS[base][tone - 1];
    s = s.slice(0, idx) + mark + s.slice(idx + 1);
    return s.replace(/v/g, 'ü');
  }

  /** Forme « nue » d'une syllabe : sans diacritique, ü → v (bù → bu). */
  function base(syllable) {
    return (syllable || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ü/g, 'v');
  }

  /** Une syllabe terminée par de la ponctuation ferme le groupe de sandhi. */
  function closesGroup(syllable) {
    return /[.!?;,…:]$/.test(syllable || '');
  }

  /**
   * Le caractère de chaque syllabe (儿 accolé, « nǎr », n'a pas de syllabe à lui). null si les deux ne s'alignent pas.
   */
  function align(syllables, hanzi) {
    const chars = [...(hanzi || '')].filter(c => /[\u4e00-\u9fff]/.test(c));
    const out = [];
    let i = 0;
    for (const s of syllables) {
      out.push(chars[i++]);
      if (chars[i] === '儿' && /[a-z]{2}r$/.test(base(s).replace(/[^a-z]/g, ''))) i++;
    }
    return i === chars.length ? out : null;
  }

  /** 一 qui numérote ou classe garde son 1er ton : 第一, 十一, 星期一, 一月, 一号, 一楼, 一班. */
  const ordinal = (prev, next, last) =>
    /[第十零期周]/.test(prev || '') || last || /[月号楼班一二三四五六七八九]/.test(next || '');

  /** Tons réellement prononcés d'un groupe sans pause : `chars` = le caractère de chaque syllabe. */
  function sandhi(tones, chars) {
    const out = [...tones];
    for (let i = 0; i < tones.length; i++) {
      const next = tones[i + 1], last = i === tones.length - 1;
      const repeat = i > 0 && !last && chars[i - 1] === chars[i + 1];
      if (tones[i] === 3 && next === 3) out[i] = 2;
      if (tones[i] === 3 && next === 0 && chars[i] === chars[i + 1] && chars[i] && '走想等找'.includes(chars[i])) out[i] = 2;   // 走走 zóu zou
      if (chars[i] === '不' && tones[i] !== 0) out[i] = repeat ? 0 : (next === 4 ? 2 : 4);
      if (chars[i] === '一') {
        if (repeat) out[i] = 0;
        else if (!ordinal(chars[i - 1], chars[i + 1], last)) out[i] = chars[i + 1] === '个' || next === 4 ? 2 : 4;
      }
    }
    return out;
  }

  /** Pinyin « en phrase » : la chaîne avec les tons réellement prononcés. `hanzi` : la phrase, pour reconnaître 不 et 一. */
  function phrasePinyin(pinyin, hanzi) {
    const syllables = (pinyin || '').split(/\s+/).filter(Boolean);
    if (!syllables.length) return '';
    const tones = syllables.map(toneOf);
    // sans les caractères : la syllabe nue, faute de mieux
    const chars = align(syllables, hanzi)
      || syllables.map((s, i) => (/^bu\W*$/.test(base(s)) && tones[i] === 4 ? '不' : /^yi\W*$/.test(base(s)) && tones[i] === 1 ? '一' : ''));
    const out = [];
    let start = 0;
    syllables.forEach((s, i) => {
      if (!closesGroup(s) && i < syllables.length - 1) return;
      out.push(...sandhi(tones.slice(start, i + 1), chars.slice(start, i + 1)));
      start = i + 1;
    });
    return syllables.map((s, i) => (out[i] !== tones[i] ? applyTone(s, out[i]) : s)).join(' ');
  }

  // Les modèles des points de grammaire (« 要 + nom / verbe ») sont écrits une fois, en français.
  const PATTERN_EN = {
    'mot interrogatif': 'question word', 'réponse courte': 'short answer', 'état nouveau': 'new situation', 'sans nom': 'no noun', 'le même': 'the same',
    verbe: 'verb', nom: 'noun', lieu: 'place', ou: 'or', nombre: 'number', classificateur: 'measure word', moyen: 'vehicle', temps: 'time', sujet: 'subject',
    proche: 'relative', personne: 'person', devoir: 'must', 'durée': 'duration', chose: 'thing', phrase: 'sentence', heure: 'time', pronom: 'pronoun',
    'vêtement': 'garment', pays: 'country', 'passé': 'past', direction: 'direction', moment: 'moment', 'pièce': 'room', 'métier': 'job', adj: 'adj',
  };
  const PATTERN_RX = new RegExp(`(?<![a-zà-ÿ])(${Object.keys(PATTERN_EN).join('|')})(?![a-zà-ÿ])`, 'gi');
  const patternEn = s => s.replace(PATTERN_RX, w => PATTERN_EN[w.toLowerCase()]);

  return { toneOf, applyTone, sandhi, phrasePinyin, patternEn, TONE_MARKS };
});
