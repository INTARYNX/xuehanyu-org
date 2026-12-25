// =========================================================================
// SCENES-KIT — la boîte à dessin des mini-animations (canvas 2D, aucune dépendance).
//
// Même style que les illustrations de assets/img : contour marine épais, formes rondes, aplats
// saturés, une seule ombre « cel », fond blanc. Tout se dessine dans un repère de 200 × 200.
// scenes.js (une scène par mot) n'utilise que ces fonctions.
// =========================================================================
const SceneKit = (() => {
  const INK = '#1b2559';
  const C = {
    skin: '#ffd0a3', tan: '#e0a06f', red: '#ef4646', blue: '#3b8fe8', yel: '#ffc93c', grn: '#43b95b', org: '#ff9436',
    pur: '#9b6bdf', pink: '#ff8fb1', teal: '#19b3b1', brn: '#94552f', wood: '#dd9450', gry: '#cbd4e2', dgry: '#7d8aa5',
    wht: '#ffffff', sky: '#9bdcff', nite: '#26356f', jean: '#4a6fc4', cream: '#fff3d6', lav: '#e6ecf7',
    dark: '#33264a', hair: '#7a4526', grey: '#dfe4ec', green2: '#8fd66b',
  };
  let c = null;      // contexte courant
  let t = 0;         // temps courant, en secondes

  // ---------------------------------------------------------------- temps
  const L = d => (t % d) / d;                                          // phase 0..1 d'une boucle de d secondes
  const S = (f = 3, a = 1, ph = 0) => Math.sin(t * f + ph) * a;        // oscillation
  const clamp = v => Math.max(0, Math.min(1, v));
  const E = (a, b, p) => { const k = clamp((p - a) / (b - a)); return k * k * (3 - 2 * k); };   // rampe adoucie
  const pop = k => { k = clamp(k); return k === 0 ? 0 : 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; };   // apparition avec rebond
  const mix = (a, b, k) => a + (b - a) * k;
  const step = (n, d) => Math.floor(L(d * n) * n);                     // 0..n-1, change toutes les d secondes

  // ---------------------------------------------------------------- formes
  const at = (x, y, sx, sy, r, fn) => { c.save(); c.translate(x, y); if (r) c.rotate(r); c.scale(sx, sy); fn(); c.restore(); };
  const alpha = (a, fn) => { c.save(); c.globalAlpha *= a; fn(); c.restore(); };
  const shift = (typeof DOMMatrix !== 'undefined') ? new DOMMatrix([1, 0, 0, 1, -4, -5]) : null;

  /** Remplit, ombre (croissant en bas à droite) et cerne un Path2D. lw = 0 : sans contour. shade = 0 : aplat. */
  function paint(p, fill, lw = 3.6, shade = 0.13) {
    if (fill) {
      c.fillStyle = fill; c.fill(p);
      if (shade && shift) {
        c.save(); c.clip(p);
        const q = new Path2D(); q.rect(-600, -600, 1200, 1200); q.addPath(p, shift);
        c.fillStyle = `rgba(27,37,89,${shade})`; c.fill(q, 'evenodd'); c.restore();
      }
    }
    if (lw) { c.strokeStyle = INK; c.lineWidth = lw; c.lineJoin = c.lineCap = 'round'; c.stroke(p); }
  }
  const sh = (d, fill, lw, shade) => paint(new Path2D(d), fill, lw, shade);
  const rr = (x, y, w, h, r, fill, lw, shade) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); paint(p, fill, lw, shade); };
  const el = (x, y, rx, ry, fill, lw, shade) => { const p = new Path2D(); p.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, 7); paint(p, fill, lw, shade); };
  const ci = (x, y, r, fill, lw, shade) => el(x, y, r, r, fill, lw, shade);
  const pie = (x, y, r, a0, a1, fill, lw = 3, shade = 0) => { const p = new Path2D(); p.moveTo(x, y); p.arc(x, y, r, a0, a1); p.closePath(); paint(p, fill, lw, shade); };
  function ln(pts, w = 3.6, col = INK, curve) {
    c.strokeStyle = col; c.lineWidth = w; c.lineJoin = c.lineCap = 'round';
    c.beginPath(); c.moveTo(...pts[0]);
    if (curve && pts.length === 3) c.quadraticCurveTo(...pts[1], ...pts[2]); else for (const q of pts.slice(1)) c.lineTo(...q);
    c.stroke();
  }
  const limb = (pts, w, col, curve) => { ln(pts, w + 6, INK, curve); ln(pts, w, col, curve); };
  const poly = (pts, fill, lw, shade) => sh('M' + pts.map(q => q.join(' ')).join('L') + 'Z', fill, lw, shade);
  function tx(s, x, y, size, fill = INK, out = 0) {
    c.font = `800 ${size}px "Manrope Variable", "Arial Rounded MT Bold", Arial, sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    if (out) { c.strokeStyle = INK; c.lineWidth = out; c.strokeText(s, x, y); }
    c.fillStyle = fill; c.fillText(s, x, y);
  }
  /** Un grand cadre arrondi (ciel, nuit, pièce…) dans lequel on dessine, rogné aux bords. */
  function panel(fill, fn, x = 8, y = 8, w = 184, h = 184) {
    const p = new Path2D(); p.roundRect(x, y, w, h, 16);
    c.save(); c.clip(p); c.fillStyle = fill; c.fillRect(x, y, w, h); fn(); c.restore();
    paint(p, null, 4);
  }

  // ---------------------------------------------------------------- personnages (origine : entre les pieds)
  const HAIR = {
    short: '#', bald: '', long: 'M-24 -2C-29 -33 29 -33 24 -2L27 24C16 31 -16 31 -27 24Z',
    pig: 'M-22 -4C-40 -10 -40 20 -30 24C-24 16 -24 6 -20 2ZM22 -4C40 -10 40 20 30 24C24 16 24 6 20 2Z',
    bun: 'M-9 -26A10 10 0 1 1 9 -26Z',
  };
  const CAP = 'M-22 1C-28 -32 27 -34 22 1C19 -9 12 -13 2 -13C-6 -9 -17 -11 -22 1Z';

  function face(m, hx, sick) {
    const blink = (t * 0.9 + hx) % 3.2 < 0.13;
    const eye = (x) => {
      if (m === 'sleep' || m === 'laugh' || blink) ln([[x - 3.6, m === 'laugh' ? 2 : 1], [x, m === 'laugh' ? -2.5 : 4], [x + 3.6, m === 'laugh' ? 2 : 1]], 2.6, INK, true);
      else { c.fillStyle = INK; c.beginPath(); c.ellipse(x, 0, 2.7, m === 'wow' ? 4.8 : 3.9, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x + 0.9, -1.4, 0.95, 0, 7); c.fill(); }
    };
    eye(hx - 8); eye(hx + 8);
    const b = m === 'sad' || m === 'pain' ? -2.5 : m === 'angry' ? 2.5 : 0, up = m === 'wow' ? -3 : 0;
    if (m !== 'sleep') { ln([[hx - 11.5, -8 - b + up], [hx - 5, -9 + b + up]], 2.4); ln([[hx + 5, -9 + b + up], [hx + 11.5, -8 - b + up]], 2.4); }
    if (!sick) { c.fillStyle = 'rgba(255,110,110,.35)'; c.beginPath(); c.arc(hx - 13, 7, 3.6, 0, 7); c.arc(hx + 13, 7, 3.6, 0, 7); c.fill(); }
    const talk = m === 'talk' ? 1.8 + Math.abs(S(9, 4)) : 0;
    if (talk) el(hx, 11, 4.6, talk, '#8f1f33', 2.4, 0);
    else if (m === 'wow') el(hx, 12, 4, 5, '#8f1f33', 2.4, 0);
    else if (m === 'laugh') sh(`M${hx - 8} 7Q${hx} 10 ${hx + 8} 7Q${hx + 6} 17 ${hx} 17Q${hx - 6} 17 ${hx - 8} 7Z`, '#8f1f33', 2.4, 0);
    else if (m === 'sad' || m === 'pain') ln([[hx - 6, 14], [hx, 8], [hx + 6, 14]], 2.8, INK, true);
    else if (m === 'flat' || m === 'angry') ln([[hx - 5, 11], [hx + 5, 11]], 2.8);
    else if (m === 'sleep') el(hx, 11, 2.6, 2 + S(2), '#8f1f33', 2, 0);
    else ln([[hx - 7, 8], [hx, 15], [hx + 7, 8]], 2.8, INK, true);
  }

  function head(x, y, o = {}) {
    const hc = o.hc || C.dark, h = o.h || 'short', sk = o.sk || C.skin, hx = (o.lk || 0) * 5;
    at(x, y, o.hs || 1, o.hs || 1, o.tilt || 0, () => {
      if (h === 'long' || h === 'pig' || h === 'bun') sh(HAIR[h], hc);
      ci(-21, 2, 4.4, sk, 3); ci(21, 2, 4.4, sk, 3);
      el(0, 0, 21, 21.5, sk);
      if (h === 'bald') { ln([[-22, 4], [-23, -4], [-20, -10]], 5, hc, true); ln([[22, 4], [23, -4], [20, -10]], 5, hc, true); }
      else sh(CAP, hc);
      if (o.gl) { ci(hx - 8, 0, 6.5, null, 2.2); ci(hx + 8, 0, 6.5, null, 2.2); }
      face(o.m, hx, o.sick);
      if (o.hat) o.hat();
    });
  }

  /** Deux segments de même longueur entre l'épaule et la main ; le coude tombe vers le bas et l'extérieur. */
  function arm(sx, sy, tx0, ty0, side, top, sk, held) {
    const a = 17.5, dx = tx0 - sx, dy = ty0 - sy, d0 = Math.hypot(dx, dy) || 1, d = Math.min(d0, 34.5);
    const hx = sx + dx / d0 * d, hy = sy + dy / d0 * d, k = Math.sqrt(Math.max(0, a * a - d * d / 4));
    const mx = (sx + hx) / 2, my = (sy + hy) / 2, nx = -dy / d0 * k, ny = dx / d0 * k;
    const e = (my + ny + (mx + nx) * side * 0.6) > (my - ny + (mx - nx) * side * 0.6) ? [mx + nx, my + ny] : [mx - nx, my - ny];
    limb([[sx, sy], e, [hx, hy]], 6.5, sk);
    limb([[sx, sy], [mix(sx, e[0], 0.62), mix(sy, e[1], 0.62)]], 8.5, top);
    if (held) at(hx, hy, 1, 1, 0, held);
    ci(hx, hy, 5, sk, 3);
  }

  /**
   * Personnage. Pieds en (x, y), ~117 unités de haut à l'échelle 1. Options : s échelle, f retourné, h coiffure
   * (short|long|pig|bun|bald), hc cheveux, t haut, p bas, k jupe, sk peau, m humeur, lk regard (-1..1),
   * A/B mains gauche et droite [x, y] (relatif aux pieds), a/b objet tenu, w phase de marche, sit assis, j saut, r rotation.
   */
  function man(x, y, o = {}) {
    const s = o.s || 1;
    at(x, y - (o.j || 0) * s, s * (o.f ? -1 : 1), s, o.r || 0, () => {
      const top = o.t || C.red, pan = o.p || C.jean, sk = o.sk || C.skin, w = o.w;
      const dy = o.sit ? 6 : (w != null ? -Math.abs(Math.sin(w)) * 2.5 : 0);
      const foot = (fx, fy) => el(fx + 2.5, fy - 3.5, 7.5, 4.8, o.sh || C.wht, 3);
      const leg = (hx, fx, fy, kx) => {
        const kn = o.sit ? [hx + 15, -28] : [mix(hx, fx, 0.5) + (kx || 0), mix(-36, fy, 0.5)];
        limb([[hx, -34 + dy], kn, [fx, fy - 6]], 8, o.k ? sk : pan); foot(fx, fy);
      };
      if (o.sit) { leg(-3, 11, 0); leg(5, 21, 0); }
      else if (w != null) { const a = Math.sin(w) * 13, b = Math.cos(w); leg(4, 2 - a, -Math.max(0, -b) * 7, 3); leg(-4, -2 + a, -Math.max(0, b) * 7, 3); }
      else { leg(-7, -8, 0); leg(7, 8, 0); }
      const back = o.back;
      at(0, dy, 1, 1, 0, () => {
        const sw = w != null ? Math.sin(w) * 13 : 0;
        const A = o.A || [-21 + sw, -37 + Math.abs(sw) * 0.2], B = o.B || [21 - sw, -37 + Math.abs(sw) * 0.2];
        if (o.pack) rr(-23, -70, 18, 32, 7, o.pack);
        if (o.beh) arm(-13, -63, A[0], A[1] - dy, -1, top, sk, o.a);
        if (o.k) sh('M-13 -68Q0 -74 13 -68L15 -46L22 -24Q0 -18 -22 -24L-15 -46Z', o.k);
        else { sh('M-13 -40L13 -40L14 -31Q0 -27 -14 -31Z', pan); sh('M-14 -67Q0 -74 14 -67L15.500 -38Q0 -33 -15.500 -38Z', top); }
        if (o.vest) o.vest();
        const hd = () => head(0, -91 + (o.nod || 0), o);
        if (o.up) { hd(); if (!o.beh) arm(-13, -63, A[0], A[1] - dy, -1, o.k || top, sk, o.a); arm(13, -63, B[0], B[1] - dy, 1, o.k || top, sk, o.b); }
        else { if (!o.beh) arm(-13, -63, A[0], A[1] - dy, -1, o.k || top, sk, o.a); arm(13, -63, B[0], B[1] - dy, 1, o.k || top, sk, o.b); hd(); }
        if (back) back();
      });
    });
  }
  // Une petite troupe constante : le locuteur est TOUJOURS en rouge, l'interlocuteur en bleu.
  const ME = { t: C.red, hc: C.dark }, YOU = { t: C.blue, hc: C.hair, p: '#5a5f7a' }, HE = { t: C.grn, hc: '#b8622b', p: C.brn };
  const SHE = { k: C.pink, h: 'long', hc: C.dark }, KID = { t: C.yel, hc: C.hair, s: 0.72 }, OLD = { t: C.teal, hc: C.grey, h: 'bald', gl: 1 };

  // ---------------------------------------------------------------- signes
  function arrow(x1, y1, x2, y2, col = C.red, w = 9) {
    const a = Math.atan2(y2 - y1, x2 - x1), d = Math.hypot(x2 - x1, y2 - y1), h = w * 1.5;
    at(x1, y1, 1, 1, a, () => sh(`M0 ${-w / 2}H${d - h}V${-w * 1.15}L${d} 0L${d - h} ${w * 1.15}V${w / 2}H0Z`, col, 3.2, 0));
  }
  /** Flèche courbe (retour, répétition). */
  function turn(x, y, r, a0, a1, col = C.red, w = 7) {
    const cw = a1 > a0 ? 1 : -1, ex = x + Math.cos(a1) * r, ey = y + Math.sin(a1) * r;
    for (const [lw, cl] of [[w + 6, INK], [w, col]]) { c.strokeStyle = cl; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r, a0, a1, cw < 0); c.stroke(); }
    at(ex, ey, 1, 1, a1 + cw * Math.PI / 2, () => sh(`M-4 ${-w * 1.4}L${w * 1.8} 0L-4 ${w * 1.4}Z`, col, 3.2, 0));
  }
  /** Repère qui sautille, pointe en (x, y). */
  const ptr = (x, y, col = C.red, s = 1) => { const b = Math.abs(S(4, 7)); at(x, y - b, s, s, 0, () => sh('M0 0L-13 -15H-6V-31H6V-15H13Z', col, 3.4)); };
  const chk = (x, y, s = 1) => at(x, y, s, s, 0, () => { ci(0, 0, 15, C.grn); ln([[-7, 0], [-2, 6], [8, -6]], 5, '#fff'); });
  const crs = (x, y, s = 1) => at(x, y, s, s, 0, () => { ci(0, 0, 15, C.red); ln([[-6, -6], [6, 6]], 5, '#fff'); ln([[6, -6], [-6, 6]], 5, '#fff'); });
  const q = (x, y, size = 40, col = C.yel) => at(x, y, 1, 1, S(3, 0.12), () => tx('?', 0, 0, size, col, 7));
  const star = (x, y, r = 12, col = C.yel, rot = 0) => { let d = ''; for (let i = 0; i < 10; i++) { const a = rot - Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * 0.48 : r; d += `${i ? 'L' : 'M'}${x + Math.cos(a) * k} ${y + Math.sin(a) * k}`; } sh(d + 'Z', col, r < 7 ? 0 : 3); };
  const heart = (x, y, s = 1, col = C.red) => at(x, y, s, s, 0, () => sh('M0 14C-26 -4 -14 -22 0 -9C14 -22 26 -4 0 14Z', col));
  const spark = (x, y, r = 10, col = C.yel) => { const k = 0.7 + Math.abs(S(4, 0.4, x)); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; ln([[x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45], [x + Math.cos(a) * r * k, y + Math.sin(a) * r * k]], 3.4, col); } };
  const halo = (x, y, rx, ry, col = C.yel) => { const k = 1 + S(4, 0.04); alpha(0.55, () => el(x, y, rx * k, ry * k, col, 0, 0)); };
  const zzz = (x, y) => [0, 1, 2].forEach(i => { const p = (L(2.4) + i / 3) % 1; alpha(Math.sin(p * Math.PI), () => tx('z', x + p * 22, y - p * 34, 12 + p * 12, C.blue, 4)); });
  /** Bulle de parole : tail = [x, y] de la pointe. */
  function bub(x, y, w, h, tail, fn, col = '#fff') {
    const p = new Path2D(); p.roundRect(x - w / 2, y - h / 2, w, h, Math.min(w, h) / 2.6);
    if (tail) { const bx = Math.max(x - w / 2 + 16, Math.min(x + w / 2 - 16, tail[0])), by = tail[1] > y ? y + h / 2 : y - h / 2; sh(`M${bx - 8} ${by}L${tail[0]} ${tail[1]}L${bx + 8} ${by}`, col, 3.6, 0); }
    paint(p, col, 3.6, 0.07);
    if (tail) { const bx = Math.max(x - w / 2 + 16, Math.min(x + w / 2 - 16, tail[0])), by = tail[1] > y ? y + h / 2 : y - h / 2; c.fillStyle = col; c.fillRect(bx - 6.2, by - 4, 12.4, 7); }
    if (fn) at(x, y, 1, 1, 0, fn);
  }
  function thk(x, y, rx, ry, tail, fn) {
    if (tail) { ci(tail[0], tail[1], 3.6, '#fff', 3, 0); ci(mix(tail[0], x, 0.32), mix(tail[1], y + ry * 0.8, 0.5), 6, '#fff', 3, 0); }
    const n = 9; for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const a = i / n * 6.283; ci(x + Math.cos(a) * rx * 0.78, y + Math.sin(a) * ry * 0.72, Math.min(rx, ry) * 0.42 - (k ? 1.8 : 0), '#fff', k ? 0 : 3.6, 0); }
    el(x, y, rx * 0.85, ry * 0.8, '#fff', 0, 0);
    if (fn) at(x, y, 1, 1, 0, fn);
  }
  const dots = (x, y, s = 1, col = INK) => [-1, 0, 1].forEach(i => { c.fillStyle = col; c.beginPath(); c.arc(x + i * 13 * s, y + S(6, 3 * s, i), 4 * s, 0, 7); c.fill(); });

  // ---------------------------------------------------------------- objets
  const apple = (x, y, s = 1, col = C.red) => at(x, y, s, s, 0, () => { sh('M0 -8C-8 -15 -20 -10 -18 3C-16 16 -7 19 0 15C7 19 16 16 18 3C20 -10 8 -15 0 -8Z', col); ln([[0, -8], [1, -17]], 3.4, C.brn); sh('M2 -14Q10 -22 16 -15Q9 -9 2 -14Z', C.grn, 2.6); });
  const ball = (x, y, r = 15, col = C.red) => { ci(x, y, r, col); alpha(0.75, () => el(x - r * 0.35, y - r * 0.42, r * 0.24, r * 0.16, '#fff', 0, 0)); };
  function crate(x, y, w = 60, h = 50, col = C.wood) { rr(x - w / 2, y - h, w, h, 4, col); ln([[x - w / 2 + 3, y - h * 0.66], [x + w / 2 - 3, y - h * 0.66]], 2.6); ln([[x - w / 2 + 3, y - h * 0.33], [x + w / 2 - 3, y - h * 0.33]], 2.6); }
  function table(x, y, w = 110, h = 46, col = C.wood) { rr(x - w / 2 + 8, y - h + 5, 9, h - 5, 3, col); rr(x + w / 2 - 17, y - h + 5, 9, h - 5, 3, col); rr(x - w / 2, y - h, w, 11, 5, col); }
  function chair(x, y, f = 1, col = C.org) { at(x, y, f, 1, 0, () => { rr(-20, -66, 9, 66, 4, col); rr(12, -30, 8, 30, 3, col); rr(-20, -33, 41, 10, 4, col); }); }
  const steam = (x, y, n = 3) => { for (let i = 0; i < n; i++) { const p = (L(2.2) + i / n) % 1; alpha(Math.sin(p * Math.PI) * 0.8, () => sh(`M${x + (i - (n - 1) / 2) * 13} ${y - p * 14}q6 -6 0 -12q-6 -6 0 -12`, null, 3.2)); } };
  function bowl(x, y, s = 1, col = C.blue, fill = 'rice') {
    at(x, y, s, s, 0, () => {
      if (fill === 'rice') sh('M-30 -4C-30 -26 -14 -30 0 -30C14 -30 30 -26 30 -4Z', '#fff');
      if (fill === 'noodle') { el(0, -4, 34, 10, '#ffe39a'); for (let i = -2; i < 3; i++) ln([[i * 10 - 6, -7], [i * 10, -1], [i * 10 + 6, -7]], 3, C.org, true); }
      if (fill === 'soup') el(0, -4, 34, 9, C.org);
      if (fill === 'none') el(0, -4, 34, 9, C.lav);
      sh('M-36 -5H36C35 16 20 26 10 27V32H-10V27C-20 26 -35 16 -36 -5Z', col); ln([[-26, 5], [26, 5]], 3, 'rgba(255,255,255,.7)');
    });
  }
  const sticks = (x, y, r = 0) => at(x, y, 1, 1, r, () => { limb([[0, 0], [38, -46]], 3, C.brn); limb([[7, 3], [47, -40]], 3, C.brn); });
  const cup = (x, y, s = 1, col = C.blue, tea) => at(x, y, s, s, 0, () => { ln([[15, -20], [30, -16], [14, -5]], 9, INK, true); ln([[15, -20], [28, -16], [14, -5]], 4, col, true); sh('M-18 -28H18L14 0Q0 5 -14 0Z', col); el(0, -28, 18, 5, tea || '#eaf4ff', 3, 0); });
  const glass = (x, y, lvl, col = '#6cc4f7', s = 1) => at(x, y, s, s, 0, () => { sh('M-20 -60H20L15 0H-15Z', '#eef8ff', 3.6, 0); if (lvl > 0.02) { const k = 5 * lvl, h = 54 * lvl; sh(`M${-15 - k + 1.5} ${-4 - h}H${15 + k - 1.5}L14 -4H-14Z`, col, 0, 0.12); } sh('M-20 -60H20L15 0H-15Z', null); });
  function plate(x, y, w = 40) { el(x, y, w, w * 0.26, '#fff'); el(x, y - 1, w * 0.62, w * 0.14, C.lav, 2.2, 0); }
  function book(x, y, s = 1, col = C.red, flip) {      // livre ouvert ; flip 0..1 : la page qui tourne
    at(x, y, s, s, 0, () => {
      sh('M0 4C-14 -6 -30 -6 -42 0V34C-30 28 -14 28 0 38C14 28 30 28 42 34V0C30 -6 14 -6 0 4Z', col);
      sh('M0 2C-13 -7 -26 -8 -37 -4V28C-26 23 -13 24 0 33C13 24 26 23 37 28V-4C26 -8 13 -7 0 2Z', '#fffdf5');
      ln([[0, 2], [0, 33]], 3); for (const i of [0, 1, 2]) { ln([[-30, 4 + i * 7], [-8, 8 + i * 7]], 2.2, C.dgry); ln([[8, 8 + i * 7], [30, 4 + i * 7]], 2.2, C.dgry); }
      if (flip != null) { const k = Math.cos(flip * Math.PI) * 36; sh(`M0 2Q${k * 0.5} ${-16} ${k} ${-6 - Math.sin(flip * Math.PI) * 10}V${26 - Math.sin(flip * Math.PI) * 10}Q${k * 0.5} 16 0 33Z`, '#fff', 3, 0); }
    });
  }
  const shut = (x, y, w = 46, h = 13, col = C.red) => { rr(x - w / 2, y - h, w, h, 4, col); rr(x - w / 2 + 7, y - h + 3.500, w - 8, h - 7, 1, '#fff', 0, 0); };
  function clk(x, y, r, h, m, o = {}) {
    if (o.bells) { ci(x - r * 0.7, y - r * 0.86, r * 0.3, C.yel); ci(x + r * 0.7, y - r * 0.86, r * 0.3, C.yel); ln([[x - r * 0.6, y + r * 0.85], [x - r * 0.8, y + r * 1.15]], 5); ln([[x + r * 0.6, y + r * 0.85], [x + r * 0.8, y + r * 1.15]], 5); }
    ci(x, y, r, o.col || C.blue); ci(x, y, r * 0.8, '#fff', 3, 0);
    if (o.arc) { const [a, b, cl] = o.arc, z = v => v * 6.2832 - 1.5708; if (b > a) pie(x, y, r * 0.76, z(a), z(b), cl || '#ffd98a', 0); }
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, k = i % 3 ? 0.66 : 0.58; ln([[x + Math.sin(a) * r * 0.7, y - Math.cos(a) * r * 0.7], [x + Math.sin(a) * r * k, y - Math.cos(a) * r * k]], i % 3 ? 2 : 3.4); }
    const ha = (h % 12 + m / 60) * Math.PI / 6, ma = m * Math.PI / 30;
    ln([[x, y], [x + Math.sin(ha) * r * 0.36, y - Math.cos(ha) * r * 0.36]], r * 0.13, o.hh || INK);
    ln([[x, y], [x + Math.sin(ma) * r * 0.56, y - Math.cos(ma) * r * 0.56]], r * 0.09, o.mh || INK); ci(x, y, r * 0.07, C.red, 2, 0);
  }
  /** Feuille de calendrier (à anneaux) avec un dessin ou un nombre dessus. */
  function page(x, y, w, h, fn, col = C.red) {
    rr(x - w / 2, y - h / 2, w, h, 6, '#fff'); sh(`M${x - w / 2} ${y - h / 2 + h * 0.26}V${y - h / 2 + 6}q0 -6 6 -6H${x + w / 2 - 6}q6 0 6 6V${y - h / 2 + h * 0.26}Z`, col);
    for (const k of [-0.25, 0.25]) ln([[x + w * k, y - h / 2 - 4], [x + w * k, y - h / 2 + 5]], 4);
    if (fn) at(x, y + h * 0.13, 1, 1, 0, fn);
  }
  const sun = (x, y, r = 18, f) => { for (let i = 0; i < 10; i++) { const a = i * 0.6283 + t * 0.4; limb([[x + Math.cos(a) * r * 1.32, y + Math.sin(a) * r * 1.32], [x + Math.cos(a) * r * 1.62, y + Math.sin(a) * r * 1.62]], 2.6, C.yel); } ci(x, y, r, C.yel); if (f) at(x, y, r / 22, r / 22, 0, () => face('', 0)); };
  const moon = (x, y, r = 18) => at(x, y, r / 20, r / 20, -0.3, () => sh('M6 -20A20 20 0 1 0 18 10A17 17 0 0 1 6 -20Z', '#ffe27a'));
  const cloud = (x, y, s = 1, col = '#fff') => at(x, y, s, s, 0, () => sh('M-24 12C-38 12 -38 -6 -25 -7C-24 -22 -4 -25 2 -14C12 -22 27 -14 25 -3C38 -2 37 12 25 12Z', col));
  const rain = (x, y, w, h, n = 7) => { for (let i = 0; i < n; i++) { const p = (L(0.9) + i * 0.37) % 1; ln([[x - w / 2 + w * ((i * 0.618) % 1), y + p * h], [x - w / 2 + w * ((i * 0.618) % 1) - 2, y + p * h + 9]], 4, C.blue); } };
  function house(x, y, s = 1, wall = C.yel, roof = C.red, door = C.blue) {
    at(x, y, s, s, 0, () => { rr(16, -76, 10, 24, 2, C.brn); rr(-32, -44, 64, 44, 3, wall); sh('M-42 -40L0 -76L42 -40Z', roof); rr(-9, -28, 18, 28, 3, door); rr(-27, -33, 13, 13, 2, C.sky, 3); rr(14, -33, 13, 13, 2, C.sky, 3); });
  }
  function building(x, y, w, h, col = C.sky, rows = 4) { rr(x - w / 2, y - h, w, h, 4, col); const cols = Math.max(2, Math.round(w / 18)); for (let r0 = 0; r0 < rows; r0++) for (let k = 0; k < cols; k++) rr(x - w / 2 + (k + 0.5) * w / cols - 4.500, y - h + 8 + r0 * (h - 24) / rows, 9, 9, 1.5, (r0 + k) % 3 ? '#fff6c9' : C.yel, 2.4, 0); rr(x - 7, y - 16, 14, 16, 2, C.brn, 3); }
  function school(x, y, s = 1, col = C.org) { at(x, y, s, s, 0, () => { rr(-52, -42, 104, 42, 3, C.cream); rr(-18, -62, 36, 62, 3, col); sh('M-24 -60L0 -80L24 -60Z', C.red); ci(0, -48, 8, '#fff', 3, 0); ln([[0, -53], [0, -48], [4, -48]], 2.4); rr(-9, -24, 18, 24, 3, C.blue); for (const k of [-43, -30, 21, 34]) rr(k, -30, 9, 13, 1, C.sky, 2.6, 0); ln([[0, -80], [0, -98]], 3); sh('M0 -98L18 -92L0 -86Z', C.red, 2.6); }); }
  function shop(x, y, s = 1, col = C.red) { at(x, y, s, s, 0, () => { rr(-44, -54, 88, 54, 3, C.cream); rr(-36, -32, 40, 22, 2, C.sky, 3); rr(12, -34, 22, 34, 2, C.blue, 3); for (let i = 0; i < 6; i++) sh(`M${-48 + i * 16} -62H${-32 + i * 16}V-44A8 8 0 0 1 ${-48 + i * 16} -44Z`, i % 2 ? '#fff' : col, 3); }); }
  /** Porte dans son cadre ; k 0 fermée … 1 grande ouverte. */
  function door(x, y, k = 0, s = 1, col = C.wood, inside = '#ffe9b0') { at(x, y, s, s, 0, () => { rr(-24, -88, 48, 88, 3, C.brn); rr(-18, -82, 36, 82, 1, inside, 3, 0); const w = 36 * (1 - k * 0.72), sk = k * 9; poly([[-18, -82], [-18 + w, -82 + sk], [-18 + w, sk], [-18, 0]], col); ci(-18 + w - 6, -40 + sk * 0.6, 2.8, C.yel, 2.4, 0); }); }
  const gift = (x, y, s = 1, lid = 0, col = C.pur) => at(x, y, s, s, 0, () => { rr(-26, -36, 52, 36, 4, col); rr(-6, -36, 12, 36, 0, C.yel, 3); at(0, -36 - lid * 26, 1, 1, lid * 0.35, () => { rr(-30, -12, 60, 13, 4, col); rr(-6, -12, 12, 13, 0, C.yel, 3); sh('M0 -12C-22 -34 -26 -8 0 -12C22 -34 26 -8 0 -12Z', C.yel, 3); }); });
  const phone = (x, y, s = 1, scr = C.sky, fn) => at(x, y, s, s, 0, () => { rr(-17, -32, 34, 64, 7, C.nite); rr(-13, -25, 26, 48, 2, scr, 2, 0); if (fn) fn(); });
  const laptop = (x, y, s = 1, scr = C.sky, fn) => at(x, y, s, s, 0, () => { rr(-40, -54, 80, 52, 6, C.dgry); rr(-34, -48, 68, 40, 2, scr, 2.6, 0); if (fn) at(0, -28, 1, 1, 0, fn); sh('M-46 -2H46L54 9H-54Z', C.gry); });
  const board = (x, y, w, h, fn) => { rr(x - w / 2, y - h / 2, w, h, 5, C.wood); rr(x - w / 2 + 6, y - h / 2 + 6, w - 12, h - 12, 2, '#2f8f63', 3, 0); if (fn) at(x, y, 1, 1, 0, fn); };
  const sheet = (x, y, w, h, fn, r = 0) => at(x, y, 1, 1, r, () => { rr(-w / 2, -h / 2, w, h, 4, '#fff'); if (fn) fn(); });
  const pencil = (x, y, r = 0.7, s = 1, col = C.yel) => at(x, y, s, s, r, () => { sh('M0 0L-6 -13H6Z', C.cream, 3); sh('M0 0L-2.500 -5H2.500Z', INK, 1, 0); rr(-6, -50, 12, 37, 1, col, 3); rr(-6, -59, 12, 10, 3, C.pink, 3); });
  const bulb = (x, y, on, s = 1) => at(x, y, s, s, 0, () => { if (on) { alpha(0.5, () => ci(0, -6, 30, '#ffe98a', 0, 0)); for (let i = 0; i < 7; i++) { const a = -Math.PI + i * Math.PI / 6; ln([[Math.cos(a) * 27, -6 + Math.sin(a) * 27], [Math.cos(a) * 35, -6 + Math.sin(a) * 35]], 3.6, C.org); } } sh('M-8 14C-8 6 -19 2 -19 -9A19 19 0 0 1 19 -9C19 2 8 6 8 14Z', on ? C.yel : C.lav); rr(-8, 14, 16, 11, 3, C.dgry, 3); });
  const flag = (x, y, col = C.red, h = 44, fn) => { ln([[x, y], [x, y - h]], 4.5); const k = S(4, 2.5); sh(`M${x} ${y - h}q12 ${-5 + k} 24 0t10 0v22q-10 ${4 - k} -17 0t-17 0Z`, col, 3.2); if (fn) at(x + 14, y - h + 11, 1, 1, 0, fn); };
  function cnflag(x, y, s = 1) { at(x, y, s, s, 0, () => { rr(-30, -20, 60, 40, 3, '#e0262c'); star(-17, -7, 8); for (const [a, b] of [[-4, -15], [2, -9], [2, -1], [-4, 5]]) { c.fillStyle = C.yel; c.beginPath(); c.arc(a, b, 2.3, 0, 7); c.fill(); } }); }
  const pin = (x, y, s = 1, col = C.red) => at(x, y - Math.abs(S(4, 5)), s, s, 0, () => { sh('M0 0C-6 -14 -17 -20 -17 -32A17 17 0 0 1 17 -32C17 -20 6 -14 0 0Z', col); ci(0, -32, 6.5, '#fff', 3, 0); });
  function globe(x, y, r = 34) { ci(x, y, r, C.sky); c.save(); c.beginPath(); c.arc(x, y, r - 1.8, 0, 7); c.clip(); const d = (t * 12) % (r * 2.6); for (const k of [-1, 0, 1]) at(x - d + k * r * 2.6 + r, y, r / 34, r / 34, 0, () => { sh('M-20 -24C-4 -30 14 -20 8 -8C2 2 -10 -2 -14 8C-22 2 -30 -14 -20 -24Z', C.grn, 2.6, 0); sh('M10 6C20 2 28 12 20 22C12 28 4 18 10 6Z', C.grn, 2.6, 0); }); c.restore(); ci(x, y, r, null); }
  const plane = (x, y, s = 1, r = 0) => at(x, y, s, s, r, () => { sh('M-6 -4L-20 -28H-9L12 -4Z', C.blue); sh('M-38 -4L-46 -20H-37L-28 -6Z', C.red); sh('M-42 -4C-20 -12 20 -12 36 -6C46 -2 46 6 34 8H-26C-36 8 -42 2 -42 -4Z', '#fff'); for (const k of [-10, 0, 10, 20]) ci(k, -1, 2.3, C.sky, 1.8, 0); sh('M-4 4L-20 26H-8L14 5Z', C.blue); });
  function car(x, y, s = 1, col = C.yel, taxi) { at(x, y, s, s, 0, () => { if (taxi) rr(-9, -47, 18, 9, 3, C.org, 3); sh('M-46 -8V-20C-46 -26 -34 -25 -28 -26L-18 -40H14L28 -26C44 -25 48 -20 48 -8Z', col); sh('M-22 -26L-14 -36H-2V-26ZM3 -26V-36H11L20 -26Z', C.sky, 2.8, 0); for (const k of [-26, 27]) { ci(k, -7, 9.5, C.dark); ci(k, -7, 4, C.gry, 0, 0); ln([[k, -7], [k + Math.cos(t * 9) * 4, -7 + Math.sin(t * 9) * 4]], 2); } }); }
  const tree = (x, y, s = 1, col = C.grn) => at(x, y, s, s, 0, () => { rr(-5, -26, 10, 26, 2, C.brn); sh('M-22 -26C-34 -40 -20 -56 -12 -56C-8 -72 16 -70 16 -56C30 -52 30 -32 20 -26C8 -20 -10 -20 -22 -26Z', col); });
  const ground = (y = 178, x0 = 14, x1 = 186) => ln([[x0, y], [x1, y]], 4);
  const shirt = (x, y, s = 1, col = C.blue) => at(x, y, s, s, 0, () => sh('M-14 -26Q0 -16 14 -26L34 -14L26 2L18 -3V28H-18V-3L-26 2L-34 -14Z', col));
  const coin = (x, y, r = 14, sq = 1) => at(x, y, sq, 1, 0, () => { ci(0, 0, r, C.yel); if (sq > 0.35) tx('¥', 0, 1, r * 1.25, '#b46a00'); });
  const bill = (x, y, s = 1, r = 0, n) => at(x, y, s, s, r, () => { rr(-30, -16, 60, 32, 4, '#ff8d8d'); ci(0, 0, 10, '#ffd6d6', 2.6, 0); tx(n || '¥', 0, 1, n ? 11 : 14, '#a3262b'); });
  const tick = (x, y, w = 30, h = 20, col = C.org) => { rr(x - w / 2, y - h / 2, w, h, 4, col); star(x, y, h * 0.3, '#fff'); };
  const cake = (x, y, n = 1, s = 1) => at(x, y, s, s, 0, () => { el(0, 0, 40, 8, '#fff'); rr(-32, -28, 64, 28, 6, C.pink); sh('M-32 -20Q-24 -10 -16 -20T0 -20T16 -20T32 -20V-24Q32 -29 26 -29H-26Q-32 -29 -32 -24Z', '#fff', 3, 0); for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 13; rr(a - 2.500, -44, 5, 15, 1, C.blue, 2.4); el(a, -50 + S(9, 0.8, i), 3, 5, C.org, 2.2, 0); } });
  function cat(x, y, s = 1, col = C.org, m) { at(x, y, s, s, 0, () => { ln([[20, -6], [40, -10 + S(3, 6)], [32, -34 + S(3, 5)]], 12, INK, true); ln([[20, -6], [40, -10 + S(3, 6)], [32, -34 + S(3, 5)]], 6, col, true); sh('M-18 0C-24 -30 -10 -36 0 -36C12 -36 26 -26 22 0Z', col); el(-10, -1, 6, 4, '#fff', 2.6, 0); el(8, -1, 6, 4, '#fff', 2.6, 0); sh('M-22 -56L-20 -76L-8 -66H8L20 -76L22 -56Z', col); el(0, -50, 23, 19, col); at(0, -52, 1, 1, 0, () => face(m || '', 0)); ln([[-28, -46], [-18, -45]], 2); ln([[28, -46], [18, -45]], 2); }); }
  function dog(x, y, s = 1, col = '#f2c078') { at(x, y, s, s, 0, () => { ln([[20, -14], [32, -20], [30 + S(9, 4), -36]], 11, INK, true); ln([[20, -14], [32, -20], [30 + S(9, 4), -36]], 5.5, col, true); sh('M-18 0C-22 -28 -10 -36 0 -36C12 -36 24 -26 22 0Z', col); el(0, -50, 21, 19, col); sh('M-18 -64C-32 -66 -34 -44 -26 -38C-18 -42 -18 -54 -18 -64ZM18 -64C32 -66 34 -44 26 -38C18 -42 18 -54 18 -64Z', C.brn); at(0, -50, 1, 1, 0, () => face('laugh', 0)); el(0, -46, 4, 3, INK, 0, 0); }); }

  // Des caractères « génériques » dessinés en traits (永, 木, 山 : aucun n'est un mot du HSK 1-2, ils ne donnent donc jamais la réponse).
  const GLYPHS = [
    [[[-3, -22], [4, -16]], [[-12, -9], [1, -9], [1, 20], [-6, 15]], [[-20, 0], [-7, 0], [-19, 17]], [[17, -11], [4, 0]], [[2, -2], [20, 18]]],
    [[[-20, -7], [20, -7]], [[0, -22], [0, 21]], [[-1, -6], [-19, 13]], [[1, -6], [19, 13]]],
    [[[0, -20], [0, 15]], [[-18, -5], [-18, 15], [18, 15]], [[18, -5], [18, 15]]],
  ];
  /** k = part tracée (0..1). */
  function glyph(i, x, y, s = 1, col = INK, k = 1, w = 5) {
    const g = GLYPHS[i % 3], n = k * g.length;
    at(x, y, s, s, 0, () => g.forEach((st, j) => {
      const p = clamp(n - j); if (!p) return;
      const m = p * (st.length - 1), pts = [st[0]];
      for (let a = 1; a < st.length; a++) { const f = clamp(m - a + 1); if (f) pts.push([mix(st[a - 1][0], st[a][0], f), mix(st[a - 1][1], st[a][1], f)]); }
      ln(pts, w, col);
    }));
  }

  return {
    INK, C, ME, YOU, HE, SHE, KID, OLD,
    begin(ctx, time) { c = ctx; t = time; }, time: () => t, ctx: () => c,
    L, S, E, pop, mix, step, clamp, at, alpha, paint, sh, rr, el, ci, pie, ln, limb, poly, tx, panel, head, man, arrow, turn, ptr, chk, crs, q, star, heart,
    spark, halo, zzz, bub, thk, dots, apple, ball, crate, table, chair, steam, bowl, sticks, cup, glass, plate, book, shut, clk, page, sun, moon,
    cloud, rain, house, building, school, shop, door, gift, phone, laptop, board, sheet, pencil, bulb, flag, cnflag, pin, globe, plane, car, tree,
    ground, shirt, coin, bill, tick, cake, cat, dog, glyph,
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = SceneKit;
