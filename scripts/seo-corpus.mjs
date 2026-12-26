// Pages de lecture générées par build-seo.mjs à partir du corpus du site (que des mots HSK 1-2) :
//   textes/      textes gradués          (texts/hsk1.json, texts/hsk2.json)
//   dialogues/   les dialogues des leçons (lessons/hsk1.json, lessons/hsk2.json)
//   grammaire/   une page par mot-clé de grammaire (lessons/hsk*-grammar.json)
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';

import { nameEn, enUrl, localize, slugify } from './seo-lang.mjs';

const LessonsPinyin = createRequire(import.meta.url)('../lessons-pinyin.js');

// Une page de grammaire par mot-clé, pas par point : plusieurs points des leçons expliquent le même mot, et une page
// par point serait trop maigre. `tok` : mots (découpés) qui font d'une phrase un exemple ; `rx` : motif quand le mot seul
// ne suffit pas. Un point absent d'ici reçoit sa propre page, avec son repère `rx`.
const GROUPS = [
  { level: 1, slug: 'shi', en: "to be, it is, it is not", key: '是', title: "être, c'est, ce n'est pas", ids: ['shi', 'zheshi', 'bushi', 'renguo'], tok: ['是'] },
  { level: 1, slug: 'hen', en: "before an adjective", key: '很 et 非常', title: 'devant un adjectif', ids: ['hen', 'feichang', 'adv'], tok: ['很', '非常'] },
  { level: 1, slug: 'ma', en: "asking a question and answering it", key: '吗', title: 'poser une question et y répondre', ids: ['ma', 'ellipsis', 'intonation'], tok: ['吗'] },
  { level: 1, slug: 'ye', en: "also", key: '也', title: 'aussi', ids: ['ye'], tok: ['也'] },
  { level: 1, slug: 'dou', en: "all, only", key: '都 et 只', title: 'tous, seulement', ids: ['dou', 'zhi'], tok: ['都', '只'] },
  { level: 1, slug: 'ne', en: "and you?", key: '呢', title: 'et toi ?', ids: ['ne'], tok: ['呢'] },
  { level: 1, slug: 'zai', en: "place and action in progress", key: '在', title: 'le lieu et l’action en cours', ids: ['zai_v', 'zai_loc', 'youzai', 'zai_prog', 'zhengzai'], tok: ['在', '正在'] },
  { level: 1, slug: 'men', en: "pronouns and their plural", key: '们, 它, 这些', title: 'les pronoms et leur pluriel', ids: ['men', 'ta', 'zhexie'], rx: /们|它|[这那]些/ },
  { level: 1, slug: 'yao', en: "to want, must, to be about to", key: '要', title: 'vouloir, devoir, être sur le point de', ids: ['yao', 'yao2', 'yao3', 'yaole'], tok: ['要'] },
  { level: 1, slug: 'xiang', en: "to feel like doing", key: '想 et 想要', title: 'avoir envie de', ids: ['xiang', 'xiangyao'], tok: ['想', '想要'] },
  { level: 1, slug: 'bu', en: "negation", key: '不', title: 'la négation', ids: ['bu'], tok: ['不'] },
  { level: 1, slug: 'mei', en: "not to have, not to have done", key: '没有', title: 'ne pas avoir, ne pas avoir fait', ids: ['mei', 'mei2'], tok: ['没有', '没'] },
  { level: 1, slug: 'you', en: "to have, there is", key: '有', title: 'avoir, il y a', ids: ['you'], tok: ['有'] },
  { level: 1, slug: 'tai-le', en: "exclamation", key: '太…了 et 真', title: "l'exclamation", ids: ['taile', 'zhen'], rx: /太.{1,4}了|真/ },
  { level: 1, slug: 'he', en: "listing things, doing something with someone", key: '和 et 、', title: 'énumérer, faire avec quelqu’un', ids: ['he', 'dunhao', 'he2'], rx: /和|、/ },
  { level: 1, slug: 'classificateurs', en: "measure words", key: '个, 口, 件', title: 'les classificateurs', ids: ['ge', 'liang', 'nounpred', 'jian', 'yige'], rx: /[一两三四五六七八九十几这那哪](个|口|件|本|块|家)/ },
  { level: 1, slug: 'questions', en: "question words", key: '哪, 几, 什么', title: 'les mots interrogatifs', ids: ['nar', 'nali', 'nage', 'nastar', 'ji', 'shihou'], rx: /哪|谁|什么|几|多少/ },
  { level: 1, slug: 'zenme', en: "how?", key: '怎么 et 怎么样', title: 'comment ?', ids: ['zenme', 'zenmeyang'], tok: ['怎么', '怎么样'] },
  { level: 1, slug: 'qu', en: "to go and do, to go by train", key: '去', title: 'aller faire, aller en train', ids: ['qu', 'zuo', 'serial'], tok: ['去'] },
  { level: 1, slug: 'heure-date', en: "time, date and order", key: '点, 月, 号, 第', title: "heure, date et rang", ids: ['time', 'date', 'qianhou', 'di'], rx: /第[一二三四五六七八九十]|[零一二三四五六七八九十几两]点|[一二三四五六七八九十几]月|[一二三四五六七八九十几]号/ },
  { level: 1, slug: 'de', en: "possession and description", key: '的', title: 'possession et description', ids: ['de', 'de2', 'kin', 'adj1', 'adjde'], tok: ['的'] },
  { level: 1, slug: 'shang', en: "going to work, to class", key: '上班, 上课, 上学', title: 'aller au travail, en cours', ids: ['shang'], rx: /上[班课学]/ },
  { level: 1, slug: 'fangwei', en: "saying where things are", key: '上, 里, 边', title: 'situer une chose', ids: ['fangwei'], rx: /[子间店校园包][上里]|[上下里外前后]边|这边|那边/ },
  { level: 1, slug: 'le', en: "completed action, new situation", key: '了', title: 'action accomplie, état nouveau', ids: ['le2', 'le', 'lezhong'], tok: ['了'], not: /太.{1,4}了|要.*了/ },
  { level: 1, slug: 'yidianr', en: "a little, some", key: '一点儿, 有点儿, 有些', title: 'un peu, quelques', ids: ['yidianer', 'youdianr', 'yixie', 'yixie2', 'youde'], rx: /一点儿|有点儿|[一有]些|有的/ },
  { level: 1, slug: 'hao', en: "好 before a verb", key: '好看, 好好', title: '好 devant un verbe', ids: ['hao', 'haohao'], rx: /好[看听吃喝玩]|好好/ },
  { level: 1, slug: 'xihuan', en: "liking, giving an opinion", key: '喜欢, 爱, 觉得', title: 'aimer, donner son avis', ids: ['xihuan', 'ai', 'juede'], tok: ['喜欢', '爱', '觉得'] },
  { level: 1, slug: 'hui-neng', en: "to know how to, to be able to", key: '会, 能, 可以', title: 'savoir faire, pouvoir', ids: ['hui', 'neng', 'keyi'], tok: ['会', '能', '可以'] },
  { level: 1, slug: 'zhidao', en: "to know, to be acquainted with", key: '知道 et 认识', title: 'savoir, connaître', ids: ['zhidao'], tok: ['知道', '认识'] },
  { level: 1, slug: 'kanjian', en: "perceiving or not", key: '看见 et 看不见', title: 'percevoir ou non', ids: ['bujian'], rx: /[看听]见|不见/ },
  { level: 1, slug: 'ba', en: "suggesting, moving on", key: '吧 et 那', title: 'proposer, enchaîner', ids: ['ba', 'na'], tok: ['吧'] },
  { level: 1, slug: 'gei', en: "to give, to someone", key: '给', title: 'donner, à quelqu’un', ids: ['gei', 'shuangbin'], tok: ['给'] },
  { level: 1, slug: 'zai-encore', en: "again", key: '再', title: 'encore, de nouveau', ids: ['zai3'], tok: ['再'] },
  { level: 1, slug: 'qing', en: "please", key: '请', title: "s'il vous plaît", ids: ['qing'], tok: ['请'] },
  { level: 1, slug: 'duo-shao', en: "many, few", key: '多 et 少', title: 'beaucoup, peu', ids: ['duoshao'], tok: ['多', '少'] },
  { level: 2, slug: 'gen-yiqi', en: "with, together", key: '跟 et 一起', title: 'avec, ensemble', ids: ['h2_yiqi', 'h2_gen', 'h2_gen_yiqi'], tok: ['跟', '一起'] },
  { level: 2, slug: 'cong', en: "from, since, through", key: '从', title: 'de, depuis, par', ids: ['h2_congdao', 'h2_cong_v', 'h2_congxiao'], tok: ['从'] },
  { level: 2, slug: 'li-wang', en: "distance and direction", key: '离 et 往', title: 'distance et direction', ids: ['h2_li', 'h2_wang'], tok: ['离', '往'] },
  { level: 2, slug: 'bie', en: "don't", key: '别', title: 'ne faites pas', ids: ['h2_bie', 'h2_biewang'], tok: ['别'] },
  { level: 2, slug: 'guo-ci', en: "having done it before, how many times", key: '过 et 次', title: "l'avoir déjà fait, combien de fois", ids: ['h2_guo', 'h2_cishu'], rx: /[去吃看来学听做买住用]过|[一两三四五六七八九十几]次/ },
  { level: 2, slug: 'jiu', en: "so soon, right there, at once", key: '就', title: 'si vite, juste là, aussitôt', ids: ['h2_jiu_place', 'h2_jiu_time', 'h2_xianzaijiu', 'h2_wan_jiu'], tok: ['就'], not: /就要/ },
  { level: 2, slug: 'jiuyao', en: "soon", key: '就要…了 et 快要…了', title: 'bientôt', ids: ['h2_jiuyao', 'h2_kuaiyao'], rx: /(就要|快要).*了/ },
  { level: 2, slug: 'resultat', en: "the result after the verb", key: '做错, 找到, 吃完', title: 'le résultat après le verbe', ids: ['h2_res_cuo', 'h2_res_dao'], rx: /[做写说看听走打]错|(准备|做|想|写)好[了，。？！]|[做吃写看说洗卖听读]完|[找买看听收想]到/ },
  { level: 2, slug: 'bi', en: "comparing", key: '比', title: 'comparer', ids: ['h2_bi', 'h2_bi_num'], tok: ['比'] },
  { level: 2, slug: 'zheme', en: "to this degree, in this way", key: '这么 et 这样', title: 'à ce point, de cette manière', ids: ['h2_zheme', 'h2_zheyang'], rx: /[这那]么[^，]|[这那]样/ },
  { level: 2, slug: 'classificateurs-2', en: "more measure words", key: '条, 间, 位, 名', title: 'autres classificateurs', ids: ['h2_tiao', 'h2_jian', 'h2_wei', 'h2_ming'], rx: /[一两三四五六七八九十几这那哪](条|件|间|位|名)/ },
  { level: 2, slug: 'direction', en: "来 and 去 after the verb", key: '上来, 过去', title: '来 et 去 après le verbe', ids: ['h2_lai_qu', 'h2_dir_guolai', 'h2_laiqu'], rx: /[上下进出回过起][来去]|来.去/, not: /过去的|起来[晚早]/ },
  { level: 2, slug: 'zhe', en: "a lasting state, while doing", key: '着 et 正', title: 'un état qui dure, en faisant', ids: ['h2_zhe', 'h2_v_zhe_v', 'h2_zheng'], tok: ['着', '正'] },
  { level: 2, slug: 'bu-le', en: "the situation has changed", key: '不…了', title: 'la situation a changé', ids: ['h2_le_change', 'h2_bu_le'], rx: /不.{1,3}了|[晴阴]了/ },
  { level: 2, slug: 'yixia', en: "a little while", key: '一下, 想一想, 一会儿', title: 'un petit moment', ids: ['h2_yixia', 'h2_v_yi_v', 'h2_zai_yihuir'], rx: /一下(?!子)|(.)一\1|一会儿/ },
  { level: 2, slug: 'de-nom', en: "describing a noun with a place or an action", key: '的', title: 'décrire un nom avec un lieu ou une action', ids: ['h2_loc_de', 'h2_rel_de'], rx: /([前后左右上下里外旁](面|边))的|[做买送写看住说吃]的[^。？！，]/ },
  { level: 2, slug: 'yijing', en: "already, not yet", key: '已经 et 还没有', title: 'déjà, pas encore', ids: ['h2_yijing', 'h2_hai_mei'], rx: /已经|还没/ },
  { level: 2, slug: 'duo-shao-verbe', en: "more, less, how much", key: '多 et 少', title: 'plus, moins, combien', ids: ['h2_duoshao_v', 'h2_duo_num', 'h2_duochang'], rx: /多[长大远高]|[多少](吃|喝|看|听|说|写|读|休息|运动|睡|买|穿|走|做)|[十百千万]多/ },
  { level: 2, slug: 'shi-de', en: "specifying who, when, where", key: '是…的', title: 'préciser qui, quand, où', ids: ['h2_shide'], rx: /是(你|我|他|她|谁|什么时候|怎么|在|坐|昨天|去年|跟|从).{1,9}的[。？！]/, not: /是[你我他她]们?的[。？！]/ },
  { level: 2, slug: 'youshi', en: "often, sometimes", key: '经常 et 有时', title: 'souvent, parfois', ids: ['h2_youshi'], tok: ['经常', '有时', '有时候'] },
  { level: 2, slug: 'v-zai', en: "the place after the verb", key: '站在, 坐在, 住在', title: 'le lieu après le verbe', ids: ['h2_v_zai'], rx: /[站坐住放写]在/ },
  { level: 2, slug: 'mei-dou', en: "every, without exception", key: '每…都', title: 'chaque, sans exception', ids: ['h2_meidou'], rx: /每/ },
  { level: 2, slug: 'de-adverbe-complement', en: "the way of doing something", key: '得 et 地', title: "la manière d'agir", ids: ['h2_de_comp', 'h2_de_adv'], tok: ['得', '地'] },
  { level: 2, slug: 'keneng-xiwang', en: "supposing, hoping", key: '可能 et 希望', title: 'supposer, espérer', ids: ['h2_keneng', 'h2_xiwang'], tok: ['可能', '希望'] },
];
// Les adresses anglaises des pages de grammaire dont le nom est en français ; les autres gardent leur pinyin.
const SLUG_EN = {
  classificateurs: 'measure-words', 'classificateurs-2': 'measure-words-2', questions: 'question-words', 'heure-date': 'time-date', 'zai-encore': 'zai-again',
  'duree-le': 'duration-le', resultat: 'result', direction: 'direction', 'de-nom': 'de-noun', 'de-adverbe-complement': 'de-adverb-complement', 'duo-shao-verbe': 'duo-shao-verb',
};
const TOKENS = { h2_zui: ['最'], h2_haishi: ['还是'], h2_rang: ['让'] };
const RX = { h2_shihou: /的时候/, h2_suiran: /虽然/, h2_yinwei: /因为|所以/ };
// Films racontés : un mot du texte dont l'illustration (la nôtre) ouvre la page ; jamais d'affiche, de photo ni de logo.
const FILM_WORD = {
  titanic: '酒店', 'roi-lion': '猫', 'monde-de-nemo': '鱼', 'maman-j-ai-rate-l-avion': '家', 'et-l-extra-terrestre': '打电话', 'forrest-gump': '跑步',
  'seul-au-monde': '飞机', 'retour-vers-le-futur': '开车', 'un-jour-sans-fin': '早上', ratatouille: '菜', 'la-haut': '鸟', 'le-terminal': '机场',
  'amelie-poulain': '咖啡', hatchi: '狗', 'toy-story': '房间', 'les-dents-de-la-mer': '游泳', 'le-voyage-de-chihiro': '饭馆', 'mon-voisin-totoro': '车站',
  'the-truman-show': '电视', 'kung-fu-panda': '包子', intouchables: '朋友', 'billy-elliot': '跳舞',
};
const NOT_ENGLISH = ['amelie-poulain', 'le-voyage-de-chihiro', 'mon-voisin-totoro', 'intouchables'];                      // le titre anglais n'y est pas le titre original
const VOUS = [['Ajoute 吗', 'Ajoutez 吗'], ['Compare 三', 'Comparez 三']];                                       // les leçons tutoient, ces pages vouvoient

