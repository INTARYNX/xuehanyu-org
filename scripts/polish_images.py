# -*- coding: utf-8 -*-
"""Dernière passe sur les illustrations : découpe propre, fond blanc pur, couleurs de peau.

    .venv-tts/Scripts/python scripts/polish_images.py

clean_images.py isole le sujet par la couleur : il entame ce qui est pâle (la tête du guépard de 快, le crâne
de 爷爷) et laisse des voiles gris dans les coins. Ici, le fond est ce qui touche le BORD : on le remplit
depuis les bords (scipy.ndimage), tout ce qui est entouré d'un trait reste intact.
  - REBUILD : repart de l'original 1024 px (assets/img-raw) ;
  - les autres : même nettoyage sur l'image de 512 px, réécrite seulement s'il y a quelque chose à enlever ;
  - SKIN : peau jaune vif ramenée à une teinte naturelle.
"""
import glob
import os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG = os.path.join(ROOT, "assets", "img")
RAW = os.path.join(ROOT, "assets", "img-raw")
REBUILD = {"kuai": (0,) * 4, "yeye": (0,) * 4, "leng": (0.06, 0.06, 0.18, 0.05), "meimei": (0,) * 4}      # slug -> marges gauche, haut, droite, bas (ce qui est pâle autour du sujet : la buée de 冷)
SKIN = {"dadianhua": (38, 58), "teng": (44, 62), "zoulu": (40, 62), "chi": (36, 50)}      # slug -> teintes de la peau (degrés)
SIZE, FILL = 512, 0.86


def outside(a, lo):
    """Pixels de fond : clairs, sans couleur, et reliés au bord de l'image."""
    mn, mx = a.min(2).astype(int), a.max(2).astype(int)
    pale = (mn >= lo) & (mx - mn <= 14)
    lab, _ = nd.label(pale)
    edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    return np.isin(lab, edge[edge > 0])


def whiten(a, lo=226):
    out = a.copy()
    out[outside(a, lo)] = 255
    return out


def rebuild(path, pad):
    a = np.asarray(Image.open(path).convert("RGB")).copy()
    mn, mx = a.min(2).astype(int), a.max(2).astype(int)
    strong = (mx - mn > 46) | (mx < 120)
    lab, n = nd.label(nd.binary_dilation(strong, iterations=6))
    boxes, sizes = nd.find_objects(lab), nd.sum(strong, lab, range(1, n + 1))
    H, W = strong.shape
    keep = []
    for k in np.argsort(sizes)[::-1]:              # le sujet et ses satellites ; ni cadre ni fond de carte
        y, x = boxes[k]
        frame = y.start <= 2 or x.start <= 2 or y.stop >= H - 2 or x.stop >= W - 2
        if not frame and sizes[k] > 60:
            keep.append(boxes[k])
    y0, y1 = min(b[0].start for b in keep), max(b[0].stop for b in keep)
    x0, x1 = min(b[1].start for b in keep), max(b[1].stop for b in keep)
    left, top, right, bottom = (round(k * max(y1 - y0, x1 - x0)) for k in pad)
    y0, y1, x0, x1 = max(0, y0 - top), min(H, y1 + bottom), max(0, x0 - left), min(W, x1 + right)
    crop = whiten(a[y0:y1, x0:x1], 200)
    im = Image.fromarray(crop)
    k = SIZE * FILL / max(im.size)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    out = Image.new("RGB", (SIZE, SIZE), (255, 255, 255))
    out.paste(im, ((SIZE - im.width) // 2, (SIZE - im.height) // 2))
    return np.asarray(out)


def skin(a, hues):
    """Ramène la peau jaune à une teinte chair ; l'ombre et la lumière de l'original sont gardées."""
    hsv = np.asarray(Image.fromarray(a).convert("HSV")).astype(float)
    h, s, v = hsv[..., 0] * 360 / 255, hsv[..., 1] / 255, hsv[..., 2] / 255
    m = nd.gaussian_filter(((h >= hues[0]) & (h <= hues[1]) & (s > 0.45) & (v > 0.6)).astype(float), 0.7)[..., None]
    flesh = np.stack([v * 255, v * 255 * 0.80, v * 255 * 0.64], -1)
    return np.clip(a * (1 - m) + flesh * m, 0, 255).astype(np.uint8)


def main():
    for f in sorted(glob.glob(os.path.join(IMG, "hsk*", "*.webp"))):
        slug, level = os.path.splitext(os.path.basename(f))[0], os.path.basename(os.path.dirname(f))
        before = np.asarray(Image.open(f).convert("RGB"))
        raw = [p for p in glob.glob(os.path.join(RAW, level, slug + ".*"))]
        after = rebuild(raw[0], REBUILD[slug]) if slug in REBUILD and raw else whiten(before)
        if slug in SKIN:
            after = skin(after, SKIN[slug])
        if (np.abs(after.astype(int) - before).max(2) > 5).sum() > 100:
            Image.fromarray(after).save(f, "WEBP", quality=90, method=6)
            print(level, slug)


if __name__ == "__main__":
    main()
