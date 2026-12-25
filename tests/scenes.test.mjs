/**
 * tests/scenes.test.mjs — Mini-animations des mots sans illustration (scenes.js)
 * ------------------------------------------------------------------------
 * Chaque mot marqué « scene » a son dessin, qui se dessine sans erreur du début à la fin, qui bouge,
 * et qui n'écrit jamais la réponse (aucun caractère chinois tracé comme texte).
 *
 * Lancement :  node --test tests/scenes.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(import.meta.url);
// Path2D n'existe pas dans node : celui-ci retient son tracé, pour l'empreinte de l'image
globalThis.Path2D ??= class {
  constructor(d) {
    this.d = d instanceof Path2D ? d.d : String(d ?? '');
    return new Proxy(this, { get: (t, p) => (p in t ? t[p] : (...a) => { t.d += p + a.map(v => (typeof v === 'number' ? v.toFixed(2) : v && v.d ? v.d : v)); }) });
  }
};
globalThis.SceneKit = require(path.join(ROOT, 'scenes-kit.js'));
const Scenes = require(path.join(ROOT, 'scenes.js'));
const words = [1, 2].flatMap(n => JSON.parse(readFileSync(path.join(ROOT, 'assets', 'img', `hsk${n}`, 'manifest.json'), 'utf8')).words);
const scenes = words.filter(w => w.scene).map(w => w.char);

/** Contexte 2D qui enregistre chaque appel et chaque réglage : son journal est l'empreinte de l'image. */
function recorder() {
  const log = [], texts = [], state = { globalAlpha: 1 };
  const ctx = new Proxy(state, {
    get(t, p) {
      if (p in t) return t[p];
      if (p === 'measureText') return s => ({ width: String(s).length * 10 });
      return (...a) => {
        for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${String(p)}(${a})`);
        if (p === 'fillText' || p === 'strokeText') texts.push(String(a[0]));
        log.push(p + ':' + a.map(v => (typeof v === 'number' ? v.toFixed(2) : v && v.d ? v.d : String(v))).join(','));
        return p.startsWith?.('create') ? { addColorStop() {} } : undefined;
      };
    },
    set(t, p, v) { t[p] = v; log.push(`${String(p)}=${v}`); return true; },
  });
  return { ctx, log, texts };
}
const frame = (w, t) => { const r = recorder(); Scenes.draw(r.ctx, w, t, 400); return r; };

test('chaque mot sans illustration a sa mini-animation, et aucune n’est orpheline', () => {
  assert.equal(scenes.length, 353);
  assert.deepEqual(scenes.filter(w => !Scenes.has(w)), []);
  const wanted = new Set(scenes);
  assert.deepEqual(Scenes.words().filter(w => !wanted.has(w)), [], 'dessins qui ne servent à aucun mot');
});

test('chaque animation se dessine sans erreur et bouge', () => {
  const still = [];
  for (const w of scenes) {
    const prints = new Set();
    for (const t of [0, 0.35, 0.9, 1.7, 2.6, 3.1, 4.4, 6.2]) {
      const { log } = frame(w, t);
      assert.ok(log.length > 15, `${w} : presque rien n'est dessiné à ${t} s`);
      prints.add(log.join('|'));
    }
    if (prints.size < 3) still.push(w);
  }
  assert.deepEqual(still, [], 'animations immobiles');
});

test('chaque animation se dessine à tout instant, y compris juste avant son départ', () => {
  for (const w of scenes) for (let t = -0.05; t < 13; t += 0.2137) assert.doesNotThrow(() => frame(w, t), `${w} à ${t.toFixed(2)} s`);
});

test('aucune animation n’écrit de caractère chinois : ce serait donner la réponse', () => {
  for (const w of scenes) for (const t of [0.5, 2.3, 4]) {
    assert.deepEqual(frame(w, t).texts.filter(s => /[\u3400-\u9fff]/.test(s)), [], w);
  }
});

test('le <canvas> produit est inerte pour les lecteurs d’écran et porte le nom de la scène', () => {
  const html = Scenes.html('也', 'q-image');
  assert.match(html, /^<canvas class="scene q-image"/);
  assert.match(html, /data-scene="也"/);
  assert.match(html, /aria-hidden="true"/);
});