export function buildCorpus({ ROOT, SITE, V, esc, zh, nb, fit, width, short, shell, words, wordUrl, pictures }) {
  const read = f => (existsSync(join(ROOT, f)) ? JSON.parse(readFileSync(join(ROOT, f), 'utf8').replace(/^\ufeff/, '')) : null);
  const HAN = /[\u4e00-\u9fff]/g;
  const hans = s => (s.match(HAN) || []).length;
  const say = s => LessonsPinyin.phrasePinyin(s.pinyin, s.hanzi);
  const vocab = new Map();
  for (const w of words) if (w.level <= 2 && !vocab.has(w.char)) vocab.set(w.char, w);

  // ------------------------------------------------------------------ corpus
  const texts = [], films = [], dialogues = [], points = [];
  const load = (t, extra) => {
    let n = 0;
    const paragraphs = t.paragraphs.map(p => p.map(s => ({ ...s, src: `audio/t/${t.id}-${n++}.mp3` })));
    return { ...t, ...extra, paragraphs, lines: paragraphs.flat() };
  };
  for (const level of [1, 2]) {
    for (const t of read(`texts/hsk${level}.json`)?.texts || []) {
      texts.push(load(t, { level, kind: 'texte', url: `/textes/${t.id}.html`, name: t.title.fr, nameEn: t.title.en }));
    }
    for (const l of read(`lessons/hsk${level}.json`)?.lessons || []) {
      const lines = l.exchanges.map((e, i) => ({ ...e, src: `audio/l/${l.id}-${i}.mp3` }));
      dialogues.push({ ...l, level, kind: 'dialogue', url: `/dialogues/${l.id}.html`, name: l.title.fr, nameEn: l.title.en, paragraphs: [lines], lines });
    }
    for (const p of read(`lessons/hsk${level}-grammar.json`)?.points || []) points.push({ ...p, level });
  }
  for (const t of read('texts/films.json')?.texts || []) {
    const slug = t.id.replace(/^film-/, '');
    films.push(load(t, { slug, kind: 'film', url: `/films/${slug}.html`, name: t.film.fr, nameEn: t.film.en }));
  }
  const docs = [...texts, ...films, ...dialogues];
  // Une adresse anglaise vient du titre anglais : le changer change l'adresse.
  for (const d of docs) nameEn(d.url, d.kind === 'dialogue' ? `/en${d.url}` : `/en/${d.kind}s/${slugify(d.nameEn)}.html`.replace('/textes/', '/texts/'));
  const KIND_EN = { texte: 'Text', film: 'Film', dialogue: 'Dialogue' };
  const KIND = { texte: 'Texte', film: 'Film', dialogue: 'Dialogue' };
  // Les enregistrements arrivent après les textes : une phrase n'a son bouton, et une page ne promet l'audio, que si les fichiers existent.
  const files = new Map();
  const recorded = s => { if (!files.has(s.src)) files.set(s.src, existsSync(join(ROOT, s.src))); return files.get(s.src); };
  for (const d of docs) d.audio = d.lines.every(recorded);
  for (const d of docs) { d.chars = d.lines.reduce((n, s) => n + hans(s.hanzi), 0); d.words = [...new Set(d.lines.flatMap(s => s.words))].filter(w => vocab.has(w)); }

  // ------------------------------------------------------------------ morceaux communs
  // La version anglaise d'un élément, à poser dans sa balise ouvrante : lang.js échange les deux textes.
  const enHtml = html => ` data-en-html="${esc(html)}"`;
  const en = text => enHtml(zh(text));
  /** Les premiers sens anglais d'un mot, sans doublon ni remarque de prononciation. */
  const glossEn = (w, n) => [...new Set(w.en.map(x => x.replace(/\s*\(also pr\.[^)]*\)/g, '').trim()))].filter(x => x && !/^also pr\./.test(x)).slice(0, n).join('; ') || short(w.fr, n);
  const line = (s, i, mark) => {
    const at = mark ? s.hanzi.indexOf(mark) : -1;
    const text = at < 0 ? esc(s.hanzi) : `${esc(s.hanzi.slice(0, at))}<mark>${esc(mark)}</mark>${esc(s.hanzi.slice(at + mark.length))}`;
    return `<li class="ph"${s.who ? ` data-who="${s.who}"` : ''}>${recorded(s) ? `<button type="button" class="say" data-src="${s.src}" data-text="${esc(s.hanzi)}" aria-label="Écouter la phrase${i === null ? '' : ` ${i + 1}`}" data-en-label="Listen to the sentence${i === null ? '' : ` ${i + 1}`}"><i class="fa-solid fa-volume-high" aria-hidden="true"></i></button>` : ''}${s.who ? `<b class="who">${s.who}</b>` : ''}<div>`
      + `<p class="py">${esc(say(s))}</p><p class="hz" lang="zh-Hans">${text}</p><p class="tr-fr">${zh(s.fr)}</p><p class="tr-en" lang="en">${zh(s.en)}</p></div></li>`;
  };
  const tools = `<div class="read-tools" hidden>
        <button type="button" class="chip" id="playAll"><i class="fa-solid fa-play" aria-hidden="true"></i> <span${en('Listen to all')}>Tout écouter</span></button>
        <button type="button" class="chip" data-toggle="py" aria-pressed="true">Pinyin</button>
        <button type="button" class="chip" data-toggle="tr" aria-pressed="true"${en('Translation')}>Traduction</button>
        <button type="button" class="chip" id="printPage"${en('Print')}>Imprimer</button>
      </div>`;
  const body = d => {
    let i = 0;
    return d.paragraphs.map(p => `<ol class="phrases${d.kind === 'dialogue' ? ' talk' : ''}">\n${p.map(s => line(s, i++)).join('\n')}\n</ol>`).join('\n');
  };
  const wordTable = (list, title) => (!list.length ? '' : `<h3>${title}</h3>
      <ul class="lex">${list.map(c => { const w = vocab.get(c); return `<li><a href="${wordUrl(w)}" lang="zh-Hans">${esc(c)}</a><span class="py">${esc(w.pinyin)}</span><span${en(glossEn(w, 2))}>${zh(short(w.fr, 2) || short(w.en, 2))}</span></li>`; }).join('')}</ul>`);
  const lexicon = d => {
    const of = l => d.words.filter(c => vocab.get(c).level === l);
    return `<section class="card read-words"><h2${en(`The ${d.words.length} words of the ${d.kind === 'dialogue' ? 'dialogue' : 'text'}`)}>Les ${d.words.length} mots ${d.kind === 'dialogue' ? 'du dialogue' : 'du texte'}</h2>
      ${d.level === 1 ? wordTable(of(1), 'HSK 1') : wordTable(of(2), 'HSK 2') + wordTable(of(1), 'HSK 1')}
    </section>`;
  };
  const crumbs = trail => `<nav class="crumbs" aria-label="Fil d'Ariane" data-en-label="Breadcrumb">${trail.map(([name, url, nameEn]) => (url ? `<a href="${url}"${en(nameEn)}>${zh(name)}</a>` : `<span${en(nameEn)}>${zh(name)}</span>`)).join(' › ')}</nav>`;
  const breadcrumb = (trail, canonical) => ({
    '@type': 'BreadcrumbList',
    itemListElement: trail.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + (url || canonical) })),
  });
  const pager = (list, i, hub, label, labelEn) => {
    const a = list[i - 1], b = list[i + 1];
    return `<nav class="seo-pager" aria-label="Pages voisines" data-en-label="Nearby pages">${a ? `<a href="${a.url}" rel="prev"${en(`← ${a.nameEn}`)}>← ${zh(a.name)}</a>` : '<span></span>'}<a href="${hub}"${en(labelEn)}>${label}</a>${b ? `<a href="${b.url}" rel="next"${en(`${b.nameEn} →`)}>${zh(b.name)} →</a>` : '<span></span>'}</nav>`;
  };
  const extraHead = `<script defer src="/speech.js?v=${V}"></script>\n<script defer src="/seo.js?v=${V}"></script>\n`;
  const pages = [];
  const pickTitle = (...options) => options.flatMap(t => [`${t} | xuehanyu`, t]).find(t => width(t) <= 60) || fit(options[options.length - 1], 60, width);
  const pickDesc = (...options) => options.find(t => t.length <= 158) || fit(options[options.length - 1], 158);
  /** Une page de lecture : `html` porte les deux langues, localize() n'en garde qu'une. */
  const page = ({ url, title, titleEn, desc, descEn, trail, html, ld = {}, ldEn = ld, level, priority = '0.7' }) => pages.push({
    url, priority,
    html: lang => {
      const en = lang === 'en', name = en ? pickTitle(...[titleEn].flat()) : title, description = en ? descEn : desc, own = en ? enUrl(url) : url;
      return shell({
        lang, url, title: name, desc: description, extraHead, base: true, body: `    ${localize(`${crumbs(trail)}\n${html}`, lang)}`,
        jsonld: { '@context': 'https://schema.org', '@graph': [
          { '@type': 'LearningResource', name, description, url: SITE + own, inLanguage: ['zh-Hans', lang], isAccessibleForFree: true,
            ...(level ? { educationalLevel: `HSK ${level}` } : {}), publisher: { '@type': 'Organization', name: 'xuehanyu', url: SITE + '/' }, ...(en ? ldEn : ld) },
          breadcrumb(en ? trail.map(([, u, n]) => [n, u && enUrl(u)]) : trail, own),
        ] },
      });
    },
  });

  // ------------------------------------------------------------------ grammaire : une page par mot-clé
  const grouped = new Set(GROUPS.flatMap(g => g.ids));
  const byId = new Map(points.map(p => [p.id, p]));
  const grammar = [
    ...GROUPS.map(g => ({ ...g, points: g.ids.map(id => byId.get(id)).filter(Boolean) })),
    ...points.filter(p => !grouped.has(p.id)).map(p => {
      const [key, ...rest] = p.title.fr.split(' : ');
      return { level: p.level, slug: p.id.replace(/^h2_/, '').replace(/_/g, '-'), key, title: rest.join(' : '), points: [p], tok: TOKENS[p.id], rx: RX[p.id] || (p.rx && !TOKENS[p.id] ? new RegExp(p.rx) : null) };
    }),
  ].filter(g => g.points.length).sort((a, b) => a.level - b.level || points.indexOf(a.points[0]) - points.indexOf(b.points[0]));
  const lessonOf = new Map(dialogues.map(d => [d.id, d]));
  for (const g of grammar) {
    g.name = g.title ? `${g.key} : ${g.title}` : g.key;
    g.keyEn = g.key.replace(' et ', ' and ');
    g.nameEn = g.en ? `${g.keyEn}: ${g.en}` : g.points[0].title.en;
    g.url = `/grammaire/hsk${g.level}-${g.slug}.html`;
    nameEn(g.url, `/en/grammar/hsk${g.level}-${SLUG_EN[g.slug] || g.slug}.html`);
    for (const p of g.points) p.page = g;
    const used = new Set(g.points.map(p => lessonOf.get(p.lesson)?.exchanges[p.line].hanzi));
    const hit = s => (g.tok ? g.tok.some(t => s.words.includes(t)) : g.rx.test(s.hanzi)) && !(g.not && g.not.test(s.hanzi));
    const found = docs.filter(d => d.level <= g.level).flatMap(d => d.lines.filter(s => !used.has(s.hanzi) && hans(s.hanzi) >= 4 && hit(s)).map(s => ({ s, d })))
      .sort((a, b) => (b.d.level - a.d.level) || Math.abs(hans(a.s.hanzi) - 10) - Math.abs(hans(b.s.hanzi) - 10));
    g.more = (g.tok || []).map(t => found.find(f => f.s.words.includes(t))).filter((f, i, a) => f && a.findIndex(x => x?.s.hanzi === f.s.hanzi) === i);   // chaque mot-clé au moins une fois
    // puis des phrases de dialogues ou de textes différents, d'abord
    for (const pass of [0, 1]) for (const f of found) {
      if (g.more.length >= 6 || g.more.some(m => m.s.hanzi === f.s.hanzi)) continue;
      if (!pass && g.more.some(m => m.d === f.d)) continue;
      g.more.push(f);
    }
  }

  // ------------------------------------------------------------------ textes et dialogues
  const HOME = ['Accueil', '/', 'Home'];
  const questions = d => (!d.questions.length ? '' : `<section class="card read-questions"><h2${en('Did you understand?')}>Avez-vous compris ?</h2>
      <ol>${d.questions.map(({ q, a }) => `<li><p class="py">${esc(say(q))}</p><p class="hz" lang="zh-Hans">${esc(q.hanzi)}</p><p class="tr-fr">${zh(q.fr)}</p><p class="tr-en" lang="en">${zh(q.en)}</p>
        <details><summary${en('Show the answer')}>Voir la réponse</summary><p class="py">${esc(say(a))}</p><p class="hz" lang="zh-Hans">${esc(a.hanzi)}</p><p class="tr-fr">${zh(a.fr)}</p><p class="tr-en" lang="en">${zh(a.en)}</p></details></li>`).join('\n')}</ol>
    </section>`);
  const learn = (d, label, labelEn) => `<a class="btn primary" href="/quiz.html?text=${encodeURIComponent(d.id)}"${en(labelEn)}>${label}</a>`;
  const badges = d => `<p class="seo-badges"><span class="level-badge">HSK ${d.level}</span> <span class="pos-badge"${en(`${d.chars} characters`)}>${d.chars} caractères</span> <span class="pos-badge"${en(`${d.words.length} different words`)}>${d.words.length} mots différents</span></p>`;
  for (const [list, hub, label, labelEn] of [[texts, '/textes/', 'Textes', 'Texts'], [dialogues, '/dialogues/', 'Dialogues', 'Dialogues']]) {
    list.forEach((d, i) => {
      const isText = d.kind === 'texte', what = isText ? 'Texte' : 'Dialogue';
      const pts = isText ? [] : points.filter(p => p.lesson === d.id && p.page);
      const title = isText
        ? pickTitle(`Texte chinois HSK ${d.level} avec pinyin et traduction : ${d.name}`, `Texte chinois HSK ${d.level} avec pinyin : ${d.name}`, `Texte chinois HSK ${d.level} : ${d.name}`)
        : pickTitle(`Dialogue chinois HSK ${d.level} avec pinyin et traduction : ${d.name}`, `Dialogue chinois HSK ${d.level} avec pinyin : ${d.name}`, `Dialogue chinois HSK ${d.level} : ${d.name}`);
      const desc = isText
        ? pickDesc(`${d.summary.fr} Texte HSK ${d.level} de ${d.chars} caractères, avec pinyin, traduction${d.audio ? ', audio' : ''} et questions.`, `${d.summary.fr} Texte HSK ${d.level} avec pinyin et traduction.`, d.summary.fr)
        : pickDesc(`${d.scene.fr} Dialogue HSK ${d.level} avec pinyin, traduction, audio, vocabulaire et grammaire.`, `${d.name} : dialogue HSK ${d.level} en ${d.lines.length} répliques, avec pinyin, traduction française et anglaise, audio, vocabulaire et grammaire.`);
      page({
        url: d.url, title, desc, level: d.level, trail: [HOME, [label, hub, labelEn], [d.name, null, d.nameEn]],
        titleEn: isText
          ? [`HSK ${d.level} Chinese text with pinyin and translation: ${d.nameEn}`, `HSK ${d.level} Chinese text with pinyin: ${d.nameEn}`, `HSK ${d.level} Chinese text: ${d.nameEn}`]
          : [`HSK ${d.level} Chinese dialogue with pinyin and translation: ${d.nameEn}`, `HSK ${d.level} Chinese dialogue with pinyin: ${d.nameEn}`, `HSK ${d.level} Chinese dialogue: ${d.nameEn}`],
        descEn: isText
          ? pickDesc(`${d.summary.en} HSK ${d.level} text of ${d.chars} characters, with pinyin, translation${d.audio ? ', audio' : ''} and questions.`, `${d.summary.en} HSK ${d.level} text with pinyin and translation.`, d.summary.en)
          : pickDesc(`${d.scene.en} HSK ${d.level} dialogue with pinyin, translation, audio, vocabulary and grammar.`, `${d.nameEn}: an HSK ${d.level} dialogue in ${d.lines.length} lines, with pinyin, English translation, audio, vocabulary and grammar.`),
        ldEn: { learningResourceType: isText ? 'Reading text' : 'Dialogue', ...(isText ? { alternateName: d.title.hanzi } : {}) },
        ld: { learningResourceType: isText ? 'Texte de lecture' : 'Dialogue', ...(isText ? { alternateName: d.title.hanzi } : {}) },
        html: `    <article class="card read">
      <h1>${isText ? `<span class="read-zh" lang="zh-Hans">${esc(d.title.hanzi)}</span> <span class="read-py">${esc(say(d.title))}</span> ` : ''}<span${en(d.nameEn)}>${zh(d.name)}</span></h1>
      ${badges(d)}
      <p${en(isText ? d.summary.en : `${d.scene.en} ${d.lines.length} lines written with ${d.level === 1 ? 'HSK 1 words' : 'HSK 1 and HSK 2 words'}.`)}>${isText ? zh(d.summary.fr) : `${zh(d.scene.fr)} ${d.lines.length} répliques écrites avec les mots ${d.level === 1 ? 'du HSK 1' : 'du HSK 1 et du HSK 2'}.`}</p>
      ${tools}
      ${body(d)}${isText ? `\n      <p class="read-learn">${learn(d, 'Apprendre les mots de ce texte', 'Learn the words of this text')}</p>` : ''}
    </article>
    ${isText ? questions(d) : ''}${pts.length ? `<section class="card"><h2${en('The grammar of the dialogue')}>La grammaire du dialogue</h2>
      <ul class="gram-list">${pts.map(p => `<li><a href="${p.page.url}"${en(p.title.en)}>${zh(p.title.fr)}</a> <span${en(LessonsPinyin.patternEn(p.pattern))}>${zh(p.pattern)}</span></li>`).join('')}</ul>
    </section>` : ''}
    ${lexicon(d)}
    <section class="card read-next"><h2${en('Keep going')}>Pour continuer</h2>
      <p>${isText ? `${learn(d, 'Apprendre les mots de ce texte', 'Learn the words of this text')} <a class="btn" href="/dialogues/"${en('Read a dialogue')}>Lire un dialogue</a>`
        : `<a class="btn primary" href="/quiz.html?lesson=${encodeURIComponent(d.id)}"${en('Learn the words of this dialogue')}>Apprendre les mots de ce dialogue</a> <a class="btn" href="/lessons.html"${en('Do the exercises')}>Faire les exercices</a>`}</p>
    </section>
    ${pager(list, i, hub, isText ? 'Tous les textes' : 'Tous les dialogues', isText ? 'All the texts' : 'All the dialogues')}`,
      });
    });
  }

  // ------------------------------------------------------------------ films racontés
  const filmPicture = (d, link) => {
    const w = vocab.get(FILM_WORD[d.slug]), pic = w && d.words.includes(w.char) && pictures.get(`${w.level} ${w.char}`);
    if (!pic?.file) return '';
    const img = `<img src="/${pic.file}?v=${V}" width="512" height="512" alt=""${link ? '' : ' loading="lazy"'} decoding="async">`;
    return link ? `<figure class="film-word">${img}<figcaption><a href="${wordUrl(w)}"><span lang="zh-Hans">${esc(w.char)}</span> <span class="py">${esc(w.pinyin)}</span></a> <span${en(glossEn(w, 1))}>${zh(short(w.fr, 1))}</span></figcaption></figure>` : img;
  };
  films.forEach((d, i) => {
    const f = d.film, people = f.director.split(/,\s*/);
    page({
      url: d.url, level: d.level, trail: [HOME, ['Films', '/films/', 'Films'], [f.fr, null, f.en]], 
      titleEn: [`${f.en} retold in easy Chinese (HSK 2), with pinyin and translation`, `${f.en} in easy Chinese (HSK 2), pinyin and translation`, `${f.en} retold in easy Chinese (HSK 2)`, `${f.en} in easy Chinese (HSK 2)`, `${f.en} in easy Chinese`],
      descEn: pickDesc(`${f.en} (${f.year}) retold in Chinese with HSK 1 and 2 words only: ${d.chars} characters, pinyin, sentence-by-sentence translation${d.audio ? ', audio' : ''} and questions.`, `${f.en} (${f.year}) retold in Chinese with HSK 1 and 2 words only, with pinyin and translation.`),
      title: pickTitle(`${f.fr} raconté en chinois facile (HSK 2), avec pinyin et traduction`, `${f.fr} en chinois facile (HSK 2), pinyin et traduction`, `${f.fr} raconté en chinois facile (HSK 2)`, `${f.fr} en chinois facile (HSK 2)`, `${f.fr} en chinois facile`),
      desc: pickDesc(`${f.fr} (${f.year}) raconté en chinois avec les mots du HSK 1 et 2 : ${d.chars} caractères, pinyin, traduction phrase par phrase${d.audio ? ', audio' : ''} et questions.`, `${f.fr} (${f.year}) raconté en chinois avec les mots du HSK 1 et 2, pinyin et traduction.`),
      ld: { learningResourceType: 'Texte de lecture', alternateName: d.title.hanzi, about: { '@type': 'Movie', name: f.fr, ...(f.en !== f.fr ? { alternateName: f.en } : {}), director: people.map(name => ({ '@type': 'Person', name })), datePublished: String(f.year) } },
      ldEn: { learningResourceType: 'Reading text', alternateName: d.title.hanzi, about: { '@type': 'Movie', name: f.en, director: people.map(name => ({ '@type': 'Person', name })), datePublished: String(f.year) } },
      html: `    <article class="card read">
      <div class="film-head">${filmPicture(d, true)}<div>
        <h1${en(f.en)}>${zh(f.fr)}</h1>
        <dl class="film-facts">${f.en !== f.fr ? `<dt data-only="fr">Titre ${NOT_ENGLISH.includes(d.slug) ? 'anglais' : 'original'}</dt><dd data-only="fr" lang="en">${esc(f.en)}</dd>` : ''}<dt${en('Year')}>Année</dt><dd>${f.year}</dd><dt${en('Directed by')}>Réalisation</dt><dd${en(people.join(' and '))}>${esc(people.join(' et '))}</dd>
          <dt${en('Title in China')}>Titre en Chine</dt><dd><span lang="zh-Hans">${esc(f.zh)}</span> <span class="py">${esc(f.pinyin)}</span> <small${en('(words outside the HSK 1 and 2 lists)')}>(mots hors des listes HSK 1 et 2)</small></dd></dl>
        ${badges(d)}
        <p${en(d.summary.en)}>${zh(d.summary.fr)}</p>
      </div></div>
      <p class="film-note"${enHtml('<strong>Careful, the text also tells how the story ends.</strong> This summary was written by xuehanyu for people learning Chinese. It is not connected with the film or its rights holders.')}><strong>Attention, le texte raconte aussi la fin de l'histoire.</strong> Ce résumé est écrit par xuehanyu pour les personnes qui apprennent le chinois. Il n'est lié ni au film ni à ses ayants droit.</p>
      ${tools}
      <h2 class="film-title"><span class="read-zh" lang="zh-Hans">${esc(d.title.hanzi)}</span> <span class="read-py">${esc(say(d.title))}</span> <span class="tr-fr">${zh(d.title.fr)}</span><span class="tr-en" lang="en">${zh(d.title.en)}</span></h2>
      ${body(d)}
      <p class="read-learn">${learn(d, 'Apprendre les mots de ce film', 'Learn the words of this film')}</p>
    </article>
    ${questions(d)}
    ${lexicon(d)}
    <section class="card read-next"><h2${en('Keep going')}>Pour continuer</h2>
      <p>${learn(d, 'Apprendre les mots de ce film', 'Learn the words of this film')} <a class="btn" href="/textes/"${en('Read other texts')}>Lire d'autres textes</a></p>
    </section>
    ${pager(films, i, '/films/', 'Tous les films', 'All the films')}`,
    });
  });

  for (const [i, g] of grammar.entries()) {
    const title = pickTitle(`Grammaire chinoise HSK ${g.level} : ${g.name}`, `Grammaire HSK ${g.level} : ${g.name}`);
    const first = VOUS.reduce((s, [a, b]) => s.replace(a, b), g.points[0].text.fr);
    page({
      url: g.url, title, desc: pickDesc(`${g.name}. ${first} Avec exemples, pinyin et traduction.`, `${g.name}. ${first}`), level: g.level,
      titleEn: [`HSK ${g.level} Chinese grammar: ${g.nameEn}`, `HSK ${g.level} grammar: ${g.nameEn}`], descEn: pickDesc(`${g.nameEn}. ${g.points[0].text.en} With examples, pinyin and translation.`, `${g.nameEn}. ${g.points[0].text.en}`), ldEn: { learningResourceType: 'Grammar point' }, trail: [HOME, ['Grammaire', '/grammaire/', 'Grammar'], [g.name, null, g.nameEn]], ld: { learningResourceType: 'Point de grammaire' },
      html: `    <article class="card read">
      <h1${en(g.nameEn)}>${zh(g.name)}</h1>
      <p class="seo-badges"><span class="level-badge">HSK ${g.level}</span></p>
      ${tools}
      ${g.points.map(p => {
        const d = lessonOf.get(p.lesson), s = d.lines[p.line];
        return `<section class="gram-point"><h2${en(p.title.en)}>${zh(p.title.fr)}</h2>
        <p class="gram-pattern"${en(LessonsPinyin.patternEn(p.pattern))}>${zh(p.pattern)}</p>
        <p${en(p.text.en)}>${zh(VOUS.reduce((t, [a, b]) => t.replace(a, b), p.text.fr))}</p>
        <ol class="phrases">${line(s, null, p.mark)}</ol>
        <p class="from">Dialogue <a href="${d.url}"${en(d.nameEn)}>${zh(d.name)}</a></p></section>`;
      }).join('\n')}
    </article>
    ${g.more.length ? `<section class="card"><h2${en(`More sentences with ${g.keyEn}`)}>D'autres phrases avec ${zh(g.key)}</h2>
      <ol class="phrases">${g.more.map(({ s, d }) => line(s, null).replace('</div></li>', `<p class="from"><span${en(KIND_EN[d.kind])}>${KIND[d.kind]}</span> <a href="${d.url}"${en(d.nameEn)}>${zh(d.name)}</a></p></div></li>`)).join('\n')}</ol>
    </section>` : ''}
    ${pager(grammar, i, '/grammaire/', 'Toute la grammaire', 'All the grammar')}`,
    });
  }

  // ------------------------------------------------------------------ sommaires
  const levels = list => [1, 2].map(l => [l, list.filter(x => x.level === l)]).filter(([, x]) => x.length);
  const range = list => { const n = list.map(d => d.chars); return `de ${Math.min(...n)} à ${Math.max(...n)} caractères`; };
  const rangeEn = list => { const n = list.map(d => d.chars); return `from ${Math.min(...n)} to ${Math.max(...n)} characters`; };
  const cards = list => `<ul class="doc-list">${list.map(d => `<li><a href="${d.url}">${d.title.hanzi ? `<b lang="zh-Hans">${esc(d.title.hanzi)}</b> ` : ''}<strong${en(d.nameEn)}>${zh(d.name)}</strong></a><p${en((d.summary || d.scene).en)}>${zh((d.summary || d.scene).fr)}</p><p class="meta"${en(`${d.chars} characters · ${d.words.length} different words`)}>${d.chars} caractères · ${d.words.length} mots différents</p></li>`).join('')}</ul>`;
  if (texts.length) page({
    url: '/textes/', priority: '0.8', trail: [HOME, ['Textes', null, 'Texts']], titleEn: 'HSK 1 and HSK 2 Chinese texts with pinyin and translation',
    title: 'Textes chinois HSK 1 et HSK 2 avec pinyin et traduction',
    descEn: pickDesc(`${texts.length} easy Chinese texts written with HSK 1 and HSK 2 words only: pinyin, sentence-by-sentence translation${texts.every(d => d.audio) ? ', audio' : ''} and questions.`),
    desc: pickDesc(`${texts.length} textes chinois faciles, écrits avec les seuls mots du HSK 1 et du HSK 2 : pinyin, traduction phrase par phrase${texts.every(d => d.audio) ? ', audio' : ''} et questions.`),
    html: `    <article class="card"><h1${en('Chinese texts with pinyin and translation')}>Textes chinois avec pinyin et traduction</h1>
      <p${en(`${texts.length} short texts written only with words from the HSK 1 and HSK 2 lists. Each sentence has its pinyin${texts.every(d => d.audio) ? ', its translation and a button to listen to it' : ' and its translation'}. You can hide the pinyin or the translation, and print the page.`)}>${texts.length} textes courts écrits avec les seuls mots des listes HSK 1 et HSK 2. Chaque phrase a son pinyin${texts.every(d => d.audio) ? ", sa traduction et un bouton pour l'écouter" : ' et sa traduction'}. Vous pouvez masquer le pinyin ou la traduction, et imprimer la page.</p></article>
    ${levels(texts).map(([l, x]) => `<section class="card"><h2${en(`HSK ${l} texts`)}>Textes HSK ${l}</h2><p${en(`${x.length} texts, ${rangeEn(x)}.`)}>${x.length} textes, ${range(x)}.</p>${cards(x)}</section>`).join('\n')}${films.length ? `
    <section class="card"><h2${en('Films retold in easy Chinese')}>Des films racontés en chinois facile</h2><p${enHtml(`${films.length} famous films, summed up with HSK 1 and HSK 2 words only. <a href="/films/">See all the films</a>`)}>${films.length} films célèbres, résumés avec les seuls mots du HSK 1 et du HSK 2. <a href="/films/">Voir tous les films</a></p>
      <ul class="gram-list">${films.map(d => `<li><a href="${d.url}"${en(d.nameEn)}>${zh(d.name)}</a> <span>${d.film.year}</span></li>`).join('')}</ul></section>` : ''}`,
  });
  if (films.length) page({
    url: '/films/', priority: '0.8', level: 2, trail: [HOME, ['Films', null, 'Films']], titleEn: 'Films retold in easy Chinese (HSK 2), with pinyin',
    title: pickTitle('Films racontés en chinois facile (HSK 2), avec pinyin'),
    descEn: pickDesc(`${films.length} famous films retold in Chinese with HSK 1 and HSK 2 words only: pinyin, sentence-by-sentence translation${films.every(d => d.audio) ? ', audio' : ''} and questions.`),
    desc: pickDesc(`${films.length} films célèbres racontés en chinois avec les seuls mots du HSK 1 et du HSK 2 : pinyin, traduction phrase par phrase${films.every(d => d.audio) ? ', audio' : ''} et questions.`),
    html: `    <article class="card"><h1${en('Films you already know, in easy Chinese')}>Les films que vous connaissez, en chinois facile</h1>
      <p${en(`You already know the story, so the Chinese is easier to follow. Here are ${films.length} films retold only with words from the HSK 1 and HSK 2 lists, ${rangeEn(films)}, with pinyin and a translation of each sentence.`)}>Vous connaissez déjà l'histoire : vous comprendrez mieux le chinois. Voici ${films.length} films racontés avec les seuls mots des listes HSK 1 et HSK 2, ${range(films)}, avec le pinyin et la traduction de chaque phrase.</p>
      <p class="film-note"${enHtml('<strong>Careful, each text also tells how the film ends.</strong> These summaries were written by xuehanyu for people learning Chinese. They are not connected with the films or their rights holders.')}><strong>Attention, chaque texte raconte aussi la fin du film.</strong> Ces résumés sont écrits par xuehanyu pour les personnes qui apprennent le chinois. Ils ne sont liés ni aux films ni à leurs ayants droit.</p></article>
    <section class="card"><h2${en(`${films.length} films retold`)}>${films.length} films racontés</h2><ul class="doc-list film-list">${films.map(d => `<li>${filmPicture(d)}<div><a href="${d.url}"><strong${en(d.nameEn)}>${zh(d.name)}</strong> <span>${d.film.year}</span></a><p${en(d.summary.en)}>${zh(d.summary.fr)}</p></div></li>`).join('')}</ul></section>`,
  });
  page({
    url: '/dialogues/', priority: '0.8', trail: [HOME, ['Dialogues', null, 'Dialogues']], titleEn: 'HSK 1 and HSK 2 Chinese dialogues with pinyin and audio',
    title: 'Dialogues chinois HSK 1 et HSK 2 avec pinyin et audio',
    descEn: `${dialogues.length} Chinese dialogues written with HSK 1 and HSK 2 words only: pinyin, translation, audio and grammar points.`,
    desc: `${dialogues.length} dialogues chinois écrits avec les seuls mots du HSK 1 et du HSK 2 : pinyin, traduction, audio et points de grammaire.`,
    html: `    <article class="card"><h1${en('Chinese dialogues with pinyin and translation')}>Dialogues chinois avec pinyin et traduction</h1>
      <p${en(`${dialogues.length} everyday dialogues, written only with words from the HSK 1 and HSK 2 lists. Each line has its pinyin, its translation and its recording.`)}>${dialogues.length} dialogues de la vie courante, écrits avec les seuls mots des listes HSK 1 et HSK 2. Chaque réplique a son pinyin, sa traduction et son audio.</p></article>
    ${levels(dialogues).map(([l, x]) => `<section class="card"><h2${en(`HSK ${l} dialogues`)}>Dialogues HSK ${l}</h2><p${en(`${x.length} dialogues, ${rangeEn(x)}.`)}>${x.length} dialogues, ${range(x)}.</p>${cards(x)}</section>`).join('\n')}`,
  });
  page({
    url: '/grammaire/', priority: '0.8', trail: [HOME, ['Grammaire', null, 'Grammar']], titleEn: 'HSK 1 and HSK 2 Chinese grammar, with examples',
    title: 'Grammaire chinoise HSK 1 et HSK 2, avec exemples',
    descEn: `${points.length} HSK 1 and HSK 2 Chinese grammar points explained in plain English, each with sentences in context, pinyin and translation.`,
    desc: `${points.length} points de grammaire chinoise HSK 1 et HSK 2 expliqués en français, chacun avec des phrases en contexte, le pinyin et la traduction.`,
    html: `    <article class="card"><h1${en('HSK 1 and HSK 2 Chinese grammar')}>Grammaire chinoise HSK 1 et HSK 2</h1>
      <p${en(`${points.length} grammar points, grouped by keyword. Each page gives the rule, the pattern and sentences taken from the dialogues${texts.length ? ' and texts' : ''} of the site.`)}>${points.length} points de grammaire, réunis par mot-clé. Chaque page donne la règle, le modèle et des phrases tirées des dialogues${texts.length ? ' et des textes' : ''} du site.</p></article>
    ${levels(grammar).map(([l, x]) => `<section class="card"><h2${en(`HSK ${l} grammar`)}>Grammaire HSK ${l}</h2><ul class="gram-list">${x.map(g => `<li><a href="${g.url}"${en(g.nameEn)}>${zh(g.name)}</a></li>`).join('')}</ul></section>`).join('\n')}`,
  });

  // ------------------------------------------------------------------ liens depuis les fiches de mots et les listes
  const uses = new Map();
  for (const d of docs) for (const c of d.words) (uses.get(c) || uses.set(c, []).get(c)).push(d);
  const wordLinks = (w, lang) => {
    const list = w.level <= 2 && uses.get(w.char), eng = lang === 'en';
    if (!list) return '';
    const freq = d => d.lines.reduce((n, s) => n + s.words.filter(x => x === w.char).length, 0) / d.lines.length;
    const pick = kind => list.filter(d => d.kind === kind).sort((a, b) => freq(b) - freq(a));
    const t = pick('texte'), f = pick('film'), g = pick('dialogue'), s = n => (n > 1 ? 's' : '');
    const counts = (eng ? [t.length && `${t.length} text${s(t.length)}`, f.length && `${f.length} film summar${f.length > 1 ? 'ies' : 'y'}`, g.length && `${g.length} dialogue${s(g.length)}`]
      : [t.length && `${t.length} texte${s(t.length)}`, f.length && `${f.length} film${s(f.length)} raconté${s(f.length)}`, g.length && `${g.length} dialogue${s(g.length)}`])
      .filter(Boolean).join(', ').replace(/, ([^,]*)$/, eng ? ' and $1' : ' et $1');
    return `      <h2>${eng ? 'Read with this word' : 'À lire avec ce mot'}</h2>
      <p>${eng ? `This word appears in ${counts}` : `Ce mot figure dans ${counts}`}.</p>
      <ul class="gram-list">${[...t.slice(0, 4), ...f.slice(0, 3), ...g.slice(0, 4)].map(d => `<li><a href="${d.url}">${zh(eng ? d.nameEn : d.name)}</a> <span>${eng ? `HSK ${d.level} ${KIND_EN[d.kind].toLowerCase()}` : `${KIND[d.kind].toLowerCase()} HSK ${d.level}`}</span></li>`).join('')}</ul>
`;
  };
  const levelLinks = (level, lang) => {
    const t = texts.filter(d => d.level === level), g = dialogues.filter(d => d.level === level), eng = lang === 'en';
    if (!g.length) return '';
    const ul = (fr, name, x) => `<h2>${eng ? name : fr}</h2><ul class="gram-list">${x.map(d => `<li><a href="${d.url}">${zh(eng ? d.nameEn : d.name)}</a></li>`).join('')}</ul>`;
    return `\n    <section class="card">${t.length ? ul(`Textes HSK ${level}`, `HSK ${level} texts`, t) : ''}${level === 2 && films.length ? ul('Films racontés HSK 2', 'Films retold, HSK 2', films) : ''}${ul(`Dialogues HSK ${level}`, `HSK ${level} dialogues`, g)}${ul(`Grammaire HSK ${level}`, `HSK ${level} grammar`, grammar.filter(x => x.level === level))}</section>`;
  };
  return { pages, wordLinks, levelLinks, grammar, counts: { textes: texts.length, films: films.length, dialogues: dialogues.length, grammaire: grammar.length } };
}
