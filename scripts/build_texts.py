#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Textes gradués HSK 1 et HSK 2, films racontés en HSK 1-2 : contrôle du vocabulaire et pinyin.

Même contrainte que les leçons (build_lessons.py) : un texte HSK 1 ne s'écrit qu'avec les mots de la liste HSK 1,
un texte HSK 2 qu'avec ceux des listes HSK 1 et HSK 2. Une seule phrase hors liste, et rien n'est écrit.

    texts/source-hsk<n>.json   ce qu'on écrit à la main (voir texts/README.md)
    texts/hsk<n>.json          ce que lisent build-seo.mjs et build_audio.py : phrases découpées en mots, avec leur pinyin

    texts/source-films.json, films.json    la série « Les films que tu connais » : mêmes règles, niveau 2, plus un bloc « film »

    python scripts/build_texts.py            # contrôle et écrit tout
    python scripts/build_texts.py --check 1  # contrôle seulement le niveau 1
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_lessons import fr_spaces, load_vocab, reading, segment  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIR = os.path.join(ROOT, "texts")
LATIN = {"。": ".", "！": "!", "？": "?", "，": ",", "、": ",", "：": ":", "；": ";"}
LANGS = ("fr", "en")


def pinyin(tokens, words, vocab):
    out, at = "", 0
    for kind, tok in tokens:
        if kind == "w":
            out, at = out + " " + reading(words, at, vocab), at + 1
        else:
            out += LATIN.get(tok, tok)
    return out.strip()


def build(name, write=True):
    level = 2 if name == "films" else int(name)
    label, stem = ("Films", "films") if name == "films" else (f"HSK {level}", f"hsk{level}")
    vocab = {w: v for lv in range(1, level + 1) for w, v in load_vocab(lv).items()}
    own = set(load_vocab(level))
    path = os.path.join(DIR, f"source-{stem}.json")
    if not os.path.exists(path):
        print(f"{label} : pas de source")
        return 0
    source = json.load(open(path, encoding="utf-8"))["texts"]
    errors, used, texts = [], set(), []

    def sentence(s, where):
        for k in ("zh", *LANGS):
            if not str(s.get(k, "")).strip():
                errors.append(f"{where} : « {k} » manque")
                return None
        tokens, pos = segment(s["zh"], vocab)
        if tokens is None:
            errors.append(f"{where} : hors liste, « {s['zh'][pos]} » dans {s['zh']}")
            return None
        words = [t for k, t in tokens if k == "w"]
        used.update(words)
        return {"hanzi": s["zh"], "pinyin": pinyin(tokens, words, vocab), "fr": fr_spaces(s["fr"]), "en": s["en"], "words": words}

    seen = set()
    for n, t in enumerate(source, 1):
        tid = t.get("id", "")
        if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", tid) or tid in seen:
            errors.append(f"texte {n} : id absent, en double ou mal formé ({tid})")
        seen.add(tid)
        for k in LANGS:
            if not t.get("summary", {}).get(k):
                errors.append(f"{tid} : résumé « {k} » manque")
        title = sentence(t["title"], f"{tid} titre")
        paragraphs = [[sentence(s, f"{tid} §{i}.{j}") for j, s in enumerate(p, 1)] for i, p in enumerate(t["paragraphs"], 1)]
        questions = [{"q": sentence(q["q"], f"{tid} question {i}"), "a": sentence(q["a"], f"{tid} réponse {i}")} for i, q in enumerate(t["questions"], 1)]
        if any(s is None for p in paragraphs for s in p) or title is None:
            continue
        film = t.get("film")
        if name == "films" and not (film and all(film.get(k) for k in ("fr", "en", "year", "director", "zh", "pinyin"))):
            errors.append(f"{tid} : fiche du film incomplète")
            continue
        texts.append({"id": tid, "level": level, **({"film": film} if film else {}), "title": title, "summary": {**t["summary"], "fr": fr_spaces(t["summary"]["fr"])}, "paragraphs": paragraphs, "questions": questions,
                      "chars": sum(len(re.findall(r"[\u4e00-\u9fff]", s["hanzi"])) for p in paragraphs for s in p)})
    if errors:
        print(f"{label} : {len(errors)} problème(s), rien n'est écrit")
        for e in errors:
            print("  !", e)
        return 1
    if write:
        with open(os.path.join(DIR, f"{stem}.json"), "w", encoding="utf-8", newline="\n") as f:
            json.dump({"version": 1, "level": level, "texts": texts}, f, ensure_ascii=False, indent=1)
    unused = sorted(own - used)
    print(f"{label} : {len(texts)} textes, de {min((t['chars'] for t in texts), default=0)} à {max((t['chars'] for t in texts), default=0)} caractères,"
          f" {len(own) - len(unused)}/{len(own)} mots du niveau employés ; jamais : {' '.join(unused)}")
    return 0


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    args = sys.argv[1:]
    names = [a for a in args if a in ("1", "2", "films")] or ["1", "2", "films"]
    raise SystemExit(max([build(n, "--check" not in args) for n in names]))
