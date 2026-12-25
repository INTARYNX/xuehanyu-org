# -*- coding: utf-8 -*-
"""Génère l'audio du site : une réplique par fichier pour les leçons HSK 1 et HSK 2, un fichier par mot HSK 1-2.

Pourquoi : la prononciation passait par la voix chinoise du système, absente de la plupart des
PC Windows et Linux. Ces fichiers sont lus en priorité ; la voix du système ne sert plus qu'en secours.

Modèle : Kokoro v1.1-zh (hexgrad), poids sous licence Apache 2.0 ; les données chinoises ont été
cédées librement par LongMaoData (voir la fiche du modèle). Voix : zf_003 (A) et zm_012 (B).
Tourne en local, sans compte ni clé, sur CPU.

    py -3.10 -m venv .venv-tts
    .venv-tts\\Scripts\\pip install "kokoro>=0.9.4" "misaki[zh]" soundfile
    .venv-tts\\Scripts\\python scripts\\build_audio.py            # répliques et textes : ce qui manque ou a changé
    .venv-tts\\Scripts\\python scripts\\build_audio.py --force    # tout refaire
    .venv-tts\\Scripts\\python scripts\\build_audio.py --only lessons|texts|words
    .venv-tts\\Scripts\\python scripts\\build_audio.py --check    # n'enregistre rien : liste les prononciations corrigées
    ... --only lessons --shard 1/2                                # moitié du travail (deux processus en parallèle)

Les mots ne sont faits que sur demande (--only words) : leurs fichiers viennent de build_audio_words.py, qu'un
simple --force écrasait par la voix de Kokoro.

Prononciation : c'est le champ « pinyin » de la phrase qui fait foi (voir follow_pinyin), pas le choix du moteur.
Chaque fichier porte l'empreinte de sa voix et de ses phonèmes (étiquette « comment » du MP3) : une phrase dont le
texte a changé est refaite. Un fichier sans empreinte date d'avant ces corrections : gardé si la phrase n'en demande pas.

Sorties (dans audio/) :
    l/<id de leçon>-<n>.mp3     une réplique (n = rang dans le dialogue)
    t/<id de texte>-<n>.mp3     une phrase d'un texte gradué (n = rang dans le texte)
    w/<codepoints>.mp3          un mot ; nom = codepoints hexadécimaux séparés par « - » (爱 -> 7231)
    index.json                  voix, modèle et liste des mots disponibles
"""
import argparse
import hashlib
import json
import os
import re
import sys
import time

import numpy as np
import soundfile as sf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "audio")
REPO = "hexgrad/Kokoro-82M-v1.1-zh"
VOICES = {"A": "zf_003", "B": "zm_012"}
SAMPLE_RATE = 24000
LEVELS = (1, 2)             # niveaux dont chaque mot a son fichier
# Mots que le moteur lit mal ISOLÉS : plusieurs lectures possibles et il prend la mauvaise pour le sens HSK
# (长 : cháng « long », pas zhǎng « grandir »). Pas de fichier : le site retombe sur la voix du système.
SKIP_WORDS = {"长"}
# Kokoro ne sait pas dire un caractère isolé (fin coupée, ou syllabe parasite devant : « do yu » pour yǔ ; essayé :
# variantes avec ponctuation, vitesse réduite, étirement après coup). Aucun fichier : voix du système.
SKIP_SINGLE_CHAR = True


def word_file(text):
    return "w/" + "-".join(f"{ord(c):x}" for c in text) + ".mp3"


def speed(len_ps):
    """Kokoro s'emballe sur les longues phrases : on ralentit un peu (fonction de la fiche du modèle)."""
    s = 0.8
    if len_ps <= 83:
        s = 1
    elif len_ps < 183:
        s = 1 - (len_ps - 83) / 500
    return s * 1.1


def load_words():
    seen, words = set(), []
    for level in LEVELS:
        with open(os.path.join(ROOT, "data", f"hsk{level}.json"), encoding="utf-8-sig") as f:
            for e in json.load(f):
                w = e["simplified"]
                if w not in seen and w not in SKIP_WORDS and not (SKIP_SINGLE_CHAR and len(w) == 1):
                    seen.add(w)
                    words.append(w)
    return words


