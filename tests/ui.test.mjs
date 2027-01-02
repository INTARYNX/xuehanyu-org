/**
 * tests/ui.test.mjs — Layout smoke tests in a real browser (Playwright)
 * ------------------------------------------------------------------------
 * Serves the repository root, opens the dictionary, the image quiz and the
 * lessons at phone and desktop width and checks what the eye would notice:
 * no sideways overflow, no stray scrollbar, one active tab in the shared
 * navigation, filters on one row, multi-character words on one line.
 *
 * External hosts (CDNs) are blocked so the run is deterministic, and the
 * dictionary data (git-ignored) is replaced by a small fixture.
 * Skipped when Playwright is not installed.
 *
 * Run:  node --test tests/ui.test.mjs
 */

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

let playwright = null;
try { playwright = createRequire(import.meta.url)('playwright'); } catch { /* not installed */ }
const skip = playwright ? false : 'playwright is not installed';

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webp': 'image/webp', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/json'
};

const entry = (simplified, pinyin, english) => ({
  simplified, traditional: simplified, radical: simplified[0], frequency: 1, pos: ['n'],
  pinyin, classifiers: [], english: [english], french: [english]
});
const DICTIONARY = [
  entry('爱', 'ài', 'to love'), entry('八', 'bā', 'eight'), entry('爸爸', 'bà ba', 'father'),
  entry('白天', 'bái tiān', 'daytime'), entry('电影院', 'diàn yǐng yuàn', 'cinema')
];

let server, browser, base;
let stalled = null;        // adresses auxquelles le serveur ne répond plus : ni donnée ni erreur, comme un réseau de téléphone figé
let cut = null;            // adresses dont la réponse commence puis s'arrête au milieu, sans erreur

before(async () => {
  if (skip) return;
  server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x').pathname;
    if (stalled && stalled.test(url)) return;
    if (url === '/data/hsk1.json') {
      res.writeHead(200, { 'content-type': TYPES['.json'] });
      return res.end(JSON.stringify(DICTIONARY));
    }
    try {
      const file = path.join(ROOT, url.endsWith('/') ? `${url}index.html` : url);
      if (!file.startsWith(ROOT)) throw new Error('outside root');
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      if (cut && cut.test(url)) return void res.write(body.subarray(0, body.length >> 1));
      res.end(body);
    } catch {
      res.writeHead(404); res.end();
    }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
  browser = await playwright.chromium.launch();
});

after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise(r => server.close(r));
});

const VIEWPORTS = { phone: { width: 390, height: 844 }, desktop: { width: 1280, height: 800 } };
const NAV = [['index.html', 'Accueil'], ['app.html', 'Dictionnaire'], ['quiz.html', "Quiz d'images"], ['lessons.html', 'Leçons']];

async function open(name, size, init) {
  const ctx = await browser.newContext({ viewport: VIEWPORTS[size], serviceWorkers: 'block' });
  if (init) await ctx.addInitScript(init);
  const p = await ctx.newPage();
  await p.route(u => !u.toString().startsWith(base), r => r.abort());
  await p.route('**/audio/**', r => r.abort());   // the tests stub the system voice: recordings are exercised in their own tests
  const errors = [];
  p.on('pageerror', e => errors.push(String(e)));
  await p.goto(`${base}/${name}`);
  await p.waitForTimeout(800);
  return { p, ctx, errors };
}

for (const [pageName, active] of [['app.html', 'Dictionnaire'], ['quiz.html', "Quiz d'images"], ['lessons.html', 'Leçons']]) {
  for (const size of Object.keys(VIEWPORTS)) {
    test(`${pageName} (${size}): no overflow, no stray scrollbar, one active tab`, { skip }, async () => {
      const { p, ctx, errors } = await open(pageName, size);
      try {
        const overflow = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
        assert.equal(overflow, false, 'page scrolls sideways');

        const scrollers = await p.evaluate(() => [...document.querySelectorAll('*')].filter(e => {
          const s = getComputedStyle(e);
          return /(auto|scroll)/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 1 && s.scrollbarWidth !== 'none';
        }).map(e => e.className || e.tagName));
        assert.deepEqual(scrollers, [], 'visible horizontal scrollbar');

        const links = await p.$$eval('.site-nav a', as => as.map(a => [a.getAttribute('href'), a.textContent.trim(), a.getAttribute('aria-current')]));
        assert.deepEqual(links.map(l => l.slice(0, 2)), NAV);
        assert.deepEqual(links.filter(l => l[2]).map(l => l[1]), [active]);

        assert.deepEqual(errors, [], 'uncaught page errors');
      } finally { await ctx.close(); }
    });
  }
}

test('quiz (phone): the hub puts « Apprendre » above the fold and offers the four exercises', { skip }, async () => {
  const { p, ctx } = await open('quiz.html', 'phone');
  try {
    assert.equal(await p.isVisible('#hub'), true);
    assert.equal(await p.isVisible('#session'), false);
    assert.equal(await p.$$eval('#modeTabs .mode-tab', b => b.length), 4);
    const start = await p.$eval('#learnBtn', e => e.getBoundingClientRect().bottom);
    const bar = await p.$eval('.site-nav', e => e.getBoundingClientRect().top);
    assert.ok(start <= bar, `start button (${start}) hides behind the tab bar (${bar})`);
  } finally { await ctx.close(); }
});

test('every app page extends under the safe areas (viewport-fit=cover) so no page background shows under the bottom bar', { skip }, async () => {
  for (const page of ['app.html', 'quiz.html', 'lessons.html']) {
    const { p, ctx } = await open(page, 'phone');
    try {
      assert.match(await p.getAttribute('meta[name="viewport"]', 'content'), /viewport-fit=cover/, page);
      const bg = await p.$eval('#paper-bg', e => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), innerWidth, innerHeight]; });
      assert.deepEqual(bg, [bg[2], bg[3], bg[2], bg[3]], `${page}: the paper does not cover the viewport`);
    } finally { await ctx.close(); }
  }
});

test('quiz (phone): the tab bar is fixed at the bottom and a session hides it', { skip }, async () => {
  const { p, ctx } = await open('quiz.html', 'phone');
  try {
    const box = await p.$eval('.site-nav', e => { const r = e.getBoundingClientRect(); return [r.bottom, innerHeight]; });
    assert.equal(Math.round(box[0]), box[1], 'tab bar is not at the bottom edge');
    await p.click('#startBtn');
    await p.waitForTimeout(200);
    assert.equal(await p.isVisible('.site-nav'), false, 'tab bar stays visible during a session');
  } finally { await ctx.close(); }
});

test('quiz (phone): in a card session the listen button is below the picture, not over it', { skip }, async () => {
  const { p, ctx } = await open('quiz.html', 'phone');
  try {
    await p.click('#startBtn');
    await p.waitForSelector('.q-image');
    const img = await p.$eval('.q-image', e => e.getBoundingClientRect().bottom);
    const btn = await p.$eval('.speak-btn', e => e.getBoundingClientRect().top);
    assert.ok(btn >= img - 1, `button (${btn}) overlaps the picture (${img})`);
  } finally { await ctx.close(); }
});

