// =========================================================================
// LANG — la langue de l'interface (fr / en). À charger avant le script de la page. Les boutons sont ceux de `.lang-switch`.
// Chaque page a deux adresses : /quiz.html en français, /en/quiz.html en anglais (écrite par scripts/build-seo.mjs).
// Changer de langue ici ne recharge rien, pour garder la séance en cours : les textes et l'adresse changent sur place.
// =========================================================================
const Lang = (() => {
  const KEY = 'xuehanyu.lang';
  const stored = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const store = l => { try { localStorage.setItem(KEY, l); } catch {} };
  const PAGE = document.documentElement.lang === 'en' ? 'en' : 'fr';
  // anciens liens : ?lang=en
  let forced = null;
  try { const p = new URLSearchParams(location.search).get('lang'); if (p === 'fr' || p === 'en') forced = p; } catch {}
  let now = null;
  /** L'adresse l'emporte ; sur une adresse française, celui qui a choisi l'anglais le garde. */
  const get = () => now || forced || (PAGE === 'en' || stored() === 'en' ? 'en' : 'fr');
  if (!stored()) store(get());

  /**
   * Petits textes fixes d'une page, traduits dans le HTML même : `data-en="…"` pour le texte d'un élément,
   * `data-en-html="…"` s'il contient des balises (caractères chinois marqués, liens), `data-en-label`, `-content` et `-href` pour
   * ses attributs. Le français est celui de la page, gardé au premier passage ; une page de /en/ le porte en `data-fr…`.
   */
  const KINDS = [
    ['', 'en', 'fr', e => e.textContent, (e, v) => { e.textContent = v; }],
    ['-html', 'enHtml', 'frHtml', e => e.innerHTML, (e, v) => { e.innerHTML = v; }],
    ...[['-label', 'Label', 'aria-label'], ['-content', 'Content', 'content'], ['-href', 'Href', 'href']]
      .map(([sel, k, attr]) => [sel, 'en' + k, 'fr' + k, e => e.getAttribute(attr), (e, v) => e.setAttribute(attr, v)]),
  ];
  function fixed(l) {
    for (const [sel, en, fr, read, write] of KINDS) {
      document.querySelectorAll(`[data-en${sel}]`).forEach(e => {
        e.dataset[fr] ??= read(e);
        write(e, l === 'en' ? e.dataset[en] : e.dataset[fr]);
      });
    }
  }

  /** L'adresse de la page dans la langue `l`. */
  const twin = l => { const p = location.pathname.replace(/^\/en\//, '/'); return l === 'en' ? '/en' + p : p; };

  /** Met la page (<html lang>, boutons, textes fixes, adresse) dans la langue `l`, et la retient si c'est un choix. */
  function set(l) {
    if (l !== get()) store(l);
    now = l;
    try {
      const u = new URL(location.href);
      if (u.searchParams.has('lang')) u.searchParams.delete('lang');
      u.pathname = twin(l);
      if (u.href !== location.href) history.replaceState(history.state, '', u);
      const canonical = document.querySelector('link[rel="canonical"]');
      if (canonical) canonical.href = new URL(twin(l).replace(/index\.html$/, ''), canonical.href).href;
    } catch {}
    document.documentElement.lang = l;
    fixed(l);
    document.querySelectorAll('.lang-switch button').forEach(b => {
      b.classList.toggle('active', b.dataset.lang === l);
      b.setAttribute('aria-pressed', String(b.dataset.lang === l));
    });
  }
  /** Une page de l'app dans la langue en cours : url('quiz.html?lesson=x'). */
  const url = p => (get() === 'en' ? '/en/' : '/') + p;
  return { get, set, url };
})();
