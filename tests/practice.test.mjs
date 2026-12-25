/**
 * tests/practice.test.mjs — Exercices des leçons (practice.js), fabriqués pour les 45 leçons
 * Lancement :  node --test tests/practice.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const P = createRequire(import.meta.url)('../practice.js');
const read = f => JSON.parse(readFileSync(new URL(`../lessons/${f}.json`, import.meta.url), 'utf8'));
const V = { 1: read('hsk1-vocab').words, 2: read('hsk2-vocab').words };
const vocab = { ...V[1], ...V[2] };

/** Hasard reproductible. */
const seeded = s => () => ((s = (s * 16807) % 2147483647) / 2147483647);
function* everyBuild() {
  for (const level of [1, 2]) for (const lesson of read(`hsk${level}`).lessons) for (let s = 1; s <= 12; s++) {
    for (const lang of ['fr', 'en']) yield { lesson, qs: P.build(lesson, { vocab, own: w => !!V[level][w], lang, rnd: seeded(s * 7919) }), lang };
  }
}

test('chaque leçon donne au moins 6 questions, dont une écoute et un mot manquant', () => {
  for (const { lesson, qs } of everyBuild()) {
    assert.ok(qs.length >= 6, `${lesson.id} : ${qs.length} questions`);
    for (const type of ['listen', 'gap']) assert.ok(qs.some(q => q.type === type), `${lesson.id} : pas de « ${type} »`);
  }
});

test('une question à choix a exactement une bonne réponse et des choix tous différents', () => {
  for (const { lesson, qs } of everyBuild()) for (const q of qs.filter(q => q.choices)) {
    assert.equal(q.choices.filter(c => c.ok).length, 1, lesson.id);
    assert.equal(new Set(q.choices.map(c => c.text)).size, q.choices.length, `${lesson.id} : choix en double`);
    assert.equal(q.choices.length, q.type === 'listen' ? 3 : 4, `${lesson.id} : ${q.type}`);
  }
});

test('mot manquant : la phrase se recompose, et aucun choix n’est un homophone du bon mot', () => {
  for (const { lesson, qs } of everyBuild()) for (const q of qs.filter(q => q.type === 'gap')) {
    const e = lesson.exchanges[q.line], [a, b] = P.split(e, q.word);
    assert.equal(a + q.word + b, e.hanzi, lesson.id);
    for (const c of q.choices) if (!c.ok) assert.notEqual(vocab[c.text].p, vocab[q.word].p, `${lesson.id} : ${c.text} / ${q.word}`);
  }
});

test('phrase à remettre en ordre : les bons jetons, mélangés, et la réponse attendue est acceptée', () => {
  for (const { lesson, qs } of everyBuild()) for (const q of qs.filter(q => q.type === 'order')) {
    assert.deepEqual([...q.tiles].sort(), [...q.answer].sort());
    assert.notDeepEqual(q.tiles, q.answer, `${lesson.id} : déjà dans l'ordre`);
    assert.ok(P.sameOrder(q.answer, q.answer));
  }
});

test('« 今天我… » vaut « 我今天… », mais un ordre faux reste faux', () => {
  assert.ok(P.sameOrder(['今天', '我', '去', '学校'], ['我', '今天', '去', '学校']));
  assert.ok(!P.sameOrder(['我', '去', '今天', '学校'], ['我', '今天', '去', '学校']));
  assert.ok(!P.sameOrder(['你', '我', '爱'], ['我', '爱', '你']));
});

test('le temps se déplace aussi avec 老师, 天气, et en deux jetons (每 + 天)', () => {
  assert.ok(P.sameOrder(['下午', '老师', '在', '吗'], ['老师', '下午', '在', '吗']));
  assert.ok(P.sameOrder(['每', '天', '你', '几', '点', '出门'], ['你', '每', '天', '几', '点', '出门']));
  assert.ok(P.sameOrder(['天气', '今天', '怎么样'], ['今天', '天气', '怎么样']));
  assert.ok(!P.sameOrder(['要', '明天', '下雨'], ['明天', '要', '下雨']));
});

test('mot manquant : jamais deux mots qui iraient tous les deux (您 / 你, 真 / 很, 位 / 个)', () => {
  const twins = [['您', '你'], ['真', '很'], ['位', '个'], ['饭店', '饭馆']];
  for (const { lesson, qs } of everyBuild()) for (const q of qs.filter(q => q.type === 'gap')) {
    for (const c of q.choices) if (!c.ok) assert.ok(!twins.some(g => g.includes(c.text) && g.includes(q.word)), `${lesson.id} : ${c.text} / ${q.word}`);
  }
});