test('quiz: a card session hides the answer until revealed, then grades and advances', { skip }, async () => {
  const { p, ctx, errors } = await open('quiz.html', 'desktop');
  try {
    await p.click('#startBtn');
    await p.waitForSelector('#btnReveal');
    assert.equal(await p.$('.flash-hanzi'), null, 'the answer is visible before reveal');
    assert.match(await p.textContent('#progressText'), /^1 \/ 10$/);
    await p.click('#btnReveal');
    assert.ok(await p.$('.flash-hanzi'), 'no answer after reveal');
    await p.click('#btnKnew');
    await p.waitForSelector('#btnReveal');
    assert.match(await p.textContent('#progressText'), /^2 \/ 10$/);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('quiz: a multiple-choice session marks the answer and offers to continue', { skip }, async () => {
  const { p, ctx, errors } = await open('quiz.html', 'desktop');
  try {
    await p.click('.mode-tab[data-mode="img2word"]');
    await p.click('#startBtn');
    await p.waitForSelector('#choices .choice');
    assert.equal(await p.$$eval('#choices .choice', c => c.length), 4);
    await p.click('#choices .choice');
    await p.waitForSelector('#btnCont');
    assert.equal(await p.$$eval('#choices .choice.right', c => c.length), 1, 'exactly one right answer is shown');
    await p.click('#btnCont');
    await p.waitForSelector('#choices .choice:not(:disabled)');
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('quiz: a finished session shows the summary and counts toward the daily goal', { skip }, async () => {
  const { p, ctx } = await open('quiz.html', 'desktop');
  try {
    await p.click('#startBtn');
    for (let i = 0; i < 10; i++) {
      await p.click('#btnReveal');
      await p.click('#btnKnew');
    }
    await p.waitForSelector('.summary-card');
    assert.match(await p.textContent('.summary-score'), /^10 \/ 10$/);
    await p.click('#btnFinish');
    assert.equal(await p.isVisible('#hub'), true);
    assert.equal(await p.textContent('#statStreak'), '1');
    assert.equal(await p.getAttribute('#goalRing', 'class'), 'ring done');
  } finally { await ctx.close(); }
});

test('dictionary (phone): multi-character words stay on one line', { skip }, async () => {
  const { p, ctx } = await open('app.html', 'phone');
  try {
    const rows = await p.$$eval('.char-row', els => els.map(row => {
      const c = row.querySelector('.char-row-char');
      return [row.dataset.len, c.getBoundingClientRect().height, parseFloat(getComputedStyle(c).fontSize)];
    }));
    assert.ok(rows.length >= 5, 'fixture rows not rendered');
    for (const [len, height, size] of rows) {
      assert.ok(height <= size * 1.3, `${len}-character word wraps (height ${height}, font ${size})`);
    }
  } finally { await ctx.close(); }
});

test('lessons (phone): a select replaces the lesson strip', { skip }, async () => {
  const { p, ctx } = await open('lessons.html', 'phone');
  try {
    assert.equal(await p.isVisible('#lessonSelect'), true);
    assert.equal(await p.isVisible('#lessonList'), false);
    assert.equal(await p.$$eval('#lessonSelect option', o => o.length), 25);
    await p.selectOption('#lessonSelect', '1');
    await p.waitForTimeout(200);
    assert.match(await p.textContent('#lessonTitle'), /restaurant/i);
  } finally { await ctx.close(); }
});

test('lessons (desktop): the lesson list is shown, the select is hidden', { skip }, async () => {
  const { p, ctx } = await open('lessons.html', 'desktop');
  try {
    assert.equal(await p.isVisible('#lessonList'), true);
    assert.equal(await p.isVisible('#lessonSelect'), false);
  } finally { await ctx.close(); }
});

test('lessons: pinyin and translation buttons reflect their state', { skip }, async () => {
  const { p, ctx } = await open('lessons.html', 'phone');
  try {
    for (const id of ['#btnPinyin', '#btnTrans']) {
      assert.equal(await p.getAttribute(id, 'aria-pressed'), 'true');
      await p.click(id);
      assert.equal(await p.getAttribute(id, 'aria-pressed'), 'false');
      assert.equal(await p.$eval(id, e => e.classList.contains('active')), false);
    }
  } finally { await ctx.close(); }
});

test('lessons (phone): the action bar sits above the tab bar', { skip }, async () => {
  const { p, ctx } = await open('lessons.html', 'phone');
  try {
    const dock = await p.$eval('.lesson-dock', e => e.getBoundingClientRect().bottom);
    const bar = await p.$eval('.site-nav', e => e.getBoundingClientRect().top);
    assert.ok(dock <= bar, `action bar (${dock}) is hidden by the tab bar (${bar})`);
  } finally { await ctx.close(); }
});

test('lessons: reviewing a lesson updates the path and offers the next lesson', { skip }, async () => {
  const { p, ctx } = await open('lessons.html', 'desktop');
  try {
    assert.equal(await p.isVisible('#btnNext'), false);
    assert.match(await p.textContent('#pathCount'), /^0 \/ 25/);
    await p.click('#btnReview');
    assert.equal(await p.isVisible('#btnNext'), true);
    assert.match(await p.textContent('#pathCount'), /^1 \/ 25/);
    assert.equal(await p.$$eval('.lesson-item.done', e => e.length), 1);
    await p.click('#btnNext');
    assert.match(await p.textContent('#lessonTitle'), /restaurant/i);
    assert.equal(await p.isVisible('#btnNext'), false, 'the next lesson is not reviewed yet');
  } finally { await ctx.close(); }
});

test('pinyin is never italic (italic broke the tone marks)', { skip }, async () => {
  const { p, ctx } = await open('lessons.html', 'desktop');
  try {
    const styles = await p.$$eval('.exchange-pinyin', els => els.map(e => getComputedStyle(e).fontStyle));
    assert.ok(styles.length > 0);
    assert.ok(styles.every(s => s === 'normal'), 'italic pinyin found');
  } finally { await ctx.close(); }
});

test('lessons: playback waits for each line to finish before moving on', { skip }, async () => {
  // a fake voice that only ends when the test says so
  const { p, ctx, errors } = await open('lessons.html', 'desktop', () => {
    window.__spoken = []; window.__ends = [];
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    Object.defineProperty(window, 'speechSynthesis', { value: {
      getVoices: () => [{ lang: 'zh-CN' }],
      speak(u) { if (u.text.trim()) { window.__spoken.push(u.text); window.__ends.push(u.onend); } },   // ignore the silent unlock utterance
      cancel() {}, addEventListener() {}
    } });
  });
  try {
    const speaking = () => p.$$eval('.exchange.speaking', e => e.map(x => x.dataset.i));
    await p.click('#btnPlay');
    await p.waitForTimeout(2600);   // longer than the old fixed 1.9 s per line
    assert.equal(await p.evaluate(() => window.__spoken.length), 1, 'moved on before the voice ended');
    assert.deepEqual(await speaking(), ['0']);
    await p.evaluate(() => window.__ends[0]());
    await p.waitForTimeout(900);
    assert.equal(await p.evaluate(() => window.__spoken.length), 2, 'did not move on after the voice ended');
    assert.deepEqual(await speaking(), ['1']);
    await p.click('#btnPlay');      // stop
    assert.deepEqual(await speaking(), []);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

// ------------------------------------------------------------------ rappels / installation / SEO
const FAKE_PUSH = `
  const calls = (window.__push = { subscribed: 0, unsubscribed: 0 });
  // Headless Chromium starts with permission 'denied'; a real browser starts at 'default'.
  // Permission and subscription survive reloads through localStorage, like they do in a browser profile.
  const setPerm = v => Object.defineProperty(Notification, 'permission', { value: v, configurable: true });
  setPerm(localStorage.getItem('__perm') || 'default');
  const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/fake', toJSON() { return { endpoint: this.endpoint, keys: { p256dh: 'k', auth: 'a' } }; },
                unsubscribe() { calls.unsubscribed++; localStorage.removeItem('__sub'); return Promise.resolve(true); } };
  const reg = { pushManager: {
    getSubscription() { return Promise.resolve(localStorage.getItem('__sub') ? sub : null); },
    subscribe(opts) { calls.subscribed++; calls.key = opts.applicationServerKey.length; localStorage.setItem('__sub', '1'); return Promise.resolve(sub); } } };
  Object.defineProperty(navigator, 'serviceWorker', { value: { ready: Promise.resolve(reg), register() { return Promise.resolve(reg); } } });
  Notification.requestPermission = () => { localStorage.setItem('__perm', 'granted'); setPerm('granted'); return Promise.resolve('granted'); };
`;
const VAPID_KEY = 'BI-BcM1NJWPwdIlLWojxAzOe2w7ATOYLYWEZ4TWjX0B89thp8-ORnpz9bYlrlvMcOSc0ULjItsiHM6F3FknVTIE';

test('quiz: the bell panel turns the daily reminder on and off against the push API', { skip }, async () => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.phone, serviceWorkers: 'block' });
  await ctx.addInitScript(FAKE_PUSH);
  const p = await ctx.newPage();
  const posts = [];
  await p.route(u => !u.toString().startsWith(base), r => r.abort());
  await p.route('**/api/push/*', r => {
    if (r.request().method() === 'POST') posts.push([new URL(r.request().url()).pathname, r.request().postDataJSON()]);
    return r.fulfill({ json: { ok: true } });
  });
  await p.route('**/api/push/key', r => r.fulfill({ json: { key: VAPID_KEY } }));   // last registered wins
  try {
    await p.goto(`${base}/quiz.html`);
    await p.waitForTimeout(500);
    await p.click('#remindBell');
    assert.equal(await p.isVisible('#remindCard'), true);
    assert.equal(await p.inputValue('#remindTime'), '19:00');
    assert.match(await p.textContent('#remindBtn'), /Activer le rappel/);

    await p.fill('#remindTime', '08:30');
    await p.click('#remindBtn');
    await p.waitForTimeout(500);
    await p.click('#remindBell');
    const sent = posts.find(x => x[0] === '/api/push/subscribe');
    assert.ok(sent, 'no subscribe request');
    assert.equal(sent[1].time, '08:30');
    assert.equal(sent[1].subscription.endpoint, 'https://fcm.googleapis.com/fcm/send/fake');
    assert.ok(sent[1].tz.includes('/') || sent[1].tz === 'UTC', 'timezone missing');
    assert.equal(sent[1].lang, 'fr');
    assert.equal((await p.evaluate(() => window.__push)).key, 65, 'VAPID key must be the 65-byte uncompressed point');
    assert.match(await p.textContent('#remindBtn'), /Désactiver/);
    assert.match(await p.textContent('#remindText'), /08:30/);

    await p.reload();
    await p.waitForTimeout(500);
    await p.click('#remindBell');
    assert.match(await p.textContent('#remindBtn'), /Désactiver/, 'state is restored after a reload');
    await p.click('#remindBtn');
    await p.waitForTimeout(400);
    assert.ok(posts.some(x => x[0] === '/api/push/unsubscribe'));
    assert.match(await p.textContent('#remindBtn'), /Activer le rappel/);
  } finally { await ctx.close(); }
});

test('quiz: practising while subscribed tells the server (silences the reminder of the day)', { skip }, async () => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.phone, serviceWorkers: 'block' });
  await ctx.addInitScript(() => {   // a returning subscriber: permission granted, subscription kept, reminder on
    localStorage.setItem('__perm', 'granted'); localStorage.setItem('__sub', '1');
    localStorage.setItem('xuehanyu.remind.v1', JSON.stringify({ on: true, time: '19:00' }));
  });
  await ctx.addInitScript(FAKE_PUSH);   // after the storage setup: it reads __perm / __sub
  const p = await ctx.newPage();
  const posts = [];
  await p.route(u => !u.toString().startsWith(base), r => r.abort());
  await p.route('**/api/push/*', r => {
    if (r.request().method() === 'POST') posts.push([new URL(r.request().url()).pathname, r.request().postDataJSON()]);
    return r.fulfill({ json: { ok: true, key: VAPID_KEY } });
  });
  try {
    await p.goto(`${base}/quiz.html`);
    await p.waitForTimeout(500);
    await p.click('#remindBell');
    assert.match(await p.textContent('#remindBtn'), /Désactiver/);
    await p.evaluate(() => Progress.add(3));
    await p.waitForTimeout(2200);
    const act = posts.find(x => x[0] === '/api/push/activity');
    assert.ok(act, 'no activity request after practising');
    assert.equal(act[1].endpoint, 'https://fcm.googleapis.com/fcm/send/fake');
    assert.equal(act[1].today, 3);
    assert.match(act[1].day, /^\d{4}-\d{2}-\d{2}$/);
  } finally { await ctx.close(); }
});

test('quiz: on an iPhone Safari tab the bell panel explains how to install the app instead of offering push', { skip }, async () => {
  const ctx = await browser.newContext({
    viewport: VIEWPORTS.phone, serviceWorkers: 'block',
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1'
  });
  await ctx.addInitScript(() => { delete window.PushManager; });
  const p = await ctx.newPage();
  await p.route(u => !u.toString().startsWith(base), r => r.abort());
  try {
    await p.goto(`${base}/quiz.html`);
    await p.waitForTimeout(500);
    await p.click('#remindBell');
    assert.equal(await p.isVisible('#remindCard'), true);
    assert.match(await p.textContent('#remindSteps'), /Partager/);
    assert.match(await p.textContent('#remindSteps'), /écran d'accueil/);
    assert.equal(await p.isVisible('#remindBtn'), false, 'push button must stay hidden until the app is installed');
    await p.click('.lang-switch [data-lang="en"]');
    assert.match(await p.textContent('#remindSteps'), /Add to Home Screen/);
  } finally { await ctx.close(); }
});

test('quiz: the bell stays out of the way when neither install nor push is possible', { skip }, async () => {
  const { p, ctx } = await open('quiz.html', 'desktop', () => { delete window.PushManager; });
  try { assert.equal(await p.isVisible('#remindBell'), false); } finally { await ctx.close(); }
});

test('a blocked permission keeps a retry button, which subscribes once the permission is given back', { skip }, async () => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.phone, serviceWorkers: 'block' });
  await ctx.addInitScript(() => localStorage.setItem('__perm', 'denied'));
  await ctx.addInitScript(FAKE_PUSH);
  const p = await ctx.newPage();
  await p.route(u => !u.toString().startsWith(base), r => r.abort());
  await p.route('**/api/push/*', r => r.fulfill({ json: { ok: true, key: VAPID_KEY } }));
  try {
    await p.goto(`${base}/quiz.html`);
    await p.waitForTimeout(500);
    await p.click('#remindBell');
    assert.match(await p.textContent('#remindBtn'), /Réessayer/);
    assert.match(await p.textContent('#remindNote'), /bloquées/);
    await p.click('#remindBtn');      // FAKE_PUSH accorde à la demande
    await p.waitForTimeout(500);
    assert.match(await p.textContent('#remindBtn'), /Désactiver/);
  } finally { await ctx.close(); }
});

test('the home page has the same top bar as the app: title, language buttons, bell', { skip }, async () => {
  const seen = {};
  for (const page of ['index.html', 'app.html', 'quiz.html', 'lessons.html']) {
    const ctx = await browser.newContext({ viewport: VIEWPORTS.phone, serviceWorkers: 'block', isMobile: true, hasTouch: true });
    const p = await ctx.newPage();
    await p.route(u => !u.toString().startsWith(base), r => r.abort());
    try {
      await p.goto(`${base}/${page}`);
      await p.waitForTimeout(800);
      seen[page] = JSON.parse(await p.evaluate(() => JSON.stringify(['.topbar', '.topbar .brand', '.topbar .brand .zh, .topbar .brand b', '.lang-switch', '.lang-switch .active', '.lang-switch button:not(.active)', '#remindBell'].map(s => {
      const e = document.querySelector(s), r = e.getBoundingClientRect(), c = getComputedStyle(e);
      return [s, ...[r.x, r.y, r.width, r.height].map(Math.round), c.color, c.backgroundColor, c.fontSize, c.fontWeight, c.fontFamily, c.lineHeight, c.borderTopColor];
    }))));
    } finally { await ctx.close(); }
  }
  for (const page in seen) assert.deepEqual(seen[page], seen['app.html'], page);
});

test('every page of the app has the reminder bell at the top right, closed until asked', { skip }, async () => {
  for (const page of ['index.html', 'app.html', 'quiz.html', 'lessons.html']) {
    const ctx = await browser.newContext({ viewport: VIEWPORTS.phone, serviceWorkers: 'block' });
    await ctx.addInitScript(FAKE_PUSH);
    const p = await ctx.newPage();
    await p.route(u => !u.toString().startsWith(base), r => r.abort());
    try {
      await p.goto(`${base}/${page}`);
      await p.waitForTimeout(500);
      const box = await p.locator('#remindBell').boundingBox();
      assert.ok(box && box.x + box.width > VIEWPORTS.phone.width - 60 && box.x + box.width <= VIEWPORTS.phone.width && box.y < 80, `${page}: ${JSON.stringify(box)}`);
      assert.equal(await p.isVisible('#remindCard'), false);
      await p.click('#remindBell');
      assert.equal(await p.isVisible('#remindBtn'), true, page);
      await p.keyboard.press('Escape');
      assert.equal(await p.isVisible('#remindCard'), false);
    } finally { await ctx.close(); }
  }
});

test('dictionary: a ?w=…&l=1 link opens that word (deep link from the static SEO pages)', { skip }, async () => {
  const { p, ctx, errors } = await open('app.html?w=%E5%85%AB&l=1', 'desktop');
  try {
    assert.match(await p.textContent('#detail .word-pinyin'), /bā/);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('the manifest is installable: id, start_url, scope, 192 + 512 + maskable icons that exist', { skip }, async () => {
  const m = JSON.parse(await readFile(path.join(ROOT, 'site.webmanifest'), 'utf8'));
  assert.equal(m.display, 'standalone');
  assert.equal(m.id, '/');
  assert.equal(m.start_url, '/quiz.html');
  assert.ok(m.icons.some(i => i.sizes === '192x192' && i.purpose === 'any'));
  assert.ok(m.icons.some(i => i.sizes === '512x512' && i.purpose === 'any'));
  assert.ok(m.icons.some(i => i.purpose === 'maskable'));
  for (const i of m.icons) await readFile(path.join(ROOT, i.src));
});

test('generated SEO page: content is in the HTML, with title, canonical, JSON-LD and a link into the app', { skip }, async () => {
  let files = [];
  try { files = (await readdir(path.join(ROOT, 'mot'))).filter(f => f.startsWith('ai4-')); } catch { return; }   // needs scripts/build-seo.mjs
  if (!files.length) return;
  const { p, ctx, errors } = await open(`mot/${files[0]}`, 'phone');
  try {
    assert.match(await p.title(), /\| xuehanyu(\.org)?$/);
    assert.ok((await p.getAttribute('link[rel=canonical]', 'href')).startsWith('https://www.xuehanyu.org/mot/ai4-'));
    assert.equal(await p.$$eval('h1', h => h.length), 1);
    assert.equal(await p.$$eval('script[type="application/ld+json"]', s => s.length), 1);
    assert.match(await p.getAttribute('.seo-word a.btn', 'href'), /^\/app\.html\?w=.+&l=\d$/);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'page scrolls sideways');
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

// ------------------------------------------------------------------ rien sous la barre du bas
for (const page of ['quiz.html', 'app.html', 'lessons.html', 'mot/a1-554a.html', 'vocabulaire-hsk-1.html']) {
  // mot/ and vocabulaire-hsk-N.html are generated from data/ (git-ignored): absent on a fresh clone and in CI
  const missing = !existsSync(path.join(ROOT, page)) && 'generated page: run scripts/build-seo.mjs first';
  test(`${page} (phone): scrolled to the end, no content is hidden under the bottom bar`, { skip: skip || missing }, async () => {
    const { p, ctx } = await open(page, 'phone');
    try {
      for (const lang of ['fr', 'en']) {
        if (lang === 'en') { const b = await p.$('.lang-switch [data-lang="en"]'); if (!b) break; await b.click(); await p.waitForTimeout(500); }
        await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        await p.waitForTimeout(150);
        const m = await p.evaluate(() => {
          const nav = document.querySelector('.site-nav').getBoundingClientRect();
          const app = document.querySelector('.app');
          const end = app.getBoundingClientRect().bottom - parseFloat(getComputedStyle(app).paddingBottom);
          return { navTop: nav.top, navH: nav.height, end, reserved: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tabbar-h')) };
        });
        assert.ok(m.end <= m.navTop + 0.5, `${page} [${lang}]: content ends at ${m.end}, the bar starts at ${m.navTop}`);
        assert.ok(m.navH <= m.reserved + 0.5, `${page} [${lang}]: the bar is ${m.navH}px tall but only ${m.reserved}px (--tabbar-h) is reserved`);
      }
    } finally { await ctx.close(); }
  });
}

test('dictionary (phone): the word sheet opens above the bottom bar, nothing of it is covered', { skip }, async () => {
  const { p, ctx } = await open('app.html', 'phone');
  try {
    await p.click('.char-row');
    await p.waitForTimeout(500);
    const covered = await p.evaluate(() => {
      const x = innerWidth / 2, y = innerHeight - 8;                  // a point where the bar sits
      const top = document.elementFromPoint(x, y);
      return { inPopup: !!top.closest('.popup'), el: top.className || top.tagName };
    });
    assert.equal(covered.inPopup, true, `the bottom bar covers the word sheet (${covered.el})`);
  } finally { await ctx.close(); }
});

test('lessons (phone): the action bar clears the bottom bar by a visible gap', { skip }, async () => {
  const { p, ctx } = await open('lessons.html', 'phone');
  try {
    const g = await p.evaluate(() => ({ dock: document.querySelector('.lesson-dock').getBoundingClientRect().bottom, nav: document.querySelector('.site-nav').getBoundingClientRect().top }));
    assert.ok(g.nav - g.dock >= 4 && g.nav - g.dock <= 24, `gap between action bar and tab bar: ${g.nav - g.dock}px`);
  } finally { await ctx.close(); }
});

test('dictionary (phone): scrolled to the end, the last block of the word sheet is fully visible above the viewport edge', { skip }, async () => {
  const { p, ctx } = await open('app.html', 'phone');
  try {
    await p.click('.char-row');
    await p.waitForTimeout(500);
    await p.evaluate(() => { const s = document.querySelector('.popup'); s.scrollTop = s.scrollHeight; });
    await p.waitForTimeout(200);
    const m = await p.evaluate(() => {
      const last = [...document.querySelectorAll('.popup-body > *')].filter(e => e.getBoundingClientRect().height > 0).pop();
      const b = last.getBoundingClientRect();
      const bar = document.querySelector('.site-nav').getBoundingClientRect();
      const at = document.elementFromPoint(innerWidth / 2, Math.min(b.bottom - 2, innerHeight - 2));
      return { bottom: b.bottom, innerHeight, barTop: bar.top, coveredByBar: !!(at && at.closest('.site-nav')) };
    });
    assert.ok(m.bottom <= m.innerHeight, `last block ends at ${m.bottom}, below the viewport (${m.innerHeight})`);
    assert.equal(m.coveredByBar, false, 'the bottom bar covers the end of the word sheet');
  } finally { await ctx.close(); }
});

// ------------------------------------------------------------------ prononciation : voix chinoise du système
const STUB_SPEECH = voices => `
  window.__spoken = [];
  const list = ${JSON.stringify(voices)};
  Object.defineProperty(window, 'speechSynthesis', { value: {
    getVoices: () => list, addEventListener() {}, cancel() {},
    speak(u) { if (u.text.trim()) { window.__spoken.push({ text: u.text, lang: u.lang, voice: u.voice && u.voice.name }); setTimeout(() => u.onend && u.onend(), 20); } }
  } });
  window.SpeechSynthesisUtterance = function (text) { this.text = text; };
`;
const EN_ONLY = [{ name: 'Microsoft George - English (United Kingdom)', lang: 'en-GB' }, { name: 'Microsoft Guillaume - French (Switzerland)', lang: 'fr-CH' }];

test('lessons: with no Chinese voice (a Windows PC without the language pack) the user is told, not left with silence', { skip }, async () => {
  const { p, ctx, errors } = await open('lessons.html', 'desktop', STUB_SPEECH(EN_ONLY));
  try {
    await p.click('[data-speak="0"]');
    await p.waitForTimeout(300);
    assert.equal(await p.isVisible('.speech-notice'), true, 'no message about the missing voice');
    assert.match(await p.textContent('.speech-notice'), /voix chinoise/i);
    assert.deepEqual(await p.evaluate(() => window.__spoken), [], 'an English voice must not read Chinese characters');
    await p.click('.speech-notice-close');
    await p.click('[data-speak="1"]');
    await p.waitForTimeout(300);
    assert.equal(await p.isVisible('.speech-notice'), false, 'the message came back after being closed');
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('lessons: with a Chinese voice available it is the one used, in zh-CN, and no message is shown', { skip }, async () => {
  const voices = [...EN_ONLY, { name: 'Microsoft Huihui - Chinese (Simplified, PRC)', lang: 'zh-CN' }];
  const { p, ctx } = await open('lessons.html', 'desktop', STUB_SPEECH(voices));
  try {
    await p.click('[data-speak="0"]');
    await p.waitForTimeout(300);
    const spoken = await p.evaluate(() => window.__spoken);
    assert.equal(spoken.length, 1);
    assert.equal(spoken[0].lang, 'zh-CN');
    assert.match(spoken[0].voice, /Huihui/);
    assert.equal(await p.isVisible('.speech-notice'), false);
  } finally { await ctx.close(); }
});

test('lessons: a browser that hides its voice list still gets a try (lang=zh-CN), as phones do', { skip }, async () => {
  const { p, ctx } = await open('lessons.html', 'desktop', STUB_SPEECH([]));
  try {
    await p.click('[data-speak="0"]');
    await p.waitForTimeout(1600);   // the voice list is empty: speech.js waits for it, then tries anyway
    assert.equal((await p.evaluate(() => window.__spoken)).length, 1);
    assert.equal(await p.isVisible('.speech-notice'), false);
  } finally { await ctx.close(); }
});

test('quiz and dictionary use the same speech module (one message, one voice choice)', { skip }, async () => {
  for (const [page, click] of [['quiz.html', null], ['app.html', null]]) {
    const { p, ctx } = await open(page, 'desktop', STUB_SPEECH(EN_ONLY));
    try {
      assert.equal(await p.evaluate(() => typeof Speech.speak), 'function', `${page}: speech.js is not loaded`);
      assert.equal(await p.evaluate(() => Speech.verdict(speechSynthesis.getVoices())), 'none', page);
    } finally { await ctx.close(); }
  }
});

// ------------------------------------------------------------------ audio préenregistré (Kokoro) : lu avant la voix du système
const FAKE_PLAYER = `
  window.__played = [];
  window.Audio = function () {
    return { dataset: {}, pause() {}, play() { if (String(this.src).startsWith('blob:')) window.__played.push(this.src); setTimeout(() => this.onended && this.onended(), 30); return Promise.resolve(); } };
  };
`;
const MP3_BYTES = Buffer.from('//uQxAAAAAAAAAAAAAAAAAAAAAA==', 'base64');   // octets quelconques : le lecteur est simulé

async function audioPage(name, { files = [], index = null, voices = [] } = {}) {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, serviceWorkers: 'block' });
  await ctx.addInitScript(STUB_SPEECH(voices));
  await ctx.addInitScript(FAKE_PLAYER);
  const p = await ctx.newPage();
  const requested = [];
  await p.route(u => !u.toString().startsWith(base), r => r.abort());
  await p.route('**/audio/**', r => {
    const path = new URL(r.request().url()).pathname;
    requested.push(path);
    if (path === '/audio/index.json') return index ? r.fulfill({ json: index }) : r.fulfill({ status: 404, body: '' });
    return files.includes(path) ? r.fulfill({ body: MP3_BYTES, contentType: 'audio/mpeg' }) : r.fulfill({ status: 404, body: '' });
  });
  await p.goto(`${base}/${name}`);
  await p.waitForTimeout(700);
  return { p, ctx, requested };
}

test('lessons: a line plays its recorded file (voice A/B), not the system voice', { skip }, async () => {
  const { p, ctx, requested } = await audioPage('lessons.html', { files: ['/audio/l/presentation-0.mp3'] });
  try {
    await p.click('[data-speak="0"]');
    await p.waitForTimeout(400);
    assert.ok(requested.includes('/audio/l/presentation-0.mp3'), `requested: ${requested}`);
    assert.equal((await p.evaluate(() => window.__played)).length, 1, 'the recorded file was not played');
    assert.deepEqual(await p.evaluate(() => window.__spoken), [], 'the system voice must stay quiet when a recording exists');
  } finally { await ctx.close(); }
});

test('lessons: a missing recording falls back to the system voice', { skip }, async () => {
  const voices = [{ name: 'Microsoft Huihui', lang: 'zh-CN' }];
  const { p, ctx } = await audioPage('lessons.html', { files: [], voices });
  try {
    await p.click('[data-speak="1"]');
    await p.waitForTimeout(500);
    assert.equal((await p.evaluate(() => window.__played)).length, 0);
    assert.equal((await p.evaluate(() => window.__spoken)).length, 1, 'no fallback to the system voice');
  } finally { await ctx.close(); }
});

test('lessons: with a recording a PC without Chinese voice no longer gets the "no voice" message', { skip }, async () => {
  const { p, ctx } = await audioPage('lessons.html', { files: ['/audio/l/presentation-0.mp3'], voices: EN_ONLY });
  try {
    await p.click('[data-speak="0"]');
    await p.waitForTimeout(400);
    assert.equal(await p.isVisible('.speech-notice'), false);
    assert.equal((await p.evaluate(() => window.__played)).length, 1);
  } finally { await ctx.close(); }
});

test('lessons: "Écouter" chains the recorded lines and stops when asked', { skip }, async () => {
  const files = [0, 1, 2, 3].map(i => `/audio/l/presentation-${i}.mp3`);
  const { p, ctx } = await audioPage('lessons.html', { files });
  try {
    await p.click('#btnPlay');
    await p.waitForTimeout(1800);
    const played = (await p.evaluate(() => window.__played)).length;
    assert.ok(played >= 2, `only ${played} line(s) chained`);
    await p.click('#btnPlay');                         // stop
    const after = (await p.evaluate(() => window.__played)).length;
    await p.waitForTimeout(900);
    assert.equal((await p.evaluate(() => window.__played)).length, after, 'kept playing after stop');
  } finally { await ctx.close(); }
});

test('quiz: a word listed in audio/index.json is played from its file', { skip }, async () => {
  // 爱 = U+7231 -> w/7231.mp3
  const { p, ctx, requested } = await audioPage('quiz.html', { index: { words: ['7231'] }, files: ['/audio/w/7231.mp3'] });
  try {
    const r = await p.evaluate(() => Speech.speak('爱'));
    assert.equal(r, 'spoken');
    assert.ok(requested.includes('/audio/w/7231.mp3'));
    assert.equal((await p.evaluate(() => window.__played)).length, 1);
    // a word that is not in the index goes to the system voice (here: none -> nothing played, nothing requested)
    await p.evaluate(() => Speech.speak('龘'));
    assert.ok(!requested.includes('/audio/w/9f98.mp3'));
  } finally { await ctx.close(); }
});

// ------------------------------------------------------------------ grammaire par leçon
const ZH_VOICE = [{ name: 'Microsoft Huihui - Chinese (Simplified, PRC)', lang: 'zh-CN' }];

test('lessons: the first lesson lists its grammar points, each with a pattern, a tag and a highlighted example', { skip }, async () => {
  const { p, ctx, errors } = await open('lessons.html', 'desktop');
  try {
    assert.equal(await p.isVisible('#grammar'), true);
    assert.equal(await p.$$eval('#grammar .gp', a => a.length), 7);
    assert.equal(await p.textContent('#grammar .gp-pattern'), 'A 是 B');
    const tags = await p.$$eval('#grammar .gp-tag', a => a.map(t => t.textContent.trim()));
    assert.ok(tags.length >= 6 && tags.every(t => t === 'Nouveau'), `first lesson tags: ${tags}`);
    assert.equal(await p.innerHTML('#grammar .gp-hanzi'), '你好，小雪！我叫小雨。<mark>我是老师</mark>。你呢？');
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('lessons: a word met in an earlier lesson is tagged “Nouvel emploi”, with a hint', { skip }, async () => {
  const { p, ctx } = await open('lessons.html', 'desktop');
  try {
    await p.click('#lessonList > :nth-child(8)');      // « À la clinique » : 要 = devoir (déjà vu : 要 = vouloir)
    await p.waitForTimeout(200);
    const reuse = await p.$eval('[data-gp="yao2"] .gp-tag', t => [t.textContent.trim(), t.className, t.title]);
    assert.equal(reuse[0], 'Nouvel emploi');
    assert.match(reuse[1], /reuse/);
    assert.ok(reuse[2].length > 10, 'the tag explains itself');
    assert.equal(await p.$eval('[data-gp="le"] .gp-tag', t => t.textContent.trim()), 'Nouveau');
  } finally { await ctx.close(); }
});

test('lessons: tapping the example plays that line and lights it up in the dialogue', { skip }, async () => {
  const { p, ctx } = await open('lessons.html', 'desktop', STUB_SPEECH(ZH_VOICE));
  try {
    await p.click('[data-gp="shi"] .gp-example');
    await p.waitForTimeout(300);
    const spoken = await p.evaluate(() => window.__spoken);
    assert.equal(spoken.length, 1);
    assert.equal(spoken[0].text, '你好，小雪！我叫小雨。我是老师。你呢？');
    assert.equal(await p.$eval('.exchange[data-i="1"]', e => e.classList.contains('speaking')), true);
  } finally { await ctx.close(); }
});

test('lessons: the grammar follows the language and the pinyin / translation switches', { skip }, async () => {
  const { p, ctx } = await open('lessons.html', 'desktop');
  try {
    assert.equal(await p.textContent('#grammarTitle'), 'Grammaire de la leçon 7');
    assert.equal(await p.isVisible('#grammar .gp-pinyin'), true);
    await p.click('#btnPinyin');
    assert.equal(await p.isVisible('#grammar .gp-pinyin'), false, 'pinyin switch ignored by the grammar');
    await p.click('.lang-switch [data-lang="en"]');
    assert.equal(await p.textContent('#grammarTitle'), 'Grammar of the lesson 7');
    assert.equal(await p.textContent('[data-gp="shi"] .gp-title'), '是: to be');
    assert.equal(await p.textContent('[data-gp="shi"] .gp-tag'), 'New');
  } finally { await ctx.close(); }
});

test('lessons (phone): grammar cards fit the screen without sideways scroll', { skip }, async () => {
  const { p, ctx } = await open('lessons.html', 'phone');
  try {
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    const widest = await p.$$eval('#grammar .gp', a => Math.max(...a.map(e => e.getBoundingClientRect().right)));
    assert.ok(widest <= 390, `a card overflows the phone width (${widest}px)`);
  } finally { await ctx.close(); }
});

// ------------------------------------------------------------------ fiche d'un mot : LA MÊME que dans le dictionnaire
const FAKE_WRITER = `
  window.__writer = [];
  const fake = { create(host, ch, opts) {
    const rec = { ch, size: opts.width, animated: 0, quiz: 0 };
    window.__writer.push(rec);
    host.innerHTML = '<svg data-ch="' + ch + '" width="' + opts.width + '" height="' + opts.width + '"></svg>';
    return { animateCharacter() { rec.animated++; }, quiz() { rec.quiz++; } };
  } };
  Object.defineProperty(window, 'HanziWriter', { get: () => fake, set() {} });      // the real library, served by the site, must not replace it
`;
const openFamilyWord = async (p, word) => {            // 爸爸 est dans la leçon 6, et dans le dictionnaire de test
  if (await p.isVisible('#lessonList')) await p.click('#lessonList > :nth-child(6)');
  else await p.selectOption('#lessonSelect', '5');          // phone: a select replaces the list
  await p.click(`#vocab .vocab-item[data-word="${word}"]`);
  await p.waitForSelector('#wordBody .word-hero');
};

test('lessons: a vocabulary word opens the full dictionary card (hero, badges, strokes, 4 actions, facts)', { skip }, async () => {
  const { p, ctx, errors } = await open('lessons.html', 'desktop', FAKE_WRITER);
  try {
    assert.ok(await p.$$eval('#vocab button.vocab-item', a => a.length) > 5, 'vocabulary items are not buttons');
    await openFamilyWord(p, '爸爸');
    assert.equal(await p.textContent('#wordTitle'), '爸爸');
    assert.equal((await p.textContent('#wordBody .word-pinyin .pinyin')).trim(), 'bà ba');
    assert.match(await p.textContent('#wordBody .word-meaning'), /father/);
    const badges = await p.$$eval('#wordBody .word-badges span', a => a.map(b => b.textContent.trim()));
    assert.deepEqual(badges, ['HSK 1', 'nom']);
    assert.deepEqual(await p.$$eval('#wordBody .controls .ctrl-btn', a => a.map(b => b.id)), ['btnReplay', 'btnQuiz', 'btnSpeak', 'btnTone'], 'the four dictionary actions');
    assert.ok((await p.$$eval('#wordBody .info .fact', a => a.length)) >= 1, 'the facts of the word (radical…) are missing');
    const w = await p.evaluate(() => window.__writer);
    assert.equal(w[0].ch, '爸');
    assert.equal(w[0].animated, 1, 'the stroke animation did not start');
    assert.ok(w[0].size > 100, `the drawing area was sized before it was visible (${w[0].size}px)`);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('lessons: the card is byte-for-byte the dictionary\'s (one implementation, not a copy)', { skip }, async () => {
  const strip = html => html.replace(/(<div id="writer-host"[^>]*>)[\s\S]*?(<\/div>\s*<p class="trace-status")/, '$1$2');
  const dict = await open('app.html?w=%E7%88%B8%E7%88%B8&l=1', 'desktop', FAKE_WRITER);
  const les = await open('lessons.html', 'desktop', FAKE_WRITER);
  try {
    await dict.p.waitForSelector('#detail .word-hero');
    await openFamilyWord(les.p, '爸爸');
    for (const x of [dict.p, les.p]) await x.waitForSelector('.word-examples .q-example');      // les phrases arrivent après la fiche
    const a = strip(await dict.p.innerHTML('#detail'));
    const b = strip(await les.p.innerHTML('#wordBody'));
    assert.ok(a.length > 500, 'the dictionary card is unexpectedly small');
    assert.equal(b, a, 'the lessons card differs from the dictionary card');
  } finally { await dict.ctx.close(); await les.ctx.close(); }
});

test('lessons: character selector, trace-it-yourself and replay work on the shared card', { skip }, async () => {
  const { p, ctx } = await open('lessons.html', 'desktop', FAKE_WRITER);
  try {
    await openFamilyWord(p, '爸爸');
    assert.equal((await p.$$eval('#charNavDots .char-dot', a => a.map(b => b.textContent))).join(''), '爸爸');
    await p.click('#charNavNext');
    assert.equal((await p.evaluate(() => window.__writer)).at(-1).ch, '爸');
    assert.equal(await p.isDisabled('#charNavNext'), true);
    await p.click('#btnQuiz');
    assert.equal((await p.evaluate(() => window.__writer)).at(-1).quiz, 1, 'the trace quiz did not start');
    await p.click('#btnReplay');
    assert.equal((await p.evaluate(() => window.__writer)).at(-1).animated, 1);
  } finally { await ctx.close(); }
});

test('lessons: the tone practice section of the card opens from the Ton button', { skip }, async () => {
  const { p, ctx } = await open('lessons.html', 'desktop', FAKE_WRITER);
  try {
    await openFamilyWord(p, '爸爸');
    assert.equal((await p.innerHTML('#toneSection')).trim(), '');
    await p.click('#btnTone');
    await p.waitForTimeout(300);
    assert.ok((await p.innerHTML('#toneSection')).length > 50, 'the tone practice did not open');
  } finally { await ctx.close(); }
});

test('lessons: the card closes with Escape, the close button or a click outside, and gives the focus back', { skip }, async () => {
  const { p, ctx } = await open('lessons.html', 'desktop', FAKE_WRITER);
  try {
    for (const how of ['escape', 'button', 'outside']) {
      await p.focus('#vocab .vocab-item[data-word="你"]');
      await p.keyboard.press('Enter');
      await p.waitForTimeout(300);
      assert.equal(await p.isVisible('#wordSheet'), true, `${how}: did not open from the keyboard`);
      if (how === 'escape') await p.keyboard.press('Escape');
      if (how === 'button') await p.click('#wordClose');
      if (how === 'outside') await p.mouse.click(5, 5);
      await p.waitForTimeout(200);
      assert.equal(await p.isVisible('#wordSheet'), false, `${how}: did not close`);
      assert.equal(await p.evaluate(() => document.activeElement.dataset.word), '你', `${how}: focus was not restored`);
      assert.equal(await p.evaluate(() => document.body.style.overflow), '', `${how}: page scroll stays locked`);
    }
  } finally { await ctx.close(); }
});

test('lessons: a word missing from the dictionary still opens a card (what the lesson knows of it)', { skip }, async () => {
  const { p, ctx } = await open('lessons.html', 'desktop', FAKE_WRITER);
  try {
    await p.click('#vocab .vocab-item[data-word="你"]');          // 你 is not in the 5-word test dictionary
    await p.waitForSelector('#wordBody .word-hero');
    assert.match(await p.textContent('#wordBody .pinyin'), /nǐ/);
  } finally { await ctx.close(); }
});

test('lessons: the open card plays the word and follows the language switch', { skip }, async () => {
  const { p, ctx } = await open('lessons.html', 'desktop', FAKE_WRITER + STUB_SPEECH([{ name: 'Huihui', lang: 'zh-CN' }]));
  try {
    await openFamilyWord(p, '爸爸');
    assert.match(await p.textContent('#btnReplay'), /Rejouer/);
    await p.click('#btnSpeak');
    await p.waitForTimeout(300);
    assert.deepEqual((await p.evaluate(() => window.__spoken)).map(s => s.text), ['爸爸']);
    await p.evaluate(() => setLang('en'));                     // the header switch is behind the overlay
    await p.waitForTimeout(300);
    assert.match(await p.textContent('#btnReplay'), /Replay/);
    assert.equal(await p.isVisible('#wordSheet'), true, 'the language change closed the card');
  } finally { await ctx.close(); }
});

test('lessons (phone): the card covers the bottom bar and its end is reachable', { skip }, async () => {
  const { p, ctx } = await open('lessons.html', 'phone', FAKE_WRITER);
  try {
    await openFamilyWord(p, '爸爸');
    const m = await p.evaluate(() => {
      const sheet = document.getElementById('wordSheet');
      sheet.scrollTop = sheet.scrollHeight;
      const last = [...document.querySelectorAll('#wordBody > *')].pop().getBoundingClientRect();
      const at = document.elementFromPoint(innerWidth / 2, innerHeight - 6);
      return { lastBottom: last.bottom, h: innerHeight, overBar: !!(at && at.closest('#wordSheet')), overflow: document.documentElement.scrollWidth > innerWidth };
    });
    assert.equal(m.overBar, true, 'the bottom bar is drawn over the card');
    assert.ok(m.lastBottom <= m.h, `the end of the card is cut off (${m.lastBottom} > ${m.h})`);
    assert.equal(m.overflow, false);
  } finally { await ctx.close(); }
});

for (const [what, init] of [
  ['the library', "Object.defineProperty(window, 'HanziWriter', { get: () => undefined, set() {} });"],
  ['the data', "const real = window.fetch; window.fetch = (u, ...a) => String(u).includes('/strokes/') ? Promise.reject(new TypeError('offline')) : real(u, ...a);"]
]) {
  test(`lessons: without ${what} of the strokes the card still shows the character`, { skip }, async () => {
    const { p, ctx } = await open('lessons.html', 'desktop', init);
    try {
      await openFamilyWord(p, '爸爸');
      await p.waitForFunction(() => /爸/.test(document.querySelector('#writer-host').textContent));
    } finally { await ctx.close(); }
  });
}

// ---------------------------------------------------------------------------
// The guided path, listening, HSK 2, lesson exercises, search over all levels
// ---------------------------------------------------------------------------
test('quiz: « Apprendre » presents a word with its picture and example, then asks it back', { skip }, async () => {
  const { p, ctx, errors } = await open('quiz.html', 'phone');
  try {
    await p.click('#learnBtn');
    await p.waitForSelector('.intro-card');
    const hanzi = await p.textContent('.intro-card .flash-hanzi');
    assert.ok(await p.$('.intro-card .q-example'), 'a new word comes without a sentence');
    await p.click('#btnCont');
    await p.waitForSelector('#choices .choice');
    await p.click(`#choices .choice:has-text("${hanzi}")`);
    assert.equal(await p.$$eval('#choices .choice.right', c => c.length), 1);
    await p.click('#btnCont');
    await p.waitForSelector('.intro-card');
    assert.notEqual(await p.textContent('.intro-card .flash-hanzi'), hanzi);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('quiz: « Je le connais déjà » replaces the word and never asks it in the session', { skip }, async () => {
  const { p, ctx, errors } = await open('quiz.html', 'phone');
  try {
    await p.click('#learnBtn');
    const first = await p.textContent('.intro-card .flash-hanzi');
    const h = await p.$$eval('.dock-row .btn', b => b.map(x => x.scrollWidth <= x.clientWidth + 1 && x.getBoundingClientRect().height < 60));
    assert.deepEqual(h, [true, true], 'the buttons wrap or overflow');
    await p.click('#btnKnown');
    assert.notEqual(await p.textContent('.intro-card .flash-hanzi'), first);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('quiz: listening hides the pinyin until the answer, and can be swapped for pictures', { skip }, async () => {
  const { p, ctx, errors } = await open('quiz.html', 'phone');
  try {
    await p.click('.mode-tab[data-mode="listen"]');
    await p.click('#startBtn');
    await p.waitForSelector('.listen-btn');
    const shown = () => p.$$eval('#choices .choice-pinyin', e => e.filter(x => x.checkVisibility({ visibilityProperty: true, opacityProperty: true })).length);
    assert.equal(await shown(), 0, 'the pinyin gives the answer away');
    await p.click('#choices .choice');
    await p.waitForSelector('#btnCont');
    assert.equal(await shown(), 4);
    await p.click('#btnCont');
    await p.click('#cantListen');
    await p.waitForSelector('.q-image');
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('quiz: a word without an illustration is drawn on a canvas, and the canvas is not blank', { skip }, async () => {
  const { p, ctx, errors } = await open('quiz.html', 'desktop');
  try {
    await p.evaluate(() => {
      deck = WORDS.filter(w => w.scene).slice(0, 1); kinds = ['cards']; idx = 0; view = 'session';
      hubEl.hidden = true; sessionEl.hidden = false; render();
    });
    await p.waitForSelector('canvas.q-image, .q-image canvas');
    await p.waitForTimeout(300);
    const colours = await p.$eval('canvas.q-image, .q-image canvas', c => {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, set = new Set();
      for (let i = 0; i < d.length; i += 404) set.add(`${d[i]},${d[i + 1]},${d[i + 2]}`);
      return set.size;
    });
    assert.ok(colours > 5, `${colours} colours only`);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('the language chosen on one page is kept on the others', { skip }, async () => {
  const { p, ctx } = await open('quiz.html', 'desktop');
  try {
    await p.click('[data-lang="en"]');
    await p.goto(`${base}/lessons.html`);
    await p.waitForTimeout(600);
    assert.equal(await p.textContent('#btnPractice span'), 'Practise');
    await p.goto(`${base}/app.html`);
    await p.waitForTimeout(600);
    assert.equal(await p.getAttribute('html', 'lang'), 'en');
  } finally { await ctx.close(); }
});

test('lessons: the HSK 2 switch shows the 20 lessons, and the choice survives a reload', { skip }, async () => {
  const { p, ctx, errors } = await open('lessons.html', 'desktop');
  try {
    await p.click('#levelTabs [data-level="2"]');
    assert.equal(await p.$$eval('.lesson-item', e => e.length), 20);
    assert.match(await p.textContent('#pathCount'), /^0 \/ 20/);
    await p.reload();
    await p.waitForTimeout(600);
    assert.equal(await p.$$eval('.lesson-item', e => e.length), 20);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('lessons (phone): the action bar stays on one row, also with the next lesson offered', { skip }, async () => {
  const { p, ctx } = await open('lessons.html', 'phone');
  const rows = () => p.$$eval('.lesson-dock .btn', b => new Set(b.filter(x => !x.hidden).map(x => Math.round(x.getBoundingClientRect().top))).size);
  const fits = () => p.$$eval('.lesson-dock .btn', b => b.every(x => x.hidden || x.scrollWidth <= x.clientWidth + 1));
  try {
    assert.equal(await rows(), 1);
    await p.click('#btnReview');
    assert.equal(await p.isVisible('#btnNext'), true);
    assert.equal(await rows(), 1);
    assert.ok(await fits(), 'a label is cut');
    assert.ok(await p.$eval('.lesson-dock', d => d.lastElementChild.getBoundingClientRect().right <= d.getBoundingClientRect().right), 'the last button leaves the bar');
    assert.equal(await p.$$eval('.lesson-tools .tool-btn', b => new Set(b.map(x => x.getBoundingClientRect().top)).size), 1, 'the switches wrap');
  } finally { await ctx.close(); }
});

test('lessons: exercises answered right mark the lesson as reviewed; Escape leaves and gives the focus back', { skip }, async () => {
  const { p, ctx, errors } = await open('lessons.html', 'phone');
  try {
    await p.click('#btnPractice');
    await p.waitForSelector('.practice');
    await p.keyboard.press('Escape');
    assert.equal(await p.$('.practice'), null);
    assert.equal(await p.evaluate(() => document.activeElement.id), 'btnPractice');
    await p.click('#btnPractice');
    for (let i = 0; i < 12 && !(await p.$('.pr-end')); i++) {
      if (await p.$('.pr-tiles')) {
        // the line is found from its translation, then its words are placed in order
        const words = await p.evaluate(() => {
          const fr = document.querySelector('.pr-tr').textContent;
          return LESSONS[currentLesson].exchanges.find(e => e.fr === fr).words;
        });
        for (const w of words) await p.evaluate(x => [...document.querySelectorAll('[data-off]')].find(b => b.textContent === x).click(), w);
        await p.click('[data-check]');
      } else if (await p.$('.pr-line')) {
        const word = await p.evaluate(() => {
          const fr = document.querySelector('.pr-tr').textContent;
          const [a, b] = [...document.querySelector('.pr-line').childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).concat('');
          const start = document.querySelector('.pr-line').firstChild.nodeType === 3 ? a : '';
          const end = start ? b : a;
          const h = LESSONS[currentLesson].exchanges.find(e => e.fr === fr).hanzi;
          return h.slice(start.length, h.length - end.length);
        });
        await p.evaluate(x => [...document.querySelectorAll('.pr-choice')].find(b => b.querySelector('.pr-hz').textContent === x).click(), word);
      } else {
        await p.click('[data-mute]');
        continue;
      }
      assert.ok(await p.$('.pr-dock.ok'), 'a right answer is refused');
      await p.click('[data-next]');
    }
    await p.waitForSelector('.pr-end');
    await p.click('[data-quit]');
    assert.equal(await p.getAttribute('#btnReview', 'aria-pressed'), 'true');
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('lessons: after one visit, the lesson, its text and its recordings work offline', { skip }, async () => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.phone });
  try {
    const p = await ctx.newPage();
    await p.route(u => !u.toString().startsWith(base), r => r.abort());
    await p.goto(`${base}/lessons.html`);
    await p.evaluate(() => navigator.serviceWorker.ready);
    await p.reload();                                            // the worker now serves the page
    const cached = () => p.evaluate(async () => (await (await caches.open((await caches.keys())[0])).keys()).filter(r => r.url.includes('/audio/l/')).length);
    for (let i = 0; i < 60 && await cached() < 11; i++) await p.waitForTimeout(250);
    assert.ok(await cached() >= 11, 'the recordings of the lesson were not fetched ahead');
    await ctx.setOffline(true);
    await p.reload();
    await p.waitForSelector('.exchange');
    await p.waitForFunction(() => navigator.serviceWorker.controller && LESSONS.length);
    const played = await p.evaluate(async () => (await fetch('audio/l/' + LESSONS[currentLesson].id + '-3.mp3')).ok);
    assert.equal(played, true);
    await p.click('#levelTabs [data-level="2"]');
    assert.equal(await p.$$eval('#lessonSelect option', o => o.length), 20);
    await p.goto(`${base}/quiz.html`);
    await p.click('#learnBtn');
    await p.waitForSelector('.intro-card');
  } finally { await ctx.close(); }
});

test('quiz: answering faster than the recordings load never falls back to the system voice', { skip }, async () => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.phone, serviceWorkers: 'block' });
  try {
    await ctx.addInitScript(() => {
      window.spoken = 0;
      speechSynthesis.getVoices = () => [{ lang: 'en-US', name: 'English' }];
      speechSynthesis.speak = u => { if (u.text.trim()) window.spoken++; };
    });
    const p = await ctx.newPage();
    await p.route(u => !u.toString().startsWith(base), r => r.abort());
    await p.route('**/audio/w/**', async r => { await new Promise(f => setTimeout(f, 60)); await r.continue(); });
    await p.goto(`${base}/lessons.html`);
    await p.waitForTimeout(600);
    const results = await p.evaluate(async () => {
      const all = [];
      for (let i = 0; i < 12; i++) { all.push(Speech.speak('你', { src: `audio/w/4f60.mp3?${i}` })); await new Promise(r => setTimeout(r, 25 + i * 10)); }
      Speech.stop();
      return Promise.all(all);
    });
    assert.deepEqual([...new Set(results)], ['stopped']);
    assert.equal(await p.evaluate(() => window.spoken), 0);
    assert.equal(await p.$('.speech-notice'), null, 'the “no Chinese voice” message shows although the files exist');
  } finally { await ctx.close(); }
});

for (const width of [320, 360]) {
  test(`every app page fits a ${width} px phone, in both languages`, { skip }, async () => {
    for (const lang of ['fr', 'en']) await Promise.all(['index.html', 'app.html', 'quiz.html', 'lessons.html'].map(async page => {
      const ctx = await browser.newContext({ viewport: { width, height: 640 }, serviceWorkers: 'block' });
      try {
        await ctx.addInitScript(l => localStorage.setItem('xuehanyu.lang', l), lang);
        const p = await ctx.newPage();
        await p.route(u => !u.toString().startsWith(base), r => r.abort());
        await p.goto(`${base}/${page}`);
        await p.waitForTimeout(700);
        const out = await p.evaluate(() => (document.documentElement.scrollWidth <= innerWidth + 1 ? [] :
          [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).slice(0, 4).map(e => e.id || e.className || e.tagName)));
        assert.deepEqual(out, [], `${page} (${lang})`);
        if (page === 'lessons.html') {
          await p.click('#btnReview');
          assert.ok(await p.evaluate(() => document.getElementById('btnNext').getBoundingClientRect().right <= document.querySelector('.lesson-dock').getBoundingClientRect().right), `${lang}: the next button leaves the bar`);
        }
      } finally { await ctx.close(); }
    }));
  });
}

// ---------------------------------------------------------------------------
// Several tabs, small phones, names, keyboard: found by hand, kept fixed here
// ---------------------------------------------------------------------------
test('quiz: answers saved in another tab are taken in, not overwritten', { skip }, async () => {
  const { p, ctx } = await open('quiz.html', 'phone');
  try {
    const q = await ctx.newPage();
    await q.goto(base + '/quiz.html');
    await q.waitForSelector('#nextWords .nw');
    await q.evaluate(() => gradeWord(WORDS[0], true));
    await p.waitForFunction(() => cards[WORDS[0].slug]);
    await p.evaluate(() => gradeWord(WORDS[1], true));
    const saved = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('xuehanyu.srs.v1'))).length);
    assert.equal(saved, 2);
  } finally { await ctx.close(); }
});

test('quiz: the hub previews the next new words and says « 1 jour de suite »', { skip }, async () => {
  const { p, ctx, errors } = await open('quiz.html', 'phone');
  try {
    assert.equal(await p.$$eval('#nextWords .nw', e => e.length), 5);
    await p.evaluate(() => { Progress.add(1); updateHub(); });
    assert.match(await p.textContent('.stats'), /1\s*jour de suite/);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('quiz: on a 360 × 640 phone the picture and the four answers fit together, and « can’t listen » goes once answered', { skip }, async () => {
  const { p, ctx } = await open('quiz.html', 'phone');
  try {
    await p.setViewportSize({ width: 360, height: 640 });
    await p.click('.mode-tab[data-mode="img2word"]');
    await p.click('#startBtn');
    await p.waitForSelector('#choices .choice');
    const bottom = await p.$$eval('#choices .choice', c => Math.max(...c.map(x => x.getBoundingClientRect().bottom)));
    assert.ok(bottom <= 640, `the last answer ends at ${bottom}px`);
    await p.click('#sessionClose');
    await p.click('.mode-tab[data-mode="listen"]');
    await p.click('#startBtn');
    await p.click('#choices .choice');
    assert.equal(await p.isVisible('#cantListen'), false);
  } finally { await ctx.close(); }
});

test('lessons: 小雪 and 小雨 are shown as one first name, never as « small » + « snow »', { skip }, async () => {
  const { p, ctx, errors } = await open('lessons.html', 'phone');
  try {
    const chips = await p.$$eval('.exchange[data-i="0"] .chip', c => c.map(x => x.textContent));
    assert.ok(chips.includes('小雪') && !chips.includes('雪'), chips.join(' '));
    assert.match(await p.textContent('.vocab-item.name'), /小雪.*Xiǎo Xuě.*prénom/s);
    await p.click('.exchange[data-i="0"] .chip:has-text("小雪")');
    assert.match(await p.textContent('.word-pop'), /prénom/);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('lessons: every lesson of both levels has its picture', { skip }, async () => {
  const { p, ctx } = await open('lessons.html', 'phone');
  try {
    const bare = await p.evaluate(() => LEVELS.flatMap(n => SETS[n].lessons).filter(l => !wordPicture(COVERS[l.id] || '')).map(l => l.id));
    assert.deepEqual(bare, []);
  } finally { await ctx.close(); }
});

test('lessons: ticking, unticking and ticking a lesson counts its words once a day', { skip }, async () => {
  const { p, ctx } = await open('lessons.html', 'phone');
  try {
    const today = () => p.evaluate(() => Progress.today(Progress.load()));
    await p.click('#btnReview');
    const once = await today();
    assert.ok(once > 0);
    await p.click('#btnReview');
    await p.click('#btnReview');
    assert.equal(await today(), once);
  } finally { await ctx.close(); }
});

test('the address says the language: /en/ pages are English at once, the switch changes text, links and address without reloading', { skip: skip || (!existsSync(path.join(ROOT, 'en/quiz.html')) && 'pages non générées') }, async () => {
  for (const page of ['index.html', 'app.html', 'quiz.html', 'lessons.html']) {
    const { p, ctx, errors } = await open(`en/${page}`, 'phone');
    try {
      const look = () => p.evaluate(() => ({
        lang: document.documentElement.lang, path: location.pathname, title: document.title, canonical: document.querySelector('link[rel=canonical]').href,
        links: [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')).filter(h => !/^(https?:|mailto:)/.test(h)), kept: window.kept, stored: localStorage.getItem('xuehanyu.lang'),
        text: document.body.innerText,
      }));
      const en = await look();
      assert.deepEqual([en.lang, en.path, en.stored], ['en', `/en/${page}`, 'en'], page);
      assert.deepEqual(en.links.filter(h => !h.startsWith('/en/')), [], page);
      assert.doesNotMatch(en.text, /\b(les|des|mots|avec|une|dans|leçon|jour)\b/i, page);
      await p.evaluate(() => { window.kept = true; });
      await p.click('[data-lang="fr"]');
      const fr = await look();
      assert.deepEqual([fr.lang, fr.path, fr.stored, fr.kept], ['fr', `/${page}`, 'fr', true], page);
      assert.deepEqual(fr.links.filter(h => /^\/?en\//.test(h)), [], page);
      assert.notEqual(fr.title, en.title);
      assert.equal(fr.canonical, en.canonical.replace('/en/', '/'));
      await p.click('[data-lang="en"]');
      const back = await look();
      assert.deepEqual([back.path, back.title, back.canonical, back.text.length], [en.path, en.title, en.canonical, en.text.length], page);
      await p.goto(`${base}/${page}`);
      await p.waitForTimeout(500);
      assert.equal((await look()).path, `/en/${page}`, 'the choice is kept on the French address');
      assert.deepEqual(errors, [], page);
    } finally { await ctx.close(); }
  }
});

test('a French reader who opens an English link reads it in English and keeps French elsewhere', { skip: skip || (!existsSync(path.join(ROOT, 'en/quiz.html')) && 'pages non générées') }, async () => {
  const { p, ctx } = await open('quiz.html', 'phone');
  try {
    for (const [url, lang] of [['en/lessons.html', 'en'], ['en/texts/the-cat-and-the-milk.html', 'en'], ['lessons.html', 'fr'], ['textes/le-chat-et-le-lait.html', 'fr']]) {
      await p.goto(`${base}/${url}`);
      await p.waitForTimeout(400);
      assert.deepEqual([await p.getAttribute('html', 'lang'), new URL(p.url()).pathname], [lang, `/${url}`]);
    }
  } finally { await ctx.close(); }
});

test('lessons: ?lang=en opens the page in English, and the switch still works', { skip }, async () => {
  const { p, ctx } = await open('lessons.html?lang=en', 'phone');
  try {
    assert.equal(await p.getAttribute('html', 'lang'), 'en');
    assert.match(await p.textContent('#sandhiNote'), /3rd tones/);
    await p.click('.lang-switch [data-lang="fr"]');
    assert.equal(await p.getAttribute('html', 'lang'), 'fr');
    assert.match(await p.textContent('#sandhiNote'), /3es tons/);
  } finally { await ctx.close(); }
});

test('lessons → quiz: « Apprendre ces mots » learns the words of that lesson only', { skip }, async () => {
  const { p, ctx, errors } = await open('lessons.html', 'phone');
  try {
    await p.click('.lesson-vocab-head a');
    await p.waitForSelector('#focusLesson b');
    assert.equal(await p.textContent('#focusLesson b'), 'Se présenter');
    const outside = await p.evaluate(() => {
      const words = Examples.lessons.get('presentation').words;
      startSession('learn');
      return deck.filter(w => !words.includes(w.char)).map(w => w.char);
    });
    assert.deepEqual(outside, []);
    await p.evaluate(() => document.getElementById('sessionClose').click());      // sans voix sur la machine de test, un avis peut couvrir le bouton
    await p.click('#focusLesson button');
    assert.equal(await p.isVisible('#focusLesson'), false);
    assert.ok(!p.url().includes('lesson='));
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('film → quiz: ?text= learns the words of that text only, an unknown one falls back to the level', { skip }, async () => {
  const { p, ctx, errors } = await open('quiz.html?text=film-titanic', 'phone');
  try {
    await p.waitForSelector('#focusLesson b');
    assert.equal(await p.textContent('#focusLesson b'), 'Titanic');
    const outside = await p.evaluate(async () => {
      const film = (await (await fetch('texts/films.json')).json()).texts.find(x => x.id === 'film-titanic');
      const words = film.paragraphs.flat().flatMap(s => s.words);
      startSession('learn');
      return { n: deck.length, out: deck.filter(w => !words.includes(w.char)).map(w => w.char) };
    });
    assert.ok(outside.n >= 5);
    assert.deepEqual(outside.out, []);
    await p.goto(`${base}/quiz.html?text=film-nothing`);
    await p.waitForSelector('#learnBtn:not([disabled])');
    assert.equal(await p.isVisible('#focusLesson'), false);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

test('no page asks a third-party server for anything (the site promises « sans traçage »)', { skip }, async () => {
  for (const name of ['index.html', 'app.html', 'quiz.html', 'lessons.html']) {
    const ctx = await browser.newContext({ viewport: VIEWPORTS.phone, serviceWorkers: 'block' });
    try {
      const p = await ctx.newPage();
      const out = [];
      await p.route(u => !u.toString().startsWith(base), r => { out.push(new URL(r.request().url()).hostname); return r.abort(); });
      await p.goto(`${base}/${name}`);
      await p.waitForTimeout(900);
      assert.deepEqual([...new Set(out)].filter(h => h !== 'analytics.mintaka.cc'), [], name);      // our own anonymous counter
    } finally { await ctx.close(); }
  }
});

for (const [what, rx] of [['the data', /\.json$/], ['the whole site', /./]]) {
  test(`quiz: when the network stalls on ${what} (no error, no answer), the installed app opens from its cache`, { skip }, async () => {
    const ctx = await browser.newContext({ viewport: VIEWPORTS.phone });
    try {
      const p = await ctx.newPage();
      await p.route(u => !u.toString().startsWith(base), r => r.abort());
      await p.goto(`${base}/quiz.html`);
      await p.waitForFunction(() => navigator.serviceWorker.controller);
      stalled = rx;
      await p.goto(`${base}/quiz.html`, { waitUntil: 'commit', timeout: 15000 });
      await p.waitForSelector('.level-tab[data-level="2"]', { timeout: 15000 });
      await p.waitForSelector('#learnBtn:not([disabled])', { timeout: 5000 });
      await p.click('#learnBtn');
      await p.waitForSelector('.intro-card', { timeout: 5000 });
    } finally { stalled = null; await ctx.close(); }
  });
}

for (const [what, rx] of [['the data', /\.json$/], ['the scripts', /\.js$/], ['the whole site', /./]]) {
  test(`quiz: when ${what} stops halfway (headers received, then nothing), the installed app opens from its cache`, { skip }, async () => {
    const ctx = await browser.newContext({ viewport: VIEWPORTS.phone });
    try {
      const p = await ctx.newPage();
      await p.route(u => !u.toString().startsWith(base), r => r.abort());
      await p.goto(`${base}/quiz.html`);
      await p.waitForFunction(() => navigator.serviceWorker.controller);
      cut = rx;
      await p.goto(`${base}/quiz.html`, { waitUntil: 'commit', timeout: 15000 });
      await p.waitForSelector('.level-tab[data-level="2"]', { timeout: 15000 });
      await p.click('#learnBtn');
      await p.waitForSelector('.intro-card', { timeout: 5000 });
    } finally { cut = null; await ctx.close(); }
  });
}

/** Le quiz sans service worker ; `file` ne répond jamais au premier appel. */
async function stuckQuiz(file) {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.phone, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  let tries = 0;
  await p.route(u => !u.toString().startsWith(base), r => r.abort());
  await p.route(file, r => { if (++tries > 1) return r.continue(); });
  await p.goto(`${base}/quiz.html`, { waitUntil: 'commit' });
  return { p, ctx };
}

for (const file of ['**/hsk1/manifest.json', '**/lessons/hsk1.json', '**/quiz.js*']) {
  test(`quiz: coming back to the app loads it when ${file} is stuck`, { skip }, async () => {
    const { p, ctx } = await stuckQuiz(file);
    try {
      await p.waitForTimeout(file.includes('quiz.js') ? 3200 : 700);      // le secours laisse 3 s aux scripts
      assert.equal(await p.evaluate(() => document.documentElement.dataset.ready ?? null), null);
      await comeBack(p);
      await p.waitForSelector('html[data-ready] #nextWords canvas, html[data-ready] #nextWords img', { timeout: 4000 });
      await p.click('#learnBtn');
      await p.waitForSelector('.intro-card', { timeout: 2000 });
    } finally { await ctx.close(); }
  });
}

test('quiz: a failed load is tried again by itself', { skip }, async () => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.phone, serviceWorkers: 'block' });
  try {
    const p = await ctx.newPage();
    let tries = 0;
    await p.route(u => !u.toString().startsWith(base), r => r.abort());
    await p.route('**/hsk1/manifest.json', r => (++tries === 1 ? r.abort() : r.continue()));
    await p.goto(`${base}/quiz.html`);
    await p.waitForSelector('html[data-ready]', { timeout: 6000 });
    assert.equal(await p.textContent('#hubNote'), '');
  } finally { await ctx.close(); }
});

test('quiz: a load that ends late never disturbs a session already started', { skip }, async () => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.phone, serviceWorkers: 'block' });
  try {
    const p = await ctx.newPage();
    let held = null;
    await p.route(u => !u.toString().startsWith(base), r => r.abort());
    await p.route('**/hsk1/manifest.json', r => { if (held) return r.continue(); held = r; });
    await p.goto(`${base}/quiz.html`);
    await p.waitForTimeout(300);
    await comeBack(p);
    await p.waitForSelector('html[data-ready]');
    await p.click('#learnBtn');
    const word = await p.textContent('.intro-card .flash-hanzi');
    await held.continue();
    await p.waitForTimeout(600);
    assert.equal(await p.textContent('.intro-card .flash-hanzi'), word);
  } finally { await ctx.close(); }
});

test('quiz: a failed load is tried again when the learner taps the button', { skip }, async () => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.phone, serviceWorkers: 'block' });
  try {
    const p = await ctx.newPage();
    await p.route(u => !u.toString().startsWith(base), r => r.abort());
    await p.route('**/manifest.json', r => r.abort());
    await p.goto(`${base}/quiz.html`);
    await p.waitForFunction(() => document.getElementById('hubNote').textContent === 'Erreur de chargement');
    await p.unroute('**/manifest.json');
    await p.click('#startBtn');
    await p.waitForSelector('.level-tab[data-level="2"]', { timeout: 5000 });
  } finally { await ctx.close(); }
});

test('quiz: the hub at rest animates nothing; a tap animates one word, then it rests again', { skip }, async () => {
  const { p, ctx, errors } = await open('quiz.html', 'phone');
  try {
    await p.waitForSelector('#nextWords canvas');
    assert.equal(await p.evaluate(() => Scenes.playing()), 0);
    const blank = await p.evaluate(() => { const c = document.querySelector('#nextWords canvas'); return !c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 !== 3 && v < 200); });
    assert.equal(blank, false, 'the still picture is empty');
    await p.click('#nextWords .nw:has(canvas)');
    assert.equal(await p.evaluate(() => Scenes.playing()), 1);
    await p.waitForFunction(() => Scenes.playing() === 0, null, { timeout: 9000 });
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

const READING = ['films/index.html', 'films/titanic.html', 'textes/index.html', 'textes/le-chat-et-le-lait.html', 'dialogues/index.html', 'dialogues/h2-cafe.html', 'grammaire/index.html', 'grammaire/hsk1-shi.html'];
test('reading pages: the FR / EN switch translates the page, shows one translation, and is remembered', { skip: skip || (!existsSync(path.join(ROOT, 'films/titanic.html')) && 'pages non générées') }, async () => {
  const { p, ctx, errors } = await open('films/titanic.html', 'phone');
  try {
    const shown = sel => p.$$eval(sel, e => e.filter(x => x.offsetParent).length);
    assert.ok(await shown('.tr-fr') > 0);
    assert.equal(await shown('.tr-en'), 0);
    await p.click('.lang-switch [data-lang="en"]');
    await p.waitForURL('**/en/films/titanic.html');
    assert.equal(await shown('.tr-fr'), 0);
    assert.ok(await shown('.tr-en') > 0);
    assert.equal(await p.textContent('#playAll span'), 'Listen to all');
    await p.click('[data-toggle="tr"]');
    assert.equal(await shown('.tr-en'), 0);
    for (const page of READING) {
      await p.goto(`${base}/${page}`, { waitUntil: 'commit' });          // l'anglais est retenu : la page française mène à sa jumelle
      await p.waitForURL('**/en/**');
      assert.equal(await p.getAttribute('html', 'lang'), 'en', page);
      // plus un mot de français visible, et le chinois toujours marqué
      const left = await p.evaluate(() => {
        const fr = /[éèêàçù«»]|\b(les|des|mots|avec|une|dans|pour|du|et)\b/i, bad = [];
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n; (n = w.nextNode());) {
          const e = n.parentElement, s = n.data.trim();
          if (!s || !e.offsetParent || e.closest('script, .py, .read-py, .lang-switch, [lang^="zh"]')) continue;
          if (fr.test(s.replace(/Amélie|café/g, '')) || /[\u4e00-\u9fff]/.test(s)) bad.push(s.slice(0, 80));
        }
        return bad;
      });
      assert.deepEqual(left, [], page);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${page}: overflow`);
    }
    await p.click('.lang-switch [data-lang="fr"]');
    await p.waitForURL('**/grammaire/hsk1-shi.html');
    assert.match(await p.textContent('h1'), /是\s: être/);
    assert.deepEqual(errors, []);
  } finally { await ctx.close(); }
});

async function lessonPage(prepare) {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.phone, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  await p.route(u => !u.toString().startsWith(base), r => r.abort());
  await p.route('**/audio/**', r => r.abort());
  await prepare(p);
  await p.goto(`${base}/lessons.html`);
  return { p, ctx };
}
const comeBack = p => p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });

test('lessons: a failed load is tried again by itself', { skip }, async () => {
  let tries = 0;
  const { p, ctx } = await lessonPage(p => p.route('**/lessons/hsk1.json', r => ++tries === 1 ? r.abort() : r.continue()));
  try {
    await p.waitForSelector('.loading[data-i18n="loadError"]');
    await p.waitForSelector('.exchange', { timeout: 6000 });
    assert.equal(tries, 2);
    const twice = await p.evaluate(() => GRAMMAR.length - new Set(GRAMMAR.map(g => g.id)).size);
    assert.equal(twice, 0, 'grammar points loaded twice');
  } finally { await ctx.close(); }
});

test('lessons: coming back to the app shows the lesson when the first load is stuck, or when it was emptied', { skip }, async () => {
  let tries = 0;
  const { p, ctx } = await lessonPage(p => p.route('**/lessons/hsk1.json', r => { if (++tries > 1) return r.continue(); }));   // le premier appel ne répond jamais
  try {
    await p.waitForTimeout(500);
    assert.equal(await p.$$eval('.exchange', l => l.length), 0);
    await comeBack(p);
    await p.waitForSelector('.exchange', { timeout: 2000 });
    await p.evaluate(() => { dialogue.innerHTML = ''; });
    await comeBack(p);
    assert.ok(await p.$$eval('.exchange', l => l.length) > 0);
  } finally { await ctx.close(); }
});

test('lessons: network stuck, the cached copy is shown after a few seconds', { skip }, async () => {
  const { p, ctx } = await lessonPage(() => {});
  try {
    await p.waitForSelector('.exchange');
    await p.evaluate(async () => {
      const c = await caches.open('test');
      await c.addAll([1, 2].flatMap(n => ['', '-vocab', '-grammar'].map(f => `lessons/hsk${n}${f}.json`)));
    });
    await p.route('**/lessons/*.json', () => {});
    await p.reload();
    await p.waitForSelector('.exchange', { timeout: 6000 });
  } finally { await ctx.close(); }
});