def load_lines():
    lines = []
    for level in LEVELS:
        with open(os.path.join(ROOT, "lessons", f"hsk{level}.json"), encoding="utf-8-sig") as f:
            for l in json.load(f)["lessons"]:
                lines += [(f"l/{l['id']}-{i}.mp3", e["hanzi"], e["who"], e["pinyin"]) for i, e in enumerate(l["exchanges"])]
    return lines


def trim(wav, pad_ms=120, tail_ms=250, floor=0.003):
    """Retire le silence de tête et de queue. Seuil bas et marges larges : un mot d'un seul caractère
    s'éteint doucement (ton descendant) et le seuil précédent (0,01) en rognait la fin et l'attaque."""
    loud = np.flatnonzero(np.abs(wav) > floor)
    if not len(loud):
        return wav
    pad = int(SAMPLE_RATE * pad_ms / 1000)
    tail = int(SAMPLE_RATE * tail_ms / 1000)
    out = wav[max(0, loud[0] - pad): loud[-1] + tail]
    fade = min(len(out), int(SAMPLE_RATE * 0.06))     # fondu de sortie : jamais de coupure sèche
    out = out.copy()
    out[-fade:] *= np.linspace(1, 0, fade)
    return out


def synth(pipe, text, voice):
    chunks = [r.audio for r in pipe(text, voice=voice, speed=speed)]
    return np.concatenate([c.numpy() if hasattr(c, "numpy") else c for c in chunks])


def write_mp3(path, wav, mark=""):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    # réglages par défaut de libsndfile : ~ 16-24 kbit/s en mono à 24 kHz, la voix reste nette
    with sf.SoundFile(path, "w", SAMPLE_RATE, 1, format="MP3") as f:
        if mark:
            f.comment = mark
        f.write(wav.astype(np.float32))


def read_mark(path):
    with sf.SoundFile(path) as f:
        return f.comment


def mark_of(phonemes, voice):
    return hashlib.sha1(f"{voice}|{phonemes}".encode()).hexdigest()[:12]


# ---- la prononciation suit le pinyin de la phrase ------------------------------------------------------------------
# Le moteur choisit seul la lecture des caractères qui en ont plusieurs, et se trompe : 长 « zhǎng » dans 很长,
# 教 « jiào » dans 他教我们, 上去 « shǎng », 去过 « guò »… On compare ce qu'il va dire au pinyin affiché.
TONE_MARKS = {"\u0304": 1, "\u0301": 2, "\u030c": 3, "\u0300": 4}
PHONE = re.compile(r"([\u3105-\u312f\u4e00-\u9fff]+)(R?)([1-5])")      # une syllabe telle que l'écrit misaki : « ㄔㄤ2 »
# Syllabes que l'on dit légères même si le pinyin affiche leur ton plein (一个, 起来, 出去, 楼下, 多少, 小朋友) ; de même un caractère redoublé, et 别人
LIGHT_OK = set("个来去上下少一不友")
# 一 garde son premier ton quand il numérote : 九月一号, 第一, 星期一, 十一 (le moteur dit « yí hào »)
ORDINAL = re.compile("一(?=[号月])|(?<=[第十期周])一")


def pinyin_syllables(text):
    """« nǐ hǎo! » -> [("ㄋㄧ", 3, False), ("ㄏㄠ", 3, False)] : phonèmes du moteur, ton (5 = neutre), r final."""
    from misaki.zh_frontend import ZH_MAP
    from pypinyin.contrib.tone_convert import to_finals, to_initials
    import unicodedata
    out = []
    for syl in re.findall(r"[^\W\d_]+", unicodedata.normalize("NFC", text.lower())):
        split = unicodedata.normalize("NFD", syl)
        tone = next((TONE_MARKS[c] for c in split if c in TONE_MARKS), 5)
        plain = unicodedata.normalize("NFC", "".join(c for c in split if c not in TONE_MARKS))
        erhua = plain.endswith("r") and plain != "er"
        plain = plain[:-1] if erhua else plain
        ini, fin = to_initials(plain, strict=True), to_finals(plain, strict=True).replace("ü", "v")
        if fin == "i" and ini in ("z", "c", "s"):
            fin = "ii"
        elif fin == "i" and ini in ("zh", "ch", "sh", "r"):
            fin = "iii"
        elif fin == "e" and erhua:                # zhèr : le moteur note « er », sans r à part
            fin = "er"
        out.append((ZH_MAP.get(ini, "") + ZH_MAP.get(fin, "?"), tone, erhua))
    return out


