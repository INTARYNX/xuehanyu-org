// =========================================================================
// CONFETTI — une petite fête à la fin d'une séance réussie (quiz, exercices d'une leçon).
// Des éléments décoratifs animés en CSS (style.css, `.confetti`), retirés à la fin.
//   usage : Confetti.burst(element)
// =========================================================================
const Confetti = (() => {
  const COLORS = ['#b8211f', '#2e86de', '#f0a51d', '#2c7a2f', '#e0720b'];
  function burst(host, n = 28) {
    if (!host || !host.appendChild || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = document.createElement('div');
    box.className = 'confetti';
    box.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i');
      const angle = Math.PI * (0.1 + 0.8 * Math.random()), dist = 90 + Math.random() * 170;
      p.setAttribute('style', `--x:${Math.round(Math.cos(angle) * dist)}px;--y:${Math.round(-Math.sin(angle) * dist)}px;--r:${Math.round(Math.random() * 720 - 360)}deg;--d:${Math.round(Math.random() * 120)}ms;background:${COLORS[i % COLORS.length]}`);
      box.appendChild(p);
    }
    host.appendChild(box);
    setTimeout(() => box.remove(), 2200);
  }
  return { burst };
})();
