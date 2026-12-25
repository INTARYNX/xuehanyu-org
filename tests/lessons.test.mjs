/**
 * tests/lessons.test.mjs — Tests des leçons de conversation HSK 1 et HSK 2
 * ------------------------------------------------------------------------
 * 1. Intégrité des données : schéma, unicité, traductions, pinyin
 * 2. LA CONTRAINTE CENTRALE : chaque réplique ne doit s'écrire qu'avec des
 *    mots permis (segmentation par appariement maximal) :
 *    HSK 1 : le vocabulaire HSK 1 ; HSK 2 : HSK 1 + HSK 2.
 *    « 你好 » est valide : il se découpe en 你 + 好, tous deux dans la liste.
 *
 * Lancement :  node --test tests/lessons.test.mjs
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import path from 'node:path';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(import.meta.url);
const Pinyin = require(path.join(ROOT, 'lessons-pinyin.js'));
const read = f => JSON.parse(readFileSync(path.join(ROOT, 'lessons', f), 'utf8'));
const OWN = { 1: read('hsk1-vocab.json').words, 2: read('hsk2-vocab.json').words };      // les mots de chaque niveau
const LEVELS = [
  { level: 1, lessons: read('hsk1.json'), VOCAB: OWN[1], size: 294, unusable: ['们', '生'] },   // 们, 生 : jamais seuls
  { level: 2, lessons: read('hsk2.json'), VOCAB: { ...OWN[1], ...OWN[2] }, size: 197, unusable: [] },
];
const PUNCT = '。！？，、…：；·';

/** Appariement maximal : découpe la phrase en mots du vocabulaire permis. */
function segment(hanzi, VOCAB) {
  const out = [];
  let i = 0;
  while (i < hanzi.length) {
    if (PUNCT.includes(hanzi[i])) { out.push({ punct: hanzi[i] }); i++; continue; }
    if (hanzi.startsWith('有时间', i)) { out.push({ w: '有' }); i++; continue; }      // 有 + 时间, pas 有时 + 间 (comme build_lessons.py)
    let hit = null;
    for (let n = Math.min(4, hanzi.length - i); n > 0; n--) {
      if (VOCAB[hanzi.slice(i, i + n)]) { hit = hanzi.slice(i, i + n); break; }
    }
    if (!hit) return null;
    out.push({ w: hit });
    i += hit.length;
  }
  return out;
}

