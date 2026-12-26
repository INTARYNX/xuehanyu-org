// =========================================================================
// LANG — la langue de l'interface (fr / en), la même d'une page à l'autre.
// À charger avant le script de la page. Les boutons sont ceux de `.lang-switch`.
// =========================================================================
const Lang = (() => {
  const KEY = 'xuehanyu.lang';
  // un lien peut imposer la langue : ?lang=en
  let forced = null;
  try { const p = new URLSearchParams(location.search).get('lang'); if (p === 'fr' || p === 'en') forced = p; } catch {}
  const get = () => { if (forced) return forced; try { return localStorage.getItem(KEY) === 'en' ? 'en' : 'fr'; } catch { return 'fr'; } };
  /**
   * Petits textes fixes d'une page, traduits dans le HTML même : `data-en="…"` pour le texte d'un élément,
   * `data-en-html="…"` s'il contient des balises (caractères chinois marqués, liens), `data-en-label="…"` pour son aria-label. Le français est celui de la page, gardé au premier passage.
   */
  function fixed(l) {
    document.querySelectorAll('[data-en]').forEach(e => {
      e.dataset.fr ??= e.textContent;
      e.textContent = l === 'en' ? e.dataset.en : e.dataset.fr;
    });
    document.querySelectorAll('[data-en-html]').forEach(e => {
      e.dataset.frHtml ??= e.innerHTML;
      e.innerHTML = l === 'en' ? e.dataset.enHtml : e.dataset.frHtml;
    });
    document.querySelectorAll('[data-en-label]').forEach(e => {
      e.dataset.frLabel ??= e.getAttribute('aria-label');
      e.setAttribute('aria-label', l === 'en' ? e.dataset.enLabel : e.dataset.frLabel);
    });
  }

  /** Retient la langue et met la page (<html lang>, boutons, textes fixes) à jour. */
  function set(l) {
    if (forced) {                                    // le choix de l'utilisateur l'emporte sur le lien, aussi après un rechargement
      forced = null;
      const u = new URL(location.href);
      if (u.searchParams.has('lang')) { u.searchParams.delete('lang'); try { history.replaceState(history.state, '', u); } catch {} }
    }
    try { localStorage.setItem(KEY, l); } catch {}
    document.documentElement.lang = l;
    fixed(l);
    document.querySelectorAll('.lang-switch button').forEach(b => {
      b.classList.toggle('active', b.dataset.lang === l);
      b.setAttribute('aria-pressed', String(b.dataset.lang === l));
    });
  }
  return { get, set };
})();
