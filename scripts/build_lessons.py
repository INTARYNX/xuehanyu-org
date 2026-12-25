#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Authoring + validation des leçons de conversation HSK 1 et HSK 2.

Contrainte : chaque phrase doit se découper **uniquement** en mots des niveaux
permis. HSK 1 : le vocabulaire HSK 1 (294 entrées). HSK 2 : HSK 1 + HSK 2 (491).
« 你好 » est valide : il se découpe en 你 + 好, tous deux dans la liste.

Pour chaque niveau, le script :
  1. charge le vocabulaire permis (pinyin et sens relus : word-fixes.js) ;
  2. segmente chaque réplique par appariement maximal ;
  3. refuse d'écrire si un mot est hors vocabulaire ;
  4. génère le pinyin de la réplique à partir des mots segmentés ;
  5. écrit lessons/hsk<n>-vocab.json (les mots de CE niveau) et lessons/hsk<n>.json.

    python scripts/build_images.py manifest   # d'abord, si la table des mots a changé
    python scripts/build_lessons.py
"""
import json
import os
import re
import sys
import unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data", "hsk{}.json")
FIXES = os.path.join(ROOT, "word-fixes.js")
OUT = os.path.join(ROOT, "lessons")
os.makedirs(OUT, exist_ok=True)

# --------------------------------------------------------------------------
# Les leçons : le contenu rédigé est dans lessons/source.json (HSK 1) et
# lessons/source-hsk2.json (HSK 2), les sources de vérité éditables.
# --------------------------------------------------------------------------
SOURCES = {1: os.path.join(OUT, "source.json"), 2: os.path.join(OUT, "source-hsk2.json")}


def load_source(level):
    return json.load(open(SOURCES[level], encoding="utf-8"))["lessons"]


def load_fixes():
    """{mot: [pinyin, fr, en]} — table relue, écrite par build_images.py (une entrée JSON par ligne)."""
    rows = re.findall(r'^  ("[^"]+": \[.*\]),$', open(FIXES, encoding="utf-8").read(), re.M)
    return json.loads("{" + ",".join(rows) + "}")


# Sens amont à ne pas montrer (noms de famille, variantes, abréviations, argot) : même règle que reviewedSenses (word-fixes.js).
JUNK = re.compile(r"^(surname |abbr\. for |erhua variant|used in |\(Tw\)|Taiwan \(abb)|variant of|nom de famille|\((argot|(Internet )?slang|vulgar|vulgaire|euphemism)\)|\d+e radical|屌|penis|nichon|doudounes|lolos|nénés|nénets|boobies|^breasts$|masturbation|illicit sexual|^sexuality$", re.I)


# Coquilles connues de CFDICT (corrigées aussi dans app.js).
FR_FIX = {"frêre aîné": "frère aîné"}


def fix_french(text):
    for bad, good in FR_FIX.items():
        text = text.replace(bad, good)
    return text


def senses(reviewed, upstream):
    """Le sens relu d'abord, puis les autres sens amont (CFDICT / CEDICT : une chaîne ou une liste)."""
    out = [g.strip() for g in reviewed.split(";")]
    seen = {g.lower() for g in out}
    for part in [upstream] if isinstance(upstream, str) else (upstream or []):
        for g in map(str.strip, (part or "").split(";")):
            if g and g.lower() not in seen and not JUNK.search(g):
                seen.add(g.lower())
                out.append(g)
    return "; ".join(out)


def load_vocab(level):
    """Mots du niveau : pinyin relu, sens FR/EN (pour les infobulles)."""
    fixes = load_fixes()
    vocab = {}
    for e in json.load(open(DATA.format(level), encoding="utf-8-sig")):
        w = e["simplified"]
        p, fr, en = fixes[w][:3]
        vocab[w] = {"p": p, "fr": fix_french(senses(fr, e.get("french"))), "en": senses(en, e.get("english"))}
    return vocab


PUNCT = "。！？，、…：；·\u3000"


def segment(hanzi, vocab):
    """Appariement maximal (longest match) sur le vocabulaire permis.

    La ponctuation n'est pas un mot : elle est isolée telle quelle.
    Retourne (tokens, position_du_premier_echec) ; tokens = liste de
    ("w", mot) ou ("p", ponctuation).
    """
    out, i = [], 0
    while i < len(hanzi):
        if hanzi[i] in PUNCT:
            out.append(("p", hanzi[i]))
            i += 1
            continue
        hit = None
        if hanzi.startswith("有时间", i):         # « avoir le temps », pas 有时 « parfois » + 间
            out.append(("w", "有"))
            i += 1
            continue
        for n in range(min(4, len(hanzi) - i), 0, -1):
            if hanzi[i:i + n] in vocab:
                hit = hanzi[i:i + n]
                break
        if hit is None:
            return None, i
        out.append(("w", hit))
        i += len(hit)
    return out, i


