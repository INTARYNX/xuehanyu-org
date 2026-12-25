/**
 * tests/word-readings.test.mjs — Lectures et sens relus des mots HSK 3-6 (word-readings.js)
 * Lancement :  node --test tests/word-readings.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { WORD_READINGS: READINGS } = require('../word-readings.js');
const { WORD_FIXES, reviewedSenses } = require('../word-fixes.js');

const PROPER = new Set(['国庆', '欧洲', '元旦', '联合国', '亚洲', '中华', '中华民族']);
const url = n => new URL(`../data/hsk${n}.json`, import.meta.url);

test('chaque entrée a un pinyin à une syllabe par caractère, un sens français et un sens anglais', () => {
  for (const [w, f] of Object.entries(READINGS)) {
    assert.equal(f.length, 3, w);
    assert.ok(f.every(s => s && s.trim() === s), w);
    const erhua = w.length > 1 && w.endsWith('儿') && !f[0].endsWith(' ér') ? 1 : 0;   // 少儿 shào ér n'est pas un 儿化
    assert.equal(f[0].split(' ').length, w.length - erhua, `${w} : « ${f[0]} »`);
    assert.equal(/^\p{Lu}/u.test(f[0]), PROPER.has(w), `${w} : majuscule`);
    assert.ok(!Object.hasOwn(WORD_FIXES, w), `${w} est déjà dans word-fixes.js`);
  }
});

test('les données HSK 3-6 : chaque entrée relue existe, et aucun nom commun ne garde une majuscule', { skip: !existsSync(url(3)) }, () => {
  const seen = new Set();
  for (const n of [3, 4, 5, 6]) for (const e of JSON.parse(readFileSync(url(n), 'utf8').replace(/^\ufeff/, ''))) {
    seen.add(e.simplified);
    const f = READINGS[e.simplified];
    if (/^\p{Lu}/u.test(f ? f[0] : e.pinyin)) assert.ok(PROPER.has(e.simplified), `${e.simplified} ${e.pinyin}`);
  }
  for (const w of Object.keys(READINGS)) assert.ok(seen.has(w), `${w} n'est dans aucun niveau`);
});

test('le sens relu passe devant, les noms de famille et les variantes disparaissent', () => {
  assert.deepEqual(reviewedSenses('vérifier ; chercher', ['examiner', 'vérifier']), ['vérifier', 'chercher', 'examiner']);
  assert.deepEqual(reviewedSenses('', ['surname Zha', 'variant of 查', 'to check']), ['to check']);
});

test('aucun sens vulgaire ou d’argot n’arrive dans une fiche', () => {
  const { reviewedSenses } = createRequire(import.meta.url)('../word-fixes.js');
  assert.deepEqual(reviewedSenses('grand-mère (paternelle)', ['mamie', 'nichons', 'lolos', '(coll.) boobies']), ['grand-mère (paternelle)', 'mamie']);
  assert.deepEqual(reviewedSenses('', ['Miss', '(slang) prostitute', 'prostituée (argot)']), ['Miss']);
  assert.deepEqual(reviewedSenses('', ['vulgar', 'unpleasant']), ['vulgar', 'unpleasant']);     // 难听 : le mot, pas une étiquette
});
