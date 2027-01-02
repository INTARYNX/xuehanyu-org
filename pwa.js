// =========================================================================
// PWA — installation de l'app et rappel quotidien (notifications push).
// Tout se règle depuis la cloche en haut à droite de chaque page (styles : remind.css).
// Logique pure en haut (testée dans tests/pwa.test.mjs), DOM et réseau en bas.
//
// iPhone/iPad : le push web n'existe QUE pour une app ajoutée à l'écran d'accueil
// (iOS 16.4+). Dans un onglet Safari il n'y a ni `PushManager` ni invite d'installation :
// on montre donc les étapes à la main, puis le rappel devient disponible une fois
// l'app ouverte depuis son icône.
// Le serveur (server/push_server.py) ne reçoit que l'abonnement push, l'heure choisie,
// le fuseau, la langue et l'activité du jour — ni compte, ni identité.
// =========================================================================
const Pwa = (() => {
  const API = '/api/push';
  const STORE = 'xuehanyu.remind.v1';
  const DEFAULT_TIME = '19:00';

  const isIOS = (ua = '', platform = '', touchPoints = 0) =>
    /iPad|iPhone|iPod/.test(ua) || (platform === 'MacIntel' && touchPoints > 1);
  const isAndroid = (ua = '') => /Android/i.test(ua);

  /**
   * Ce que l'écran doit proposer.
   *   install : 'done' (déjà installée) | 'prompt' (bouton natif) | 'ios' (étapes manuelles)
   *             | 'menu' (Android sans invite : menu du navigateur) | 'none'
   *   push    : 'needs-install' (iOS, onglet Safari) | 'unsupported' | 'denied' | 'on' | 'off'
   */
  function decide(env) {
    const ios = isIOS(env.ua, env.platform, env.touchPoints);
    let install = 'none';
    if (env.standalone) install = 'done';
    else if (env.canPrompt) install = 'prompt';
    else if (ios) install = 'ios';
    else if (isAndroid(env.ua)) install = 'menu';

    let push;
    if (ios && !env.standalone) push = 'needs-install';
    else if (!(env.hasSW && env.hasPush && env.hasNotification)) push = 'unsupported';
    else if (env.permission === 'denied') push = 'denied';
    else if (env.permission === 'granted' && env.subscribed) push = 'on';
    else push = 'off';

    return { ios, install, push, visible: install !== 'none' && install !== 'done' || push !== 'unsupported' };
  }

  /** Clé publique VAPID (base64url) -> Uint8Array pour pushManager.subscribe. */
  function urlB64ToBytes(b64) {
    const pad = '='.repeat((4 - (b64.length % 4)) % 4);
    const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(raw, c => c.charCodeAt(0));
  }

  const validTime = v => /^([01]\d|2[0-3]):[0-5]\d$/.test(v || '');

  const T = {
    fr: {
      title: 'Rappel quotidien',
      bell: 'Notifications',
      bellOn: 'Notifications : rappel actif',
      close: 'Fermer',
      intro: "Une notification à l'heure de ton choix, seulement si tu n'as pas encore pratiqué aujourd'hui.",
      installBtn: "Installer l'app",
      installMenu: "Pour installer l'app : menu ⋮ du navigateur, puis « Installer l'application » ou « Ajouter à l'écran d'accueil ».",
      iosTitle: "Sur iPhone, installe d'abord l'app :",
      iosStep1: 'Touche <b>Partager</b> en bas de Safari',
      iosStep2: 'Choisis <b>Sur l\'écran d\'accueil</b>',
      iosStep3: "Ouvre 学汉语 depuis son icône : le rappel s'active alors ici",
      time: 'Heure du rappel',
      enable: 'Activer le rappel',
      disable: 'Désactiver',
      retry: 'Réessayer',
      on: 'Rappel actif tous les jours à',
      denied: "Les notifications sont bloquées pour ce site. Autorise-les dans les réglages du navigateur, puis reviens ici.",
      error: "Impossible d'activer le rappel pour le moment. Réessaie plus tard.",
      done: 'Rappel activé.',
      off: 'Rappel désactivé.',
    },
    en: {
      title: 'Daily reminder',
      bell: 'Notifications',
      bellOn: 'Notifications: reminder on',
      close: 'Close',
      intro: "A notification at the time you choose, only if you haven't practised yet today.",
      installBtn: 'Install the app',
      installMenu: 'To install the app: browser menu ⋮, then “Install app” or “Add to Home screen”.',
      iosTitle: 'On iPhone, install the app first:',
      iosStep1: 'Tap <b>Share</b> at the bottom of Safari',
      iosStep2: 'Choose <b>Add to Home Screen</b>',
      iosStep3: 'Open 学汉语 from its icon: the reminder can then be enabled here',
      time: 'Reminder time',
      enable: 'Turn on the reminder',
      disable: 'Turn off',
      retry: 'Try again',
      on: 'Reminder on, every day at',
      denied: 'Notifications are blocked for this site. Allow them in the browser settings, then come back.',
      error: "Couldn't turn the reminder on right now. Please try again later.",
      done: 'Reminder on.',
      off: 'Reminder off.',
    },
  };

  return { decide, urlB64ToBytes, validTime, isIOS, T, API, STORE, DEFAULT_TIME };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Pwa;

// ------------------------------------------------------------------ DOM
if (typeof document !== 'undefined') (() => {
  const $ = id => document.getElementById(id);
  // En haut à droite : à côté du choix de langue (pages de l'app et page d'accueil).
  const langBox = document.querySelector('.header-right .lang-switch, .masthead .lang-toggle, .masthead .lang-switch');
  if (!langBox) return;

  const ICON = d => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  const group = document.createElement('div');
  group.className = 'remind-group';
  langBox.replaceWith(group);
  group.append(langBox);
  group.insertAdjacentHTML('beforeend', `<button type="button" class="remind-bell" id="remindBell" aria-haspopup="dialog" aria-expanded="false" aria-controls="remindCard" hidden>${ICON('M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0')}</button>`);
  // Dans <body> : ni l'en-tête ni la barre d'onglets ne peuvent le recouvrir.
  document.body.insertAdjacentHTML('beforeend', `
    <div class="remind-panel" id="remindCard" role="dialog" aria-labelledby="remindTitle" hidden>
      <div class="remind-head"><h2 id="remindTitle"></h2><button type="button" class="remind-close" id="remindClose">${ICON('M6 6l12 12M18 6L6 18')}</button></div>
      <p class="remind-text" id="remindText"></p>
      <div class="remind-steps" id="remindSteps" hidden></div>
      <div class="remind-row" id="remindTimeRow" hidden>
        <label for="remindTime" id="remindTimeLabel"></label>
        <input type="time" id="remindTime" value="19:00">
      </div>
      <div class="remind-actions">
        <button type="button" class="remind-btn" id="installBtn" hidden></button>
        <button type="button" class="remind-btn primary" id="remindBtn" hidden></button>
      </div>
      <p class="remind-note" id="remindNote" role="status" aria-live="polite"></p>
    </div>`);
  const card = $('remindCard'), bell = $('remindBell'), closeBtn = $('remindClose');
  const els = {
    title: $('remindTitle'), text: $('remindText'), steps: $('remindSteps'),
    timeRow: $('remindTimeRow'), timeLabel: $('remindTimeLabel'), time: $('remindTime'),
    install: $('installBtn'), btn: $('remindBtn'), note: $('remindNote'),
  };

  let deferredPrompt = null;
  let subscribed = false;
  let busy = false;
  let answer = '-';                 // dernière réponse à une demande d'autorisation
  let message = '';

  const lang = () => (document.documentElement.lang === 'en' ? 'en' : 'fr');
  const tr = () => Pwa.T[lang()];
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  function readStore() {
    try { return JSON.parse(localStorage.getItem(Pwa.STORE)) || {}; } catch { return {}; }
  }
  function writeStore(v) {
    try { localStorage.setItem(Pwa.STORE, JSON.stringify(v)); } catch {}
  }

  const env = () => ({
    ua: navigator.userAgent, platform: navigator.platform, touchPoints: navigator.maxTouchPoints,
    standalone: standalone(), canPrompt: !!deferredPrompt,
    hasSW: 'serviceWorker' in navigator, hasPush: 'PushManager' in window, hasNotification: 'Notification' in window,
    permission: 'Notification' in window ? Notification.permission : 'default',
    subscribed,
  });

  function render() {
    const t = tr();
    const d = Pwa.decide(env());
    bell.hidden = !d.visible;
    bell.classList.toggle('on', d.push === 'on');
    bell.setAttribute('aria-label', d.push === 'on' ? t.bellOn : t.bell);
    bell.title = t.bell;
    closeBtn.setAttribute('aria-label', t.close);
    if (!d.visible) { open(false); return; }

    els.title.textContent = t.title;
    const time = readStore().time || Pwa.DEFAULT_TIME;
    els.text.textContent = d.push === 'on' ? `${t.on} ${time}.` : t.intro;

    // étapes iPhone
    const showSteps = d.install === 'ios';
    els.steps.hidden = !showSteps;
    if (showSteps) {
      els.steps.innerHTML = `<p><b>${t.iosTitle}</b></p><ol><li>${t.iosStep1}</li><li>${t.iosStep2}</li><li>${t.iosStep3}</li></ol>`;
    } else if (d.install === 'menu') {
      els.steps.hidden = false;
      els.steps.innerHTML = `<p>${t.installMenu}</p>`;
    }

    els.install.hidden = d.install !== 'prompt';
    els.install.textContent = t.installBtn;

    els.timeRow.hidden = !(d.push === 'off' || d.push === 'on');
    els.timeLabel.textContent = t.time;
    els.time.value = time;
    // bloqué : on garde un bouton, l'autorisation a pu être rendue dans les réglages depuis
    els.btn.hidden = !(d.push === 'off' || d.push === 'on' || d.push === 'denied');
    els.btn.disabled = busy;
    els.btn.textContent = d.push === 'on' ? t.disable : d.push === 'denied' ? t.retry : t.enable;
    els.btn.classList.toggle('primary', d.push !== 'on');
    els.note.textContent = d.push === 'denied' ? t.denied : message;
    if (d.push === 'denied') diagnose();
  }

  // Ce que répond le navigateur, affiché quand il dit « bloqué » : une capture suffit alors pour savoir d'où vient le refus.
  async function diagnose() {
    const query = await navigator.permissions?.query({ name: 'notifications' }).then(s => s.state).catch(e => e.name);
    const chrome = (navigator.userAgent.match(/(?:Chrome|Firefox|Version)\/(\d+)/) || [])[0] || '?';
    if (Notification.permission !== 'denied') return render();
    els.note.textContent = `${tr().denied} [${location.host} · ${standalone() ? 'app' : 'onglet'} · ${chrome} · permission=${Notification.permission} · demande=${answer} · query=${query}]`;
  }

  function open(show) {
    if (!show) message = '';
    card.hidden = !show;
    bell.setAttribute('aria-expanded', String(show));
    if (!show) return;
    const r = bell.getBoundingClientRect();
    card.style.top = `${Math.round(r.bottom + 8)}px`;
    card.style.right = `${Math.max(8, Math.round(document.documentElement.clientWidth - r.right))}px`;
    card.style.maxHeight = `calc(100dvh - ${Math.round(r.bottom + 16)}px)`;
  }
  bell.addEventListener('click', () => { open(card.hidden); render(); });
  closeBtn.addEventListener('click', () => { open(false); bell.focus(); });
  document.addEventListener('pointerdown', e => { if (!card.hidden && !card.contains(e.target) && !bell.contains(e.target)) open(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !card.hidden) { open(false); bell.focus(); } });
  addEventListener('resize', () => { if (!card.hidden) open(true); });

  function activity() {
    if (typeof Progress === 'undefined') return {};
    const st = Progress.load();
    return { day: Progress.dayKey(), today: Progress.today(st), streak: Progress.streak(st) };
  }

  async function post(path, body, keepalive = false) {
    const res = await fetch(Pwa.API + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive,
    });
    if (!res.ok) throw new Error(path + ' ' + res.status);
    return res;
  }

  async function currentSub() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
    const reg = await navigator.serviceWorker.ready;
    return reg.pushManager.getSubscription();
  }

  async function register(sub, time) {
    await post('/subscribe', {
      subscription: sub.toJSON(), time,
      tz: Intl.DateTimeFormat().resolvedOptions().timeZone, lang: lang(), ...activity(),
    });
  }

  async function enable() {
    const t = tr();
    const time = Pwa.validTime(els.time.value) ? els.time.value : Pwa.DEFAULT_TIME;
    busy = true; message = ''; render();
    try {
      answer = await Notification.requestPermission();
      if (answer !== 'granted') { busy = false; render(); return; }
      const reg = await navigator.serviceWorker.ready;
      const { key } = await (await fetch(Pwa.API + '/key')).json();
      let sub = await reg.pushManager.getSubscription();
      try {
        sub = sub || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Pwa.urlB64ToBytes(key) });
      } catch (err) {
        // clé serveur différente de celle de l'ancien abonnement : on repart de zéro
        const old = await reg.pushManager.getSubscription();
        if (old) await old.unsubscribe();
        sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Pwa.urlB64ToBytes(key) });
      }
      await register(sub, time);
      writeStore({ on: true, time });
      subscribed = true;
      message = t.done;
    } catch (err) {
      console.error('reminder', err);
      message = t.error;
    }
    busy = false; render();
  }

  async function disable() {
    busy = true; message = ''; render();
    try {
      const sub = await currentSub();
      if (sub) {
        await post('/unsubscribe', { endpoint: sub.endpoint }).catch(() => {});
        await sub.unsubscribe();
      }
      writeStore({ ...readStore(), on: false });
      subscribed = false;
      message = tr().off;
    } catch (err) {
      console.error('reminder', err);
      message = tr().error;
    }
    busy = false; render();
  }

  els.btn.addEventListener('click', () => (subscribed && Notification.permission === 'granted' ? disable() : enable()));
  // de retour des réglages : l'autorisation a pu changer
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
  navigator.permissions?.query({ name: 'notifications' }).then(st => { st.onchange = render; }).catch(() => {});

  els.time.addEventListener('change', async () => {
    if (!Pwa.validTime(els.time.value)) return;
    writeStore({ ...readStore(), time: els.time.value });
    if (subscribed) {
      try { const sub = await currentSub(); if (sub) await register(sub, els.time.value); } catch (err) { console.error(err); }
    }
    render();
  });

  els.install.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice.catch(() => {});
    deferredPrompt = null;
    render();
  });

  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; render(); });
  window.addEventListener('appinstalled', () => { deferredPrompt = null; render(); });
  let shownLang = lang();
  new MutationObserver(async () => {
    if (lang() === shownLang) return;
    shownLang = lang();
    message = ''; render();
    if (subscribed) { try { const sub = await currentSub(); if (sub) await register(sub, readStore().time || Pwa.DEFAULT_TIME); } catch {} }
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  // L'activité du jour (une réponse suffit) coupe le rappel du jour : on la signale au serveur.
  let syncTimer = null;
  if (typeof Progress !== 'undefined') {
    Progress.setOnSave(() => {
      if (!subscribed) return;
      clearTimeout(syncTimer);
      syncTimer = setTimeout(async () => {
        try {
          const sub = await currentSub();
          if (sub) await post('/activity', { endpoint: sub.endpoint, ...activity() }, true);
        } catch {}
      }, 1500);
    });
  }

  render();
  currentSub().then(sub => {
    subscribed = !!sub && Notification.permission === 'granted' && readStore().on !== false;
    render();
    // pratique faite sur une page qui n'a pas pu la signaler (hors ligne, autre onglet) : on rattrape
    const a = activity();
    if (subscribed && a.today > 0) post('/activity', { endpoint: sub.endpoint, ...a }).catch(() => {});
  }).catch(() => {});
})();