POTENTIAL = set("懂见完到开起过动进")        # 看不懂, 学不完, 买不到 : le 不 du complément potentiel est neutre


def fr_spaces(text):
    """Typographie française : espace insécable après « et devant » : ; ! ? — la ponctuation ne passe pas seule à la ligne."""
    return re.sub(r" ([»:;!?])", "\u00a0\\1", text.replace("« ", "«\u00a0"))


DOUBLED = set("看走听说试想问找等")     # verbes d'une syllabe qui se doublent : 看看 kàn kan (mais 慢慢, 常常 : adverbes)


def reading(words, i, vocab):
    """Pinyin d'un mot dans sa phrase : le vocabulaire n'en donne qu'un, le contexte peut en imposer un autre."""
    w, prev, nxt = words[i], words[i - 1] if i else "", words[i + 1] if i + 1 < len(words) else ""
    if w == "过" and (nxt in ("完", "生日") or prev == "不"):
        return "guò"                    # le verbe « passer (une fête) », « l'emporter » (打不过), pas la particule guo
    if w == "只" and prev in set("一两二三四五六七八九十几这那每"):
        return "zhī"                    # le classificateur (一只猫), pas l'adverbe zhǐ « seulement »
    if w == "啊" and not i:
        return "à" if nxt == "我" else "ā"      # l'exclamation (déclic, surprise), pas la particule finale
    if w == "个" and i:
        return "ge"                     # classificateur : 这个, 两个, 几个 — toujours léger dans la phrase
    if w == "边" and prev in set("上下里外前后"):
        return "bian"
    if w == "不" and prev in set("看听学买找吃做写打走想说") and nxt[:1] in POTENTIAL:
        return "bu"
    if w == "帮忙" and prev == "帮":
        return "bang máng"              # 帮帮忙 : le 帮 répété est neutre, 忙 garde son ton
    if w == prev and w in DOUBLED:
        return unicodedata.normalize("NFC", "".join(c for c in unicodedata.normalize("NFD", vocab[w]["p"]) if c not in "\u0300\u0301\u0304\u030c"))
    return vocab[w]["p"]


def build(level):
    own = load_vocab(level)
    vocab = {w: v for lv in range(1, level + 1) for w, v in load_vocab(lv).items()}
    print(f"HSK {level} : {len(vocab)} mots permis")

    errors = 0
    lessons = []
    for les in load_source(level):
        exchanges = []
        for who, ln in zip("AB" * 40, les["lines"]):
            hanzi, fr, en = ln["hanzi"], ln["fr"], ln["en"]
            tokens, pos = segment(hanzi, vocab)
            if tokens is None:
                print(f"  ! hors vocabulaire : {hanzi}  (caractère {pos} : {hanzi[pos]})")
                errors += 1
                tokens = []
            words = [t for k, t in tokens if k == "w"]
            parts, at = [], 0
            for kind, tok in tokens:
                if kind == "w":
                    parts.append(" " + reading(words, at, vocab))
                    at += 1
                else:
                    parts.append({"。": ".", "！": "!", "？": "?", "，": ",",
                                  "、": ",", "…": "…", "：": ":", "；": ";"}.get(tok, tok))
            pinyin = "".join(parts).strip()
            exchanges.append({
                "who": who,
                "hanzi": hanzi,
                "pinyin": pinyin,
                "fr": fr_spaces(fr),
                "en": en,
                "words": words,
            })
        lessons.append({
            "id": les["id"],
            "title": les["title"],
            "scene": {"fr": fr_spaces(les["scene"]["fr"]), "en": les["scene"]["en"]},      # qui parle, où, pourquoi
            "level": level,
            "focus": les["focus"],
            "exchanges": exchanges,
        })

    if errors:
        print(f"\n{errors} réplique(s) à corriger — fichier NON écrit")
        return 1

    with open(os.path.join(OUT, f"hsk{level}-vocab.json"), "w", encoding="utf-8") as f:
        json.dump({"level": level, "source": f"data/hsk{level}.json", "words": own},
                  f, ensure_ascii=False, indent=1)
    with open(os.path.join(OUT, f"hsk{level}.json"), "w", encoding="utf-8") as f:
        json.dump({"version": 1, "level": level, "lessons": lessons},
                  f, ensure_ascii=False, indent=1)

    n = sum(len(l["exchanges"]) for l in lessons)
    used = {w for l in lessons for e in l["exchanges"] for w in e["words"]}
    unused = [w for w in own if w not in used]
    print(f"  {len(lessons)} leçons, {n} répliques, {len(own) - len(unused)}/{len(own)} mots du niveau employés"
          + (f" ; jamais employés : {' '.join(unused)}" if unused else ""))
    return 0


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")       # console Windows (cp1252)
    raise SystemExit(max(build(level) for level in SOURCES))
