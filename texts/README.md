# Textes gradués

`source-hsk1.json` et `source-hsk2.json` sont écrits à la main ; `hsk1.json` et `hsk2.json` sont générés par `python scripts/build_texts.py`, qui refuse tout mot hors des listes HSK (niveau 1, ou 1 et 2). `source-films.json` → `films.json` est la série « Les films que tu connais » : mêmes règles, niveau 2, plus un bloc `film` (titre fr/en, année, réalisateur, titre chinois et son pinyin, seuls mots hors liste). Les résumés sont écrits pour le site, à partir de l'intrigue : rien n'est repris de Wikipédia, et on ne met ni affiche ni photo de film. Audio : `scripts/build_audio.py --only texts` (`audio/t/<id>-<n>.mp3`, n = rang de la phrase dans le texte, à partir de 0). Pages publiques : `scripts/build-seo.mjs`.

```json
{ "level": 1, "texts": [ {
  "id": "ma-journee",
  "title": { "zh": "我的一天", "fr": "Ma journée", "en": "My day" },
  "summary": { "fr": "Une phrase qui dit de quoi parle le texte.", "en": "One sentence saying what the text is about." },
  "paragraphs": [ [ { "zh": "我早上七点起床。", "fr": "Je me lève à sept heures.", "en": "I get up at seven." } ] ],
  "questions": [ { "q": { "zh": "他几点起床？", "fr": "…", "en": "…" }, "a": { "zh": "他七点起床。", "fr": "…", "en": "…" } } ]
} ] }
```