def follow_pinyin(phonemes, text, pinyin):
    """Phonèmes du moteur, corrigés là où ils contredisent le pinyin. Rend (phonèmes, corrections lisibles).
    On garde ce que la parole change et que le pinyin n'écrit pas : 3e ton devant 3e ton, 一 et 不, syllabes légères."""
    got, want = list(PHONE.finditer(phonemes)), pinyin_syllables(pinyin)
    # un caractère par syllabe : le 儿 collé à la précédente (pinyin en « r ») n'en a pas
    chars = re.findall(r"[\u4e00-\u9fff]", text)
    for i, (_, _, erhua) in enumerate(want):
        if erhua and i + 1 < len(chars) and chars[i + 1] == "儿":
            del chars[i + 1]
    if not len(got) == len(want) == len(chars):
        return phonemes, [f"NON COMPARÉ ({len(got)} syllabes dites, {len(want)} en pinyin, {len(chars)} caractères)"]
    ordinals = {m.start() for m in ORDINAL.finditer("".join(chars))}
    out, fixes, tones = phonemes, [], [int(m[3]) for m in got]
    for i in range(len(got) - 1, -1, -1):
        base, tone = got[i][1], int(got[i][3])
        wbase, wtone, _ = want[i]
        after = tones[i + 1] if i + 1 < len(got) else 0
        ch = chars[i]
        if i in ordinals:
            new = 1
        elif ch in "一不":                      # le pinyin écrit yī et bù ; seul le ton du mot suivant compte
            new = tone
            if i + 1 < len(got) and after != int(got[i + 1][3]) and tone in (2, 4):      # le ton suivant vient d'être corrigé
                new = 2 if after == 4 else 4
        elif tone == wtone:
            new = tone
        elif wtone == 3 and tone == 2:          # 3e ton devant 3e ton : seulement si le suivant l'est resté
            new = 2 if i + 1 < len(got) and want[i + 1][1] in (3, 5) else 3
        elif tone == 5 and (ch in LIGHT_OK or (i and chars[i - 1] in (ch, "别"))):
            new = tone
        else:
            new = wtone
        tones[i] = new
        if (wbase, new) != (base, tone):
            fixes.append(f"{ch} {base}{tone} -> {wbase}{new}")
            out = out[:got[i].start()] + wbase + got[i][2] + str(new) + out[got[i].end():]
    return out, fixes[::-1]


# Textes dont le narrateur dit lui-même s'il est homme ou femme (我是妈妈, 我的丈夫…) : id -> "A" (femme) ou "B" (homme).
# Les autres alternent.
TEXT_VOICE = {
    "la-nouvelle-ecole": "A",               # 我叫小雪 (A est 小雪 dans les dialogues, B 小雨)
    "lettre-a-une-amie": "B",               # signée 小雨
    "au-restaurant": "B",                   # on l'appelle 先生
    "le-pantalon-rouge": "A",               # la cliente, qui partage ses vêtements avec sa sœur
    "l-oiseau-devant-la-porte": "A",        # sa fille l'appelle 妈妈
    "la-petite-voisine": "A",               # la petite l'appelle 姐姐
    "le-restaurant-le-plus-lent": "A",      # 我和丈夫
    "apprendre-a-nager": "B",               # sa fille l'appelle 爸爸
    "lettre-de-l-etranger": "A",            # signée 小雪
    "mon-mari-se-met-a-courir": "A",        # 我丈夫
}


