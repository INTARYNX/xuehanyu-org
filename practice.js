// =========================================================================
// PRACTICE — les exercices d'une leçon, tirés de son propre dialogue :
//   listen : on entend la réplique, on choisit ce qu'elle veut dire ;
//   gap    : un mot manque, on le retrouve ;
//   order  : on remet les mots dans l'ordre.
// La fabrication des questions est pure (testée dans tests/practice.test.mjs) ; l'affichage suit.
//   usage : Practice.open(lesson, { lang, vocab, own, onDone })
// =========================================================================
const Practice = (() => {
  const PATTERN = ['listen', 'gap', 'order', 'listen', 'gap', 'order', 'gap', 'order'];
  const PASS = 0.75;                       // réussite à partir de laquelle la leçon est marquée revue
  const NAMES = new Set(['小', '雪', '雨']);  // 小雪, 小雨 : des prénoms dans les dialogues
  const TIME = new Set(['今天', '明天', '昨天', '现在', '早上', '晚上', '上午', '中午', '下午', '每天', '今年', '明年', '去年', '周六', '周日', '星期天', '星期日']);
  const PRON = new Set(['我', '你', '他', '她', '我们', '你们', '他们', '她们', '您', '大家']);
  const SUBJ = new Set([...PRON, '老师', '医生', '妈妈', '爸爸', '哥哥', '姐姐', '弟弟', '妹妹', '爷爷', '奶奶', '孩子', '朋友', '学生', '同学', '天气']);
  const TWINS = [['您', '你'], ['真', '很', '非常', '太'], ['位', '个'], ['饭店', '饭馆'], ['哪儿', '哪里'], ['这儿', '这里'], ['那儿', '那里'], ['时候', '时间'], ['爸爸', '妈妈'], ['周日', '星期日', '星期天']];   // l'un va presque toujours où va l'autre

  function shuffle(a, rnd) {
    const r = a.slice();
    for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
    return r;
  }

  const sentences = hanzi => (hanzi.match(/[。！？]/g) || []).length;

  /** Répliques qu'on peut remettre en ordre : une seule phrase, de 3 à 8 mots, sans prénom. */
  const orderable = e => sentences(e.hanzi) === 1 && e.words.length >= 3 && e.words.length <= 8 && !e.words.some(w => NAMES.has(w) && /小[雪雨]/.test(e.hanzi));

  /** Mots qu'on peut cacher : présents une seule fois, pas un morceau de prénom ; ceux du niveau d'abord. */
  function gapWords(e, own) {
    const list = e.words.filter(w => e.words.filter(x => x === w).length === 1 && !(NAMES.has(w) && /小[雪雨]/.test(e.hanzi)));
    return [...list.filter(own), ...list.filter(w => !own(w))];
  }

  /**
   * Les questions d'une leçon. `own(w)` : le mot est-il du niveau de la leçon ? `vocab[w]` = { p, fr, en }.
   * Une réplique ne sert qu'une fois par type d'exercice, et le moins possible en tout.
   */
  function build(lesson, { vocab, own = () => true, lang = 'fr', rnd = Math.random }) {
    const lines = lesson.exchanges.map((e, i) => ({ e, i }));
    const uses = new Map(), out = [], hidden = new Set();
    const take = (type, ok) => {
      const free = shuffle(lines.filter(l => ok(l.e) && !out.some(q => q.type === type && q.line === l.i)), rnd)
        .sort((a, b) => (uses.get(a.i) || 0) - (uses.get(b.i) || 0));
      if (free[0]) uses.set(free[0].i, (uses.get(free[0].i) || 0) + 1);
      return free[0];
    };
    const words = [...new Set(lesson.exchanges.flatMap(e => e.words))].filter(w => !NAMES.has(w));

    const add = type => {
      if (type === 'listen') {
        const l = take(type, e => e.words.length >= 2);
        if (!l) return false;
        const others = shuffle(lines.filter((x, i) => x.e[lang] !== l.e[lang] && lines.findIndex(y => y.e[lang] === x.e[lang]) === i), rnd).slice(0, 2);     // « Au revoir ! » ne sort qu'une fois
        out.push({ type, line: l.i, choices: shuffle([l, ...others], rnd).map(x => ({ text: x.e[lang], ok: x === l })) });
      } else if (type === 'gap') {
        const l = take(type, e => e.words.length >= 3 && gapWords(e, own).some(w => !hidden.has(w)));
        if (!l) return false;
        const word = gapWords(l.e, own).find(w => !hidden.has(w));
        hidden.add(word);
        const same = w => (vocab[w] && vocab[word] && vocab[w].p === vocab[word].p) || TWINS.some(g => g.includes(w) && g.includes(word));   // 他 / 她, 您 / 你 : rien ne tranche
        const others = words.filter(w => w !== word && !same(w) && !l.e.words.includes(w));
        // longueur voisine : le bon mot ne se devine pas à sa taille
        const near = shuffle(others, rnd).sort((a, b) => Math.abs(a.length - word.length) - Math.abs(b.length - word.length)).slice(0, 3);
        out.push({ type, line: l.i, word, choices: shuffle([word, ...near], rnd).map(w => ({ text: w, pinyin: (vocab[w] || {}).p || '', ok: w === word })) });
      } else {
        const l = take(type, orderable);
        if (!l) return false;
        let tiles = shuffle(l.e.words, rnd);
        for (let n = 0; n < 5 && tiles.join() === l.e.words.join(); n++) tiles = shuffle(l.e.words, rnd);
        out.push({ type, line: l.i, answer: l.e.words, tiles });
      }
      return true;
    };
    // un dialogue court n'a pas toujours assez de phrases à remettre en ordre : un autre exercice prend la place
    for (const type of PATTERN) add(type) || add('gap') || add('listen');
    return out;
  }

  /** « 我今天… » et « 今天我… » sont tous deux justes : le temps peut suivre ou précéder le sujet. */
  function sameOrder(given, answer) {
    if (given.join('|') === answer.join('|')) return true;
    // le complément de temps en tête, qu'il tienne en un ou deux jetons (今天 ; 每 + 天)
    const time = a => (TIME.has(a[0]) ? 1 : a.length > 1 && TIME.has(a[0] + a[1]) ? 2 : 0);
    const first = time(answer), after = SUBJ.has(answer[0]) ? time(answer.slice(1)) : 0;
    const other = first && SUBJ.has(answer[first]) ? [answer[first], ...answer.slice(0, first), ...answer.slice(first + 1)]
      : after ? [...answer.slice(1, 1 + after), answer[0], ...answer.slice(1 + after)] : null;
    return !!other && given.join('|') === other.join('|');
  }

  /** La réplique, le mot caché remplacé par un blanc ; [avant, après]. */
  function split(e, word) {
    let target = e.words.slice(0, e.words.indexOf(word)).join('').length;
    for (let i = 0; i < e.hanzi.length; i++) {
      if (!/[\u4e00-\u9fff]/.test(e.hanzi[i])) continue;
      if (target-- === 0) return [e.hanzi.slice(0, i), e.hanzi.slice(i + word.length)];
    }
    return [e.hanzi, ''];
  }

  return { PASS, build, sameOrder, split, orderable };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Practice;

// ------------------------------------------------------------------ affichage
if (typeof window !== 'undefined' && typeof document !== 'undefined') (() => {
  const T = {
    fr: { progress: 'Progression', listen: 'Que dit cette réplique ?', gap: 'Quel mot manque ?', order: 'Remets la phrase dans l’ordre', play: 'Écouter', slow: 'Lentement', check: 'Vérifier', next: 'Continuer',
      right: 'Correct !', wrong: 'Pas tout à fait', quit: 'Quitter', done: 'Exercices terminés', passed: 'Leçon acquise : elle est marquée comme revue.', failed: 'Relis le dialogue, puis réessaie : c’est comme ça que ça rentre.',
      again: 'Recommencer', back: 'Retour à la leçon', skip: 'Je ne peux pas écouter maintenant', answer: 'Ta phrase', review: 'Répliques à revoir', words: 'Mots à placer' },
    en: { progress: 'Progress', listen: 'What does this line say?', gap: 'Which word is missing?', order: 'Put the sentence in order', play: 'Listen', slow: 'Slowly', check: 'Check', next: 'Continue',
      right: 'Correct!', wrong: 'Not quite', quit: 'Quit', done: 'Exercises finished', passed: 'Lesson learned: it is marked as reviewed.', failed: 'Read the dialogue again, then retry: that is how it sticks.',
      again: 'Start over', back: 'Back to the lesson', skip: 'I can’t listen right now', answer: 'Your sentence', review: 'Lines to review', words: 'Words to place' },
  };
  let box = null, S = null, backTo = null;
  const $ = sel => box.querySelector(sel);
  const src = i => `audio/l/${S.lesson.id}-${i}.mp3`;
  const line = () => S.lesson.exchanges[S.queue[S.at].line];
  const play = (slow = false) => Speech.speak(line().hanzi, { src: src(S.queue[S.at].line), slow });

  function open(lesson, opts) {
    if (box) close();
    backTo = document.activeElement;
    S = { lesson, ...opts, t: T[opts.lang] || T.fr, mute: false };
    box = document.createElement('div');
    box.className = 'practice';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', lesson.title[opts.lang]);
    let nextAt = -1e9;                                   // double tape sur « Continuer » : le second appui répondait à la question suivante
    box.addEventListener('click', e => {
      if ((e.detail > 1 || e.pointerType === 'touch') && e.timeStamp - nextAt < 400) { e.stopPropagation(); e.preventDefault(); return; }
      if (e.target.closest?.('[data-next], [data-check]')) nextAt = e.timeStamp;
    }, true);
    document.body.appendChild(box);
    document.body.classList.add('practising');
    start();
  }

  function close() {
    if (!box) return;
    Speech.stop();
    box.remove();
    box = S = null;
    document.body.classList.remove('practising');
    if (backTo && backTo.focus) backTo.focus({ preventScroll: true });
  }

  function start() {
    const all = Practice.build(S.lesson, S);
    S.queue = S.mute ? all.filter(q => q.type !== 'listen') : all;
    S.total = S.queue.length;
    S.at = 0;
    S.missed = new Set();
    render();
  }

  function render() {
    Speech.stop();
    const { t } = S, q = S.queue[S.at];
    S.answered = false;
    if (!q) return summary();
    const e = line();
    let body = '';
    if (q.type === 'listen') {
      const big = `<div class="pr-audio big"><button type="button" class="pr-big-play" data-play aria-label="${t.play}"><i class="fa-solid fa-volume-high"></i></button><button type="button" class="btn" data-slow>${t.slow}</button></div>`;
      body = `${big}<div class="pr-choices">${q.choices.map((c, i) => `<button type="button" class="pr-choice" data-i="${i}"><span class="pr-key" aria-hidden="true">${i + 1}</span>${esc(c.text)}</button>`).join('')}</div>
        <button type="button" class="link-btn" data-mute>${t.skip}</button>`;
    } else if (q.type === 'gap') {
      const [before, after] = Practice.split(e, q.word);
      body = `<p class="pr-line" lang="zh-Hans">${esc(before)}<span class="pr-gap" data-gap>${'\u3000'.repeat(q.word.length)}</span>${esc(after)}</p>
        <p class="pr-tr">${esc(e[S.lang])}</p>
        <div class="pr-choices two">${q.choices.map((c, i) => `<button type="button" class="pr-choice" data-i="${i}"><span class="pr-key" aria-hidden="true">${i + 1}</span><span class="pr-word"><span class="pr-hz" lang="zh-Hans">${esc(c.text)}</span><span class="pr-py">${esc(c.pinyin)}</span></span></button>`).join('')}</div>`;
    } else {
      S.placed = [];
      body = `<p class="pr-tr big">${esc(e[S.lang])}</p>
        <div class="pr-answer" data-answer role="group" aria-label="${t.answer}"></div>
        <div class="pr-tiles" data-tiles role="group" aria-label="${t.words}"></div>`;
    }
    box.innerHTML = `
      <div class="pr-top"><button type="button" class="btn icon" data-quit aria-label="${t.quit}"><i class="fa-solid fa-xmark"></i></button>
        <div class="mastery-bar" role="progressbar" aria-label="${t.progress}" aria-valuemin="0" aria-valuemax="${S.queue.length}" aria-valuenow="${S.at}"><i style="width:${(S.at / S.queue.length) * 100}%"></i></div>
        <span class="pr-count">${S.at + 1} / ${S.queue.length}</span></div>
      <div class="pr-stage"><h2 class="pr-prompt" tabindex="-1">${t[q.type]}</h2><div class="card pr-card">${body}</div></div>
      <div class="pr-dock" data-dock aria-live="polite">${q.type === 'order' ? `<button type="button" class="btn primary big" data-check disabled>${t.check}</button>` : ''}</div>`;
    $('[data-quit]').addEventListener('click', close);
    $('[data-play]')?.addEventListener('click', () => play());
    $('[data-slow]')?.addEventListener('click', () => play(true));
    $('[data-mute]')?.addEventListener('click', () => {
      S.mute = true;
      S.queue = S.queue.filter((x, i) => i < S.at || x.type !== 'listen');
      S.total = S.queue.filter(x => !x.again).length;            // le score ne compte que ce qui est posé
      render();
    });
    box.querySelectorAll('.pr-choice').forEach(b => b.addEventListener('click', () => choose(b)));
    $('[data-check]')?.addEventListener('click', checkOrder);
    if (q.type === 'order') drawTiles();
    if (q.type === 'listen') setTimeout(() => { if (S && S.queue[S.at] === q && !S.answered) play(); }, 350);
    $('.pr-prompt').focus({ preventScroll: true });
  }

  function choose(btn) {
    if (S.answered) return;
    const q = S.queue[S.at], i = Number(btn.dataset.i), ok = q.choices[i].ok;
    box.querySelectorAll('.pr-choice').forEach((b, k) => {
      b.disabled = true;
      if (q.choices[k].ok) b.classList.add('right');
    });
    if (!ok) btn.classList.add('wrong');
    if (q.type === 'gap') { const g = $('[data-gap]'); g.textContent = q.word; g.classList.add('filled'); }
    settle(ok);
  }

  /** Les jetons : ceux posés (dans l'ordre) et ceux qui restent ; un clic fait passer de l'un à l'autre. */
  function drawTiles(focus) {
    const q = S.queue[S.at];
    const tile = (i, on) => `<button type="button" class="pr-tile" data-tile="${i}" lang="zh-Hans"${on ? '' : ' data-off'}>${esc(q.tiles[i])}</button>`;
    $('[data-answer]').innerHTML = S.placed.map(i => tile(i, true)).join('');
    $('[data-tiles]').innerHTML = q.tiles.map((_, i) => (S.placed.includes(i) ? `<span class="pr-tile ghost" lang="zh-Hans" aria-hidden="true">${esc(q.tiles[i])}</span>` : tile(i, false))).join('');
    box.querySelectorAll('[data-tile]').forEach(b => b.addEventListener('click', () => {
      if (S.answered) return;
      const i = Number(b.dataset.tile);
      S.placed = S.placed.includes(i) ? S.placed.filter(x => x !== i) : [...S.placed, i];
      drawTiles(true);
    }));
    const check = $('[data-check]');
    check.disabled = S.placed.length !== q.tiles.length;
    if (focus) (check.disabled ? $('[data-tiles] button') : check)?.focus({ preventScroll: true });
  }

  function checkOrder() {
    if (S.answered) return;
    const q = S.queue[S.at];
    const ok = Practice.sameOrder(S.placed.map(i => q.tiles[i]), q.answer);
    $('[data-answer]').classList.add(ok ? 'right' : 'wrong');
    settle(ok);
  }

  /** Correction : la réplique entière, son pinyin, sa traduction, et sa lecture. */
  function settle(ok) {
    const { t } = S, q = S.queue[S.at], e = line();
    S.answered = true;
    const mute = $('[data-mute]');
    if (mute) mute.hidden = true;
    if (!ok && !q.again) { S.missed.add(q); S.queue.push({ ...q, again: true }); }      // revient une fois, à la fin
    const dock = $('[data-dock]');
    dock.classList.add(ok ? 'ok' : 'ko');
    dock.innerHTML = `<div class="pr-fb"><b><i class="fa-solid ${ok ? 'fa-circle-check' : 'fa-circle-xmark'}"></i> ${ok ? t.right : t.wrong}</b>
        <span class="pr-hz" lang="zh-Hans">${esc(e.hanzi)}</span><span class="pr-py">${esc(LessonsPinyin.phrasePinyin(e.pinyin, e.hanzi))}</span><span>${esc(e[S.lang])}</span></div>
      <button type="button" class="btn primary big" data-next>${t.next}</button>`;
    $('[data-next]').addEventListener('click', () => { S.at++; render(); });
    $('[data-next]').focus({ preventScroll: true });
    dock.scrollIntoView?.({ block: 'nearest' });          // téléphone couché : « Continuer » était sous l'écran
    if (!S.mute) play();
  }

  function summary() {
    const { t } = S, good = S.total - S.missed.size, passed = S.total > 0 && good / S.total >= Practice.PASS;
    if (passed) S.onDone?.();
    const lines = [...new Set([...S.missed].map(q => q.line))].sort((a, b) => a - b).map(i => ({ i, e: S.lesson.exchanges[i] }));
    const missed = !lines.length ? '' : `<div class="pr-missed"><h3>${t.review}</h3>${lines.map(({ i, e }) =>
      `<button type="button" class="pr-missed-line" data-line="${i}" title="${t.play}"><i class="fa-solid fa-volume-high" aria-hidden="true"></i><span><span class="pr-hz" lang="zh-Hans">${esc(e.hanzi)}</span><span class="pr-py">${esc(LessonsPinyin.phrasePinyin(e.pinyin, e.hanzi))}</span><span>${esc(e[S.lang])}</span></span></button>`).join('')}</div>`;
    box.innerHTML = `<div class="pr-stage"><div class="card pr-card pr-end">
        <div class="pr-cup ${passed ? '' : 'low'}"><i class="fa-solid ${passed ? 'fa-trophy' : 'fa-book-open'}"></i></div>
        <h2 class="pr-prompt" tabindex="-1">${t.done}</h2><div class="pr-score ${passed ? '' : 'low'}">${good} / ${S.total}</div><p>${passed ? t.passed : t.failed}</p>${missed}</div></div>
      <div class="pr-dock two"><button type="button" class="btn big" data-again>${t.again}</button><button type="button" class="btn primary big" data-quit>${t.back}</button></div>`;
    $('[data-quit]').addEventListener('click', close);
    $('[data-again]').addEventListener('click', start);
    if (passed && typeof Confetti !== 'undefined') Confetti.burst($('.pr-cup'));
    box.querySelectorAll('[data-line]').forEach(b => b.addEventListener('click', () => { const i = Number(b.dataset.line); Speech.speak(S.lesson.exchanges[i].hanzi, { src: src(i) }); }));
    $('.pr-prompt').focus({ preventScroll: true });
  }

  document.addEventListener('keydown', ev => {
    if (!box || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.key === 'Escape') { ev.stopPropagation(); close(); return; }
    if (ev.key === 'Tab') {                              // le clavier reste dans l'exercice
      const f = [...box.querySelectorAll('button:not(:disabled)')];
      if (!f.length) return;
      if (ev.shiftKey && (document.activeElement === f[0] || !f.includes(document.activeElement))) { ev.preventDefault(); f[f.length - 1].focus(); }
      else if (!ev.shiftKey && document.activeElement === f[f.length - 1]) { ev.preventDefault(); f[0].focus(); }
      return;
    }
    const n = Number(ev.key);
    if (n >= 1 && n <= 4 && !S.answered) box.querySelectorAll('.pr-choice')[n - 1]?.click();
    else if (ev.key === 'Backspace' && S.placed?.length && !S.answered && S.queue[S.at]?.type === 'order') { S.placed.pop(); drawTiles(true); }
    else if (ev.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') box.querySelector('[data-next], [data-check]:not(:disabled)')?.click();
  }, true);

  window.Practice = Object.assign(Practice, { open, close });
})();
