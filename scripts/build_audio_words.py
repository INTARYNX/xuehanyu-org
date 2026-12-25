# -*- coding: utf-8 -*-
"""Génère l'audio de TOUS les mots HSK 1-2 avec une voix neuronale Microsoft via edge-tts.

Pourquoi pas Kokoro (scripts/build_audio.py, resté pour les dialogues) : il ne sait pas dire un caractère isolé
(fin coupée ou syllabe parasite devant : « do yu » pour yǔ). Voix choisie à l'oreille : zh-TW-HsiaoYuNeural,
+10 % de vitesse. Volume ramené au niveau des dialogues.
Service en ligne non officiel (voir la licence d'edge-tts : LGPLv3 pour le code ; les droits sur l'audio
dépendent des conditions de Microsoft, site non commercial) : les MP3 sont générés ici, jamais appelés
depuis le navigateur du visiteur.

    .venv-tts\\Scripts\\pip install edge-tts soundfile
    .venv-tts\\Scripts\\python scripts\\build_audio_words.py

Sorties : audio/w/<codepoints>.mp3 (même nom que Kokoro : codepoints hexadécimaux séparés par « - ») + audio/index.json.
"""
import asyncio
import io
import json
import os
import sys

import edge_tts
import numpy as np
import soundfile as sf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "audio")
VOICE = "zh-TW-HsiaoYuNeural"
RATE = "+10%"
LEVELS = (1, 2)
TRIES = 4
PARALLEL = 4
TARGET_RMS_DB = -19.8     # niveau moyen des 363 répliques de dialogue (audio/l), mesuré sur les passages sonores
PEAK_MAX = 0.89           # crête maximale (-1 dBFS) : jamais d'écrêtage
TIMEOUT = 20              # s par essai : le service peut ne jamais répondre (cas de 问, bloqué sans fin)


# La voix par défaut est taïwanaise. Le HSK suit la norme continentale : pour les mots où les deux diffèrent, une
# voix continentale. Écarts mesurés sur la mélodie des fichiers (F0), pas supposés :
#   期 « qí » au lieu de « qī » ; 儿 détaché (« nǎ ér » au lieu de « nǎr ») ; seconde syllabe à ton plein au lieu du ton neutre.
#   不客气 dit « bù » au lieu de « bú » (mélodie identique à 布客气).
VOICE_CN, RATE_CN = "zh-CN-XiaoxiaoNeural", "-5%"
MAINLAND = set("""星期 星期日 星期天 哪儿 那儿 这儿 一点儿 有点儿 一会儿 好玩儿 面条儿 女孩儿 男孩儿 小孩儿
学生 喜欢 衣服 东西 认识 妈妈 便宜 休息 眼睛 先生 外边 右边 左边 丈夫 事情
朋友 男朋友 女朋友 告诉 没关系 不客气 爷爷 早上 晚上 时候""".split())
# Caractères à plusieurs lectures, que le moteur lit autrement que le sens HSK : on lui donne un homophone exact.
SAY = {"长": "常", "教": "交"}      # cháng « long » (pas zhǎng) ; jiāo « enseigner » (pas jiào)
# Particule qu'aucune voix ne dit seule au ton neutre : on garde la fin d'un mot où elle l'est (看著 kàn zhe).
TAIL_OF = {"着": "看著"}


def word_key(text):
    return "-".join(f"{ord(c):x}" for c in text)


def all_words():
    seen, chars = set(), []
    for level in LEVELS:
        with open(os.path.join(ROOT, "data", f"hsk{level}.json"), encoding="utf-8-sig") as f:
            for e in json.load(f):
                w = e["simplified"]
                if w not in seen :
                    seen.add(w)
                    chars.append(w)
    return chars


def trim(wav, sr, pad_ms=80, tail_ms=150, floor=0.01):
    """Le service rallonge chaque fichier de silence (~1,9 s au total) : on le retire, sinon le quiz attend."""
    loud = np.flatnonzero(np.abs(wav) > floor)
    if not len(loud):
        return None
    return wav[max(0, loud[0] - int(sr * pad_ms / 1000)): loud[-1] + int(sr * tail_ms / 1000)]


def normalize(wav):
    """Amène le niveau moyen au niveau des dialogues (les fichiers du service vont de -24 à -14 dBFS)."""
    voiced = np.abs(wav) > 0.02
    rms = float(np.sqrt(np.mean(wav[voiced] ** 2)))
    gain = min(10 ** (TARGET_RMS_DB / 20) / rms, PEAK_MAX / float(np.abs(wav).max()))
    return wav * gain


def keep_tail(wav, sr):
    """La seconde syllabe : coupe au creux d'énergie du milieu (l'occlusion de l'initiale)."""
    hop = int(sr * 0.01)
    env = np.array([np.sqrt(np.mean(wav[i:i + 2 * hop] ** 2)) for i in range(0, len(wav) - 2 * hop, hop)])
    a, b = int(len(env) * 0.3), int(len(env) * 0.7)
    return wav[(a + int(env[a:b].argmin())) * hop:]


async def fetch(text):
    """MP3 du service, ou une exception ; le service renvoie parfois « aucun son » (NoAudioReceived)."""
    buf = bytearray()
    voice, rate = (VOICE_CN, RATE_CN) if text in MAINLAND else (VOICE, RATE)
    async for chunk in edge_tts.Communicate(TAIL_OF.get(text) or SAY.get(text, text), voice, rate=rate).stream():
        if chunk["type"] == "audio":
            buf += chunk["data"]
    if not buf:
        raise RuntimeError("aucun son")
    return bytes(buf)


async def make(text, sem):
    path = os.path.join(OUT, "w", f"{word_key(text)}.mp3")
    if os.path.exists(path) and "--force" not in sys.argv:
        return text, True                                      # déjà fait (relancer ne refait que les manquants)
    async with sem:
        for _ in range(TRIES):
            try:
                wav, sr = sf.read(io.BytesIO(await asyncio.wait_for(fetch(text), TIMEOUT)))
                wav = trim(wav, sr)
                if wav is None or len(wav) / sr < 0.15:
                    continue                                   # silence ou presque : on réessaie
                if text in TAIL_OF:
                    wav = keep_tail(wav, sr)
                sf.write(path, normalize(wav).astype(np.float32), sr, format="MP3")
                return text, True
            except Exception:
                await asyncio.sleep(1)
        return text, False


async def main():
    os.makedirs(os.path.join(OUT, "w"), exist_ok=True)
    sem = asyncio.Semaphore(PARALLEL)
    results = await asyncio.gather(*(make(c, sem) for c in all_words()))
    failed = [c for c, ok in results if not ok]

    index_path = os.path.join(OUT, "index.json")
    with open(index_path, encoding="utf-8") as f:
        index = json.load(f)
    index["words"] = sorted(word_key(c) for c, ok in results if ok)
    index["voice_words"] = f"edge-tts {VOICE} {RATE} ; {VOICE_CN} {RATE_CN} ({len(MAINLAND)} mots)"
    with open(index_path, "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{len(results) - len(failed)}/{len(results)} mots générés ; échecs : {''.join(failed) or 'aucun'}")


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
