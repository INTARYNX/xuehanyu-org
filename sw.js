// Service worker: makes the app usable offline once visited.
// - same-origin pages, scripts, styles and data: network first, cache as fallback (also when the network stalls)
// - images and pinned CDN assets: cache first (they never change in place)
// Bump VERSION to drop every cached file (the shell is then fetched past the HTTP cache).
const VERSION = 'v38';
const CACHE = 'xuehanyu-' + VERSION;
const SHELL = [
  './', 'app.html', 'quiz.html', 'lessons.html',
  'index.css', 'index.js', 'style.css', 'quiz.css', 'lessons.css', 'remind.css', 'home-bar.css',
  'app.js', 'word-detail.js', 'word-fixes.js', 'word-readings.js', 'fr-typos.js', 'lang.js', 'load.js', 'examples.js', 'practice.js', 'dict-search.js', 'scenes-kit.js', 'scenes.js', 'quiz.js', 'lessons.js', 'lessons-pinyin.js', 'srs.js', 'progress.js', 'pwa.js', 'speech.js', 'confetti.js', 'tone-dsp.js',
  'vendor/fontawesome/all.min.css', 'vendor/fontawesome/webfonts/fa-solid-900.woff2', 'vendor/fontawesome/webfonts/fa-regular-400.woff2', 'vendor/hanzi-writer.min.js',
  'fonts/manrope.css', 'fonts/manrope-latin-wght-normal.woff2', 'fonts/manrope-latin-ext-wght-normal.woff2', 'fonts/brand-zh.woff2',
  'data/hsk1.json', 'data/hsk2.json',
  'lessons/hsk1.json', 'lessons/hsk1-vocab.json', 'lessons/hsk1-grammar.json', 'lessons/hsk2.json', 'lessons/hsk2-vocab.json', 'lessons/hsk2-grammar.json',
  'assets/img/index.json', 'assets/img/hsk1/manifest.json', 'assets/img/hsk2/manifest.json', 'audio/index.json'
];

// Les pages anglaises sont générées (scripts/build-seo.mjs) : leur absence sur une copie de travail n'empêche pas l'installation.
const ENGLISH = ['en/', 'en/app.html', 'en/quiz.html', 'en/lessons.html'];

self.addEventListener('install', e => {
  const fresh = u => new Request(u, { cache: 'reload' });
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(fresh)).then(() => Promise.allSettled(ENGLISH.map(u => c.add(fresh(u)))))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function store(req, res) {
  if (res && (res.ok || res.type === 'opaque')) (await caches.open(CACHE)).put(req, res.clone());
  return res;
}

/**
 * Réseau d'abord, mais sans l'attendre sans fin : sur un téléphone, une connexion figée ne renvoie ni réponse ni
 * erreur, et la page restait vide alors que tout était en cache. Passé le délai, on sert le cache ; la réponse, si elle
 * arrive, le met à jour. Une réponse ne compte que reçue en entier : figée au milieu d'un fichier, elle bloquait la page
 * pour toujours (script ou données à moitié lus). Pendant les secondes qui suivent, les autres fichiers ne refont pas l'attente.
 */
const PATIENCE = 2000, PATIENCE_OTHER_VERSION = 5000, SLOW_FOR = 15000;
let slowUntil = 0;
async function networkFirst(req, url) {
  const exact = () => caches.match(req);
  const any = async () => (await exact()) || caches.match(req, { ignoreSearch: true });
  const net = fetch(req).then(async res => {
    await res.clone().arrayBuffer();
    slowUntil = 0;
    return store(req, res);
  })
    .catch(async () => (await any()) || Response.error());
  const late = (async () => {
    // un script en cache sous une autre version (?v=) : on laisse plus de temps au bon
    const wait = Date.now() < slowUntil ? 0 : url.searchParams.has('v') && !(await exact()) ? PATIENCE_OTHER_VERSION : PATIENCE;
    await new Promise(ok => setTimeout(ok, wait));
    const hit = await any();
    if (!hit) return net;
    slowUntil = Date.now() + SLOW_FOR;
    return hit;
  })();
  return Promise.race([net, late]);
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith('http')) return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  if (sameOrigin && url.pathname.startsWith('/api/')) return;   // backend des rappels : jamais en cache
  if (url.hostname === 'analytics.mintaka.cc') return;          // mesure d'audience : toujours la version du serveur

  const fixed = sameOrigin && /^\/(audio\/[ltw]|strokes|fonts|vendor\/fontawesome\/webfonts)\//.test(url.pathname);     // ne changent pas sous le même nom
  if (!sameOrigin || req.destination === 'image' || fixed) {
    e.respondWith(caches.match(req).then(hit => hit || networkFirst(req, url)));     // hors ligne ou réseau figé : mieux vaut l'ancienne version que rien
    return;
  }
  e.respondWith(networkFirst(req, url));
});

// ---------------------------------------------------------------- push (rappel quotidien)
// Le serveur envoie { title, body, url }. iOS et Chrome exigent qu'une notification soit
// affichée à chaque push reçu (userVisibleOnly), sinon l'abonnement est révoqué.
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch {}
  e.waitUntil(self.registration.showNotification(d.title || '学汉语', {
    body: d.body || '',
    icon: '/android-chrome-192x192.png',
    tag: 'daily-reminder',
    data: { url: d.url || '/quiz.html' },
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const target = new URL((e.notification.data && e.notification.data.url) || '/quiz.html', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const open = list.find(c => c.url.startsWith(self.location.origin));
    if (open) return open.navigate(target).then(c => (c || open).focus()).catch(() => self.clients.openWindow(target));
    return self.clients.openWindow(target);
  }));
});

// Le navigateur a renouvelé l'abonnement : on prévient le serveur pour ne pas perdre le rappel.
self.addEventListener('pushsubscriptionchange', e => {
  e.waitUntil((async () => {
    const { key } = await (await fetch('/api/push/key')).json();
    const pad = '='.repeat((4 - (key.length % 4)) % 4);
    const bytes = Uint8Array.from(atob((key + pad).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const sub = await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
    await fetch('/api/push/resubscribe', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ old: e.oldSubscription && e.oldSubscription.endpoint, subscription: sub.toJSON() }),
    });
  })().catch(() => {}));
});
