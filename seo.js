'use strict';
// Pages de lecture générées (textes/, films/, dialogues/, grammaire/) : choisir le français ou l'anglais, afficher ou
// masquer le pinyin et la traduction, écouter une phrase ou tout le texte, imprimer. Sans JavaScript, tout le contenu reste affiché.
(() => {
  const isEn = () => document.documentElement.lang === 'en';
  const frTitle = document.title;
  let relabel = () => {};                                            // le bouton d'écoute change de texte en cours de lecture
  function setLang(l) {
    Lang.set(l);
    document.title = (l === 'en' && document.querySelector('.seo-main')?.dataset.titleEn) || frTitle;
    relabel();
  }
  document.querySelectorAll('.lang-switch button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));
  setLang(Lang.get());

  const main = document.querySelector('.seo-main'), tools = document.querySelector('.read-tools');
  if (!main || !tools) return;
  tools.hidden = false;

  const KEY = 'xuehanyu.reading';
  let hidden = [];
  try { hidden = JSON.parse(localStorage.getItem(KEY)) || []; } catch {}
  if (hidden.includes('fr') && hidden.includes('en')) hidden.push('tr');       // ancien réglage : un bouton par langue
  hidden = ['py', 'tr'].filter(k => hidden.includes(k));
  const show = () => tools.querySelectorAll('[data-toggle]').forEach(b => {
    const off = hidden.includes(b.dataset.toggle);
    b.setAttribute('aria-pressed', String(!off));
    main.classList.toggle(`no-${b.dataset.toggle}`, off);
  });
  show();
  tools.addEventListener('click', e => {
    const k = e.target.closest('[data-toggle]')?.dataset.toggle;
    if (!k) return;
    hidden = hidden.includes(k) ? hidden.filter(x => x !== k) : [...hidden, k];
    try { localStorage.setItem(KEY, JSON.stringify(hidden)); } catch {}
    show();
  });
  document.getElementById('printPage').addEventListener('click', () => print());

  // Écoute : un clic sur la phrase en cours l'arrête ; « Tout écouter » enchaîne les phrases de la première liste à la dernière.
  const all = document.getElementById('playAll'), label = all.querySelector('span'), icon = all.querySelector('i');
  let run = 0, current = null;
  all.hidden = !main.querySelector('.say');                         // phrases pas encore enregistrées
  function light(b) {
    if (current) current.closest('.ph').classList.remove('on');
    current = b;
    if (b) b.closest('.ph').classList.add('on');
  }
  function reading(on) { label.textContent = isEn() ? (on ? 'Stop' : 'Listen to all') : (on ? 'Arrêter' : 'Tout écouter'); icon.className = `fa-solid ${on ? 'fa-stop' : 'fa-play'}`; all.dataset.on = on ? '1' : ''; }
  relabel = () => reading(!!all.dataset.on);
  relabel();
  function stop() { run++; Speech.stop(); light(null); reading(false); }
  const speak = b => { light(b); return Speech.speak(b.dataset.text, { src: b.dataset.src }); };

  main.addEventListener('click', async e => {
    const b = e.target.closest('.say');
    if (!b) return;
    const again = b === current;
    stop();
    if (again) return;
    const mine = run;
    await speak(b);
    if (mine === run) light(null);
  });
  all.addEventListener('click', async () => {
    if (all.dataset.on) return stop();
    stop();
    reading(true);
    const mine = run;
    for (const b of main.querySelectorAll('.say')) {
      const r = await speak(b);
      if (mine !== run) return;
      if (r === 'no-voice') break;
      b.closest('.ph').scrollIntoView({ block: 'nearest' });
      await new Promise(ok => setTimeout(ok, 450));
      if (mine !== run) return;
    }
    stop();
  });
})();