for (const { level, lessons, VOCAB, size, unusable } of LEVELS) {

// ---------------------------------------------------------------------------
// 1. Intégrité des données
// ---------------------------------------------------------------------------
test(`HSK ${level} — leçons : structure et unicité`, () => {
  assert.ok(lessons.lessons.length > 0, 'aucune leçon');
  const ids = new Set();
  for (const l of lessons.lessons) {
    assert.ok(l.id, 'leçon sans id');
    assert.ok(!ids.has(l.id), `id dupliqué : ${l.id}`);
    ids.add(l.id);
    assert.ok(l.title && l.title.fr && l.title.en, `titre incomplet : ${l.id}`);
    assert.ok(l.level === level, `niveau inattendu : ${l.id}`);
    assert.ok(l.exchanges.length >= 4, `leçon trop courte : ${l.id}`);
  }
});

test(`HSK ${level} — chaque réplique a un pinyin et les deux traductions`, () => {
  for (const l of lessons.lessons) {
    for (const e of l.exchanges) {
      assert.ok(e.hanzi && e.hanzi.length > 1, `hanzi vide : ${l.id}`);
      assert.ok(e.pinyin && e.pinyin.trim(), `pinyin vide : ${e.hanzi}`);
      assert.ok(e.fr && e.fr.trim(), `traduction FR vide : ${e.hanzi}`);
      assert.ok(e.en && e.en.trim(), `traduction EN vide : ${e.hanzi}`);
      assert.ok(e.who === 'A' || e.who === 'B', `locuteur invalide : ${e.hanzi}`);
    }
  }
});

test(`HSK ${level} — le pinyin ne contient que de la ponctuation ASCII et des syllabes`, () => {
  for (const l of lessons.lessons) {
    for (const e of l.exchanges) {
      assert.ok(!/[一-鿿]/.test(e.pinyin), `hanzi dans le pinyin : ${e.hanzi}`);
      assert.ok(!/[。！？，]/.test(e.pinyin), `ponctuation chinoise dans le pinyin : ${e.pinyin}`);
    }
  }
});

// ---------------------------------------------------------------------------
// 2. LA CONTRAINTE : vocabulaire HSK 1 uniquement
// ---------------------------------------------------------------------------
test(`HSK ${level} — CHAQUE RÉPLIQUE n'emploie que des mots permis (HSK 1 ; ou HSK 1 + 2)`, () => {
  const failures = [];
  for (const l of lessons.lessons) {
    for (const e of l.exchanges) {
      const tokens = segment(e.hanzi, VOCAB);
      if (tokens === null) {
        failures.push(`${l.id} : « ${e.hanzi} » — mot hors vocabulaire permis`);
        continue;
      }
      for (const tk of tokens) {
        if (tk.w && !VOCAB[tk.w]) {
          failures.push(`${l.id} : « ${e.hanzi} » — « ${tk.w} » absent du vocabulaire permis`);
        }
      }
    }
  }
  assert.equal(failures.length, 0, failures.join('\n'));
});

test(`HSK ${level} — les mots affichés (puces) correspondent à la segmentation`, () => {
  for (const l of lessons.lessons) {
    for (const e of l.exchanges) {
      const tokens = segment(e.hanzi, VOCAB);
      assert.ok(tokens, `segmentation impossible : ${e.hanzi}`);
      const expected = tokens.filter(tk => tk.w).map(tk => tk.w);
      assert.deepEqual(e.words, expected, `puces désynchronisées : ${e.hanzi}`);
    }
  }
});

test(`HSK ${level} — le vocabulaire publié couvre les mots utilisés`, () => {
  const used = new Set(lessons.lessons.flatMap(l => l.exchanges.flatMap(e => e.words)));
  for (const w of used) {
    assert.ok(VOCAB[w], `mot utilisé absent du fichier vocabulaire : ${w}`);
    assert.ok(VOCAB[w].p, `pinyin manquant dans le vocabulaire : ${w}`);
  }
  assert.ok(used.size > 50, `vocabulaire suspiciously réduit : ${used.size} mots`);
});

test(`HSK ${level} — le vocabulaire publié est celui du niveau, au complet`, () => {
  assert.equal(Object.keys(OWN[level]).length, size);
  for (const [w, v] of Object.entries(OWN[level])) {
    assert.ok(v.p, `pinyin vide : ${w}`);
    assert.ok(typeof v.fr === 'string' && typeof v.en === 'string', `sens manquant : ${w}`);
  }
});

test(`HSK ${level} — chaque réplique a un pinyin « en phrase » sans syllabe vide`, () => {
  for (const l of lessons.lessons) {
    for (const e of l.exchanges) {
      const p = Pinyin.phrasePinyin(e.pinyin, e.hanzi);
      assert.ok(p.trim(), `pinyin vide : ${e.hanzi}`);
      assert.ok(!/\s{2,}/.test(p), `espaces multiples : ${e.hanzi}`);
      assert.ok(p.split(/\s+/).length === e.pinyin.split(/\s+/).length,
        `nombre de syllabes modifié : ${e.hanzi}`);
    }
  }
});

// ---------------------------------------------------------------------------
// 4. INTÉGRITÉ DU TEXTE ET COUVERTURE
// ---------------------------------------------------------------------------
test(`HSK ${level} — aucun caractère corrompu (U+FFFD) dans les leçons`, () => {
  for (const l of lessons.lessons) {
    for (const e of l.exchanges) {
      assert.ok(!e.hanzi.includes('�'), `caractère corrompu : ${e.hanzi}`);
      assert.ok(!e.fr.includes('�'), `caractère corrompu (FR) : ${e.fr}`);
      assert.ok(!e.en.includes('�'), `caractère corrompu (EN) : ${e.en}`);
      assert.ok(!e.pinyin.includes('�'), `caractère corrompu (pinyin) : ${e.pinyin}`);
    }
  }
});

test(`HSK ${level} — les leçons emploient tous les mots du niveau`, () => {
  const used = new Set(lessons.lessons.flatMap(l => l.exchanges.flatMap(e => e.words)));
  for (const w of Object.keys(OWN[level])) {
    if (unusable.includes(w)) continue;
    assert.ok(used.has(w), `mot HSK ${level} jamais utilisé : ${w}`);
  }
});

// ---------------------------------------------------------------------------
// 5. REGISTRE ET GLOSSES
// ---------------------------------------------------------------------------
// Les dialogues entre inconnus (commerce, rue, téléphone, médecin…) disent 您 ou s'adressent à un inconnu : « vous ». Les autres : « tu ».
const VOUS = new Set(['restaurant', 'shopping', 'street', 'phone', 'numbers-money', 'people', 'h2-doctor', 'h2-directions']);

test(`HSK ${level} — un seul registre par dialogue, le même en chinois et en français`, () => {
  const singular = /(^|[^\p{L}])(tu|toi|ton|ta|tes|te|t['’])(?![\p{L}])/iu;
  const formal = /(^|[^\p{L}])(vous|votre|vos|prenez|donnez|regardez|parlez|écoutez|attendez|cherchez|allez|venez|faites|dites)(?![\p{L}])/iu;
// Seule exception : l'étudiante dit 您 à son professeur, qui lui dit 你.
  for (const l of lessons.lessons.filter(l => l.id !== 'presentation')) {
    for (const e of l.exchanges) {
      if (VOUS.has(l.id)) assert.ok(!singular.test(e.fr), `${l.id} : « tu » dans un dialogue au « vous » : « ${e.fr} »`);
      else {
        assert.ok(!e.hanzi.includes('您'), `${l.id} : 您 dans un dialogue au « tu » : ${e.hanzi}`);
        if (!e.hanzi.includes('你们')) assert.ok(!formal.test(e.fr), `${l.id} : « vous » dans « ${e.fr} »`);
      }
    }
  }
});

test(`HSK ${level} — les sens FR/EN ne sont pas découpés caractère par caractère`, () => {
  // Régression : "; ".join("papa") produit "p; a; p; a".
  for (const [w, v] of Object.entries(VOCAB)) {
    for (const field of ['fr', 'en']) {
      const parts = v[field].split(';');
      if (parts.length < 2) continue;
      // Signature exacte du bug : tous les fragments font un seul caractère.
      const allSingle = parts.every(p => p.length <= 1);
      assert.ok(
        !allSingle,
        `${w} : sens ${field} découpé en caractères (« ${v[field]} »)`
      );
    }
  }
});

test(`HSK ${level} — chaque échange a une traduction FR et EN non vide`, () => {
  for (const l of lessons.lessons) {
    for (const e of l.exchanges) {
      assert.ok(e.fr.trim().length > 0, `${l.id} : FR vide`);
      assert.ok(e.en.trim().length > 0, `${l.id} : EN vide`);
      assert.ok(e.fr.trim() !== e.en.trim() || e.hanzi.length <= 3,
        `${l.id} : FR et EN identiques sur une phrase longue`);
    }
  }
});
}

// ---------------------------------------------------------------------------
// 3. SANDHI — le pinyin affiché doit être le pinyin « en phrase »
// ---------------------------------------------------------------------------
test('sandhi : 3+3 → 2+3, 不+4 → bú, 一 → yí / yì', () => {
  const cas = [
    ['hěn hǎo.',        'hén hǎo.',        '3+3 → 2+3'],
    ['wǒ hěn hǎo.',    'wó hén hǎo.',    'trois 3e tons : les deux premiers deviennent 2e'],
    ['wǒ xiǎng hē shuǐ.', 'wó xiǎng hē shuǐ.', 'seule la paire 我想 est concernée'],
    ['bù yào mǐ fàn.',  'bú yào mǐ fàn.',  '不+4 → bú'],
    ['yī gè rén.',      'yí gè rén.',      '一+4 → yí'],
    ['yī tiān.',        'yì tiān.',        '一+1 → yì'],
    ['bù yī gè.',       'bù yí gè.',       '不 devant un 1er ton reste bù'],
  ];
  for (const [input, attendu, label] of cas) {
    assert.equal(Pinyin.phrasePinyin(input), attendu, `${label} : ${input}`);
  }
});

test('le sandhi ne traverse pas une ponctuation', () => {
  // « hǎo! » (3e ton) suivi de « hěn » (3e ton) : rien ne change.
  assert.equal(Pinyin.phrasePinyin('nín hǎo! hěn gāo xìng.'), 'nín hǎo! hěn gāo xìng.');
  assert.equal(Pinyin.phrasePinyin('nǐ hǎo ma?'), 'ní hǎo ma?');
});

test('le 一 et le 不 se reconnaissent au caractère : 医院, 衣服, 第一, 星期一… gardent leur ton', () => {
  const cas = [
    ['医院门口。', 'yī yuàn mén kǒu.', 'yī yuàn mén kǒu.'],              // affiché « yí yuàn » auparavant
    ['我买衣服。', 'wǒ mǎi yī fu.', 'wó mǎi yī fu.'],
    ['第一次。', 'dì yī cì.', 'dì yī cì.'],
    ['周一见。', 'zhōu yī jiàn.', 'zhōu yī jiàn.'],
    ['一月。', 'yī yuè.', 'yī yuè.'],
    ['一个。', 'yī gè.', 'yí gè.'],
    ['一起吃。', 'yī qǐ chī.', 'yì qǐ chī.'],
    ['想一想。', 'xiǎng yī xiǎng.', 'xiǎng yi xiǎng.'],
    ['是不是？', 'shì bù shì?', 'shì bu shì?'],
    ['一会儿见。', 'yī huìr jiàn.', 'yí huìr jiàn.'],
  ];
  for (const [hanzi, input, attendu] of cas) assert.equal(Pinyin.phrasePinyin(input, hanzi), attendu, hanzi);
});

test('les leçons HSK 1 et HSK 2 ont des identifiants différents (la progression est commune)', () => {
  const ids = LEVELS.flatMap(l => l.lessons.lessons.map(x => x.id));
  assert.equal(new Set(ids).size, ids.length);
});

test('chaque réplique a son enregistrement', () => {
  const missing = LEVELS.flatMap(({ lessons }) => lessons.lessons.flatMap(l =>
    l.exchanges.map((e, i) => `${l.id}-${i}.mp3`).filter(f => !existsSync(path.join(ROOT, 'audio', 'l', f)))));
  assert.deepEqual(missing, []);
});
