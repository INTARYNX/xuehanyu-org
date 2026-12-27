// =========================================================================
// LOAD — lire un fichier de données sans jamais rester bloqué (quiz, leçons, phrases d'exemple).
// =========================================================================
const CACHE_AFTER = 3000, GIVE_UP_AFTER = 20000;
/** Un fichier de données. Réseau figé ou en échec (fréquent quand l'app installée se réveille) : la copie en cache. */
async function getJson(url) {
  const ctl = new AbortController();
  const giveUp = setTimeout(() => ctl.abort(), GIVE_UP_AFTER);
  const net = fetch(url, { signal: ctl.signal }).then(r => {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  });
  const cached = async () => {
    const hit = await caches.match(url, { ignoreSearch: true });
    if (!hit) throw new Error('hors cache : ' + url);
    return hit.json();
  };
  const late = new Promise(r => setTimeout(r, CACHE_AFTER)).then(cached).catch(() => net);
  try { return await Promise.race([net.catch(cached), late]); }
  finally { clearTimeout(giveUp); }
}