def load_texts():
    """Phrases des textes gradués et des films racontés (texts/hsk<n>.json, texts/films.json) : une voix par texte, en alternance (sauf TEXT_VOICE)."""
    out = []
    for name in ("hsk1", "hsk2", "films"):
        path = os.path.join(ROOT, "texts", f"{name}.json")
        if not os.path.exists(path):
            continue
        with open(path, encoding="utf-8") as f:
            for k, t in enumerate(json.load(f)["texts"]):
                for n, s in enumerate(s for p in t["paragraphs"] for s in p):
                    out.append((f"t/{t['id']}-{n}.mp3", s["hanzi"], TEXT_VOICE.get(t["id"], "AB"[k % 2]), s["pinyin"]))
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--only", choices=("lessons", "words", "texts"))
    ap.add_argument("--check", action="store_true", help="n'enregistre rien : liste les prononciations corrigées")
    ap.add_argument("--limit", type=int, help="n'en faire que n (essai)")
    ap.add_argument("--shard", default="1/1", help="k/n : ne traiter que la k-ième part sur n")
    args = ap.parse_args()
    part, parts = map(int, args.shard.split("/"))

    import torch
    from kokoro import KModel, KPipeline

    en = KPipeline(lang_code="a", repo_id=REPO, model=False)
    model = False if args.check else KModel(repo_id=REPO).to("cuda" if torch.cuda.is_available() else "cpu").eval()
    pipe = KPipeline(lang_code="z", repo_id=REPO, model=model, en_callable=lambda t: next(en(t)).phonemes)

    jobs = []
    if args.only in (None, "lessons"):
        jobs += [(os.path.join(OUT, rel), text, VOICES[who], py) for rel, text, who, py in load_lines()]
    words = load_words()
    if args.only in (None, "texts"):
        jobs += [(os.path.join(OUT, rel), text, VOICES[who], py) for rel, text, who, py in load_texts()]
    if args.only == "words":
        jobs += [(os.path.join(OUT, word_file(w)), w, VOICES["A"], None) for w in words]
    jobs = jobs[part - 1::parts]
    if args.limit:
        jobs = jobs[:args.limit]

    g2p = pipe.g2p
    t0, done, skipped = time.time(), 0, 0
    for i, (path, text, voice, py) in enumerate(jobs, 1):
        phonemes, fixes = g2p(text)[0], []
        if py:
            phonemes, fixes = follow_pinyin(phonemes, text, py)
        if args.check:
            if fixes:
                print(f"{os.path.basename(path)}  {text}  {' ; '.join(fixes)}")
            continue
        mark = mark_of(phonemes, voice)
        if os.path.exists(path) and not args.force and (not py or read_mark(path) == mark or not (read_mark(path) or fixes)):
            skipped += 1
            continue
        pipe.g2p = lambda _: (phonemes, None)          # le moteur ne relit pas la phrase : il dit ces phonèmes
        write_mp3(path, trim(synth(pipe, text, voice)), mark)
        done += 1
        if done % 25 == 0:
            print(f"{i}/{len(jobs)}  {done} faits, {skipped} déjà là, {time.time() - t0:.0f}s", flush=True)

    if args.check:
        return
    if args.only != "words":
        # l'index ne décrit que les mots : il ne change pas (et il en liste que ce script ne sait pas refaire)
        print(f"terminé : {done} générés, {skipped} déjà présents")
        return

    # L'index liste TOUS les fichiers présents, y compris ceux de build_audio_words.py : n'écrire que les mots de ce
    # script-ci avait fait disparaître du site les 217 mots d'un seul caractère.
    index_path = os.path.join(OUT, "index.json")
    index = {}
    if os.path.exists(index_path):
        with open(index_path, encoding="utf-8") as f:
            index = json.load(f)
    index.update({"model": REPO, "license": "Apache-2.0", "voices": VOICES,
                  "words": sorted(f[:-4] for f in os.listdir(os.path.join(OUT, "w")) if f.endswith(".mp3"))})
    with open(index_path, "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, separators=(",", ":"))
    print(f"terminé : {done} générés, {skipped} déjà présents, {len(index['words'])} mots dans l'index")


if __name__ == "__main__":
    sys.exit(main())
