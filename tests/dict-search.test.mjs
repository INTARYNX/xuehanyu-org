/**
 * tests/dict-search.test.mjs — Recherche du dictionnaire (dict-search.js)
 * Lancement :  node --test tests/dict-search.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const D = createRequire(import.meta.url)('../dict-search.js');

const W = (char, pinyin, fr, en, level = 1, frequency = 100) => ({ char, pinyin, fr, en, level, frequency });
const words = [
  W('你', 'nǐ', 'tu ; toi', 'you'), W('你好', 'nǐ hǎo', 'bonjour', 'hello', 3), W('女儿', 'nǚ ér', 'fille', 'daughter'),
  W('绿色', 'lǜ sè', 'vert', 'green', 2), W('医生', 'yī shēng', 'médecin', 'doctor'), W('药', 'yào', 'médicament', 'medicine', 2),
  W('要', 'yào', 'vouloir ; devoir', 'to want'), W('书', 'shū', 'livre', 'book'), W('书店', 'shū diàn', 'librairie', 'bookstore'),
  W('树', 'shù', 'arbre', 'tree', 3), W('姐姐', 'jiě jie', 'grande sœur', 'older sister'), W('水', 'shuǐ', 'eau', 'water'),
  W('水果', 'shuǐ guǒ', 'fruits', 'fruit'), W('甲板', 'jiǎ bǎn', 'pont d’un bateau', 'deck of a boat on water', 6),
];
const find = (q, f) => D.search(words, q, f).map(w => w.char);

test('le pinyin se tape sans accent, sans espace, avec ü ou v', () => {
  assert.equal(find('nihao')[0], '你好');
  assert.equal(find('ni hao')[0], '你好');
  assert.equal(find('NǏ HǍO')[0], '你好');
  assert.equal(find('lvse')[0], '绿色');
  assert.equal(find('lüsè')[0], '绿色');
  assert.equal(find('nü er')[0], '女儿');
});

test('un ton (accent ou chiffre) départage les homophones', () => {
  assert.deepEqual(find('shu').slice(0, 2).sort(), ['书', '树']);
  assert.equal(find('shù')[0], '树');
  assert.equal(find('shu1')[0], '书');
  assert.ok(!find('shu4').includes('书'));
});

test('le sens se tape sans accent ; le sens exact passe devant', () => {
  assert.equal(find('medecin')[0], '医生');
  assert.equal(find('soeur')[0], '姐姐');
  assert.equal(find('eau')[0], '水');
  assert.equal(find('want')[0], '要');
  assert.deepEqual(find('water').slice(0, 1), ['水']);
  assert.ok(!find('eau', 'meaning').includes('水果'));
});

test('un caractère trouve d’abord le mot exact, puis ceux qui le contiennent', () => {
  assert.deepEqual(find('书'), ['书', '书店']);
  assert.deepEqual(find('书', 'meaning'), []);
});

test('à pertinence égale, le niveau HSK le plus bas passe devant', () => {
  assert.deepEqual(find('yao').slice(0, 2), ['要', '药']);
});

test('rien ne correspond : liste vide ; recherche vide : tout', () => {
  assert.deepEqual(find('zzzz'), []);
  assert.equal(find('  ').length, words.length);
});

test('une suite de mots se découpe quand aucune entrée ne répond', () => {
  const list = [
    { char: '你', pinyin: 'nǐ', level: 1 }, { char: '好', pinyin: 'hǎo', level: 1 }, { char: '号', pinyin: 'hào', level: 1, frequency: 900 },
    { char: '学生', pinyin: 'xué shēng', level: 1 }, { char: '学', pinyin: 'xué', level: 1 }, { char: '们', pinyin: 'men', level: 1 },
    { char: '毫', pinyin: 'háo', level: 5 },
  ].map(x => ({ frequency: 100, ...x }));
  const parts = (q, f) => D.parts(list, q, f).map(x => x.char);
  assert.deepEqual(parts('你好'), ['你', '好']);
  assert.deepEqual(parts('学生们'), ['学生', '们'], 'le moins de morceaux possible');
  assert.deepEqual(parts('nihao'), ['你', '好']);
  assert.deepEqual(parts('nǐ hǎo'), ['你', '好']);
  assert.deepEqual(parts('你坏'), []);
  assert.deepEqual(parts('nihao', 'meaning'), []);
});
