/**
 * tests/srs.test.mjs — Spaced repetition scheduler (srs.js)
 * Run:  node --test tests/srs.test.mjs
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const SRS = createRequire(import.meta.url)('../srs.js');
const DAY = 86400000;
const T0 = 1_700_000_000_000;
/** 4 h du matin, n jours après : le début de la journée d'étude. */
const morning = (n, ts = T0) => { const d = new Date(ts); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 4).getTime(); };

test('a first success is due in 1 day, then 3, then grows by the ease', () => {
  let c = SRS.grade(undefined, true, T0);
  assert.equal(c.interval, 1);
  assert.equal(c.due, morning(1));
  c = SRS.grade(c, true, c.due);
  assert.equal(c.interval, 3);
  c = SRS.grade(c, true, c.due);
  assert.equal(c.interval, Math.round(3 * 2.5));
  assert.equal(c.reps, 3);
});

test('a failure resets the card, lowers the ease and is due again in minutes', () => {
  let c = SRS.grade(undefined, true, T0);
  c = SRS.grade(c, false, T0 + DAY);
  assert.equal(c.reps, 0);
  assert.equal(c.interval, 0);
  assert.equal(c.lapses, 1);
  assert.ok(c.ease < 2.5);
  assert.ok(c.due - (T0 + DAY) < DAY);
  assert.equal(SRS.grade(c, true, c.due).interval, 1);
});

test('the ease never drops below its floor', () => {
  let c;
  for (let i = 0; i < 20; i++) c = SRS.grade(c, false, T0);
  assert.equal(c.ease, 1.3);
});

test('a success before the due date changes nothing', () => {
  const c = SRS.grade(undefined, true, T0);
  assert.deepEqual(SRS.grade(c, true, T0 + 1000), c);
});

test('grade does not mutate its input', () => {
  const c = SRS.grade(undefined, true, T0);
  const copy = { ...c };
  SRS.grade(c, false, T0);
  assert.deepEqual(c, copy);
});

test('isDue and dueCount', () => {
  const a = SRS.grade(undefined, true, T0);
  const b = SRS.grade(undefined, true, T0 + 5 * DAY);
  assert.equal(SRS.isDue(undefined, T0), false);
  assert.equal(SRS.isDue(a, T0), false);
  assert.equal(SRS.isDue(a, T0 + DAY), true);
  assert.equal(SRS.dueCount({ a, b }, T0 + 2 * DAY), 1);
});

test('known words are seeded as cards due in one day', () => {
  const cards = SRS.seedFromKnown(['chat', 'chien'], T0);
  assert.deepEqual(Object.keys(cards), ['chat', 'chien']);
  assert.equal(cards.chat.due, morning(1));
  assert.equal(SRS.grade(cards.chat, true, T0 + DAY).interval, 3);
});

test('un mot appris le soir est à revoir le lendemain matin, pas à la même heure', () => {
  const evening = new Date(2026, 10, 7, 19, 5).getTime();
  const c = SRS.grade(undefined, true, evening);
  assert.equal(SRS.isDue(c, new Date(2026, 10, 7, 23, 59).getTime()), false);
  assert.equal(SRS.isDue(c, new Date(2026, 10, 8, 7, 0).getTime()), true);
  // après minuit, c'est encore la soirée de la veille
  assert.equal(SRS.grade(undefined, true, new Date(2026, 10, 8, 0, 30).getTime()).due, new Date(2026, 10, 8, 4).getTime());
});
