# 学汉语 · xuehanyu.org

xuehanyu, *apprendre le chinois librement*: a free web app to learn Mandarin (HSK 1–6). No ads, no tracking, no account, no build step for the app itself; the only server code is the optional daily-reminder service in `server/`.

- **Dictionary** — ~5,000 words with pinyin, French and English meanings, radical, classifiers and part of speech. Search all levels at once by character, pinyin (with or without tones) or meaning.
- **Stroke order** — animated, plus a mode where you trace the character yourself ([Hanzi Writer](https://hanziwriter.org)).
- **Tone practice** — record yourself and see the pitch contour of what you said next to the target tone. The analysis runs entirely in the browser.
- **Practice** — all 491 HSK 1–2 words, each with an illustration (138) or a small canvas animation in the same style (353). A guided *Learn* session introduces new words, then asks them back from the picture, by ear and in writing; flashcards, listening and two picture modes are there for free practice. Answers are scheduled with spaced repetition.
- **Lessons** — 25 HSK 1 dialogues that only use HSK 1 words and 20 HSK 2 dialogues that only use HSK 1–2 words, with pinyin as pronounced (tone sandhi applied), translations, recordings at normal and slow speed, grammar points and exercises built from the dialogue.
- **Reading** — 40 graded texts (20 per level) and 22 well-known films retold with HSK 1–2 words only, with pinyin, translation, recordings and questions.

The UI is in French (`/`) and English (`/en/`). Once a page has been visited it works offline; the recordings of the open lesson and of the current session are fetched ahead.

## Run it

The word data (`data/`) is not in the repo. Fetch it once:

```powershell
.\scripts\download_data.ps1      # builds data/hsk1.json … hsk6.json from upstream sources
```

or, without PowerShell, copy it from the live site:

```bash
mkdir -p data
for i in 1 2 3 4 5 6; do curl -sL -o "data/hsk$i.json" "https://www.xuehanyu.org/data/hsk$i.json"; done
```

Then serve the folder (`fetch()` does not work from `file://`):

```bash
python3 -m http.server 8080
```

## Static SEO pages

```bash
node scripts/build-seo.mjs     # word, level, text, film, dialogue and grammar pages + sitemap-mots.xml (git-ignored, rebuilt by deploy.ps1)
```

Every page exists in French at the root and in English under `/en/`, at an English address (`/films/roi-lion.html` ↔ `/en/films/the-lion-king.html`), linked by `hreflang`; `x-default` is English. The four app pages are hand-written in French with their English in `data-en…` attributes and in the scripts; their `/en/` versions are generated from them. The English address of a text or film comes from its English title: changing the title changes the address. The build fails when a link or an interface text has no English.

The texts and films are written by hand in `texts/source-*.json` and checked by `python3 scripts/build_texts.py`, which refuses any word outside the lists (see `texts/README.md`). The film summaries are our own: nothing is taken from Wikipedia, and no poster or still is used.

## Visit statistics

Anonymous page-view counts with a self-hosted [Umami](https://umami.is) (`analytics.mintaka.cc`): no cookies, Do Not Track respected, only on `www.xuehanyu.org` (`data-domains`). The tag is in the `<head>` of every page and in `scripts/build-seo.mjs`.

## Audio

Pronunciation plays pre-recorded files first (`audio/l/` lesson lines, `audio/w/` HSK 1–2 words, `audio/t/` texts and films) and falls back to the system's Chinese voice, which many Windows and Linux PCs lack. The files are generated locally, without any account or key, by `scripts/build_audio.py` with [Kokoro v1.1-zh](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh) (Apache-2.0 weights, Chinese data granted permissively by LongMaoData). See `audio/NOTICE.txt`.

## Reminders backend

`server/push_server.py` (Python 3.12, `pywebpush`, SQLite) serves `/api/push/*` behind nginx and sends the daily reminder. `scripts/deploy-push.ps1` installs it on the server. Tests: `cd server && python -m unittest test_push_server`.

## Tests

```bash
node --test tests/*.test.mjs        # needs Node 20+
node tests/tone-dsp.bench.mjs       # tone detection benchmark (generated audio)
```

`tests/ui.test.mjs` opens the pages in a real browser (Playwright, skipped when it is not installed) to check the layout at phone and desktop width.

CI runs the same on every push. The suites cover the tone classifier (including a corpus of realistic tone-3 contours), the lessons (every line must segment into words of its level only) and their exercises, the dictionary search, the canvas scenes, the reviewed readings, the image quiz (manifest integrity, distractor selection), the spaced-repetition scheduler, the daily progress and streak, and the HTML escaping helper.

## How it works

**Tone detection** (`tone-dsp.js`, no dependencies). Pitch is tracked with YIN, octave errors are repaired, voiced segments are found with an adaptive gate, and the contour is turned into features in semitones relative to the speaker's own median pitch, so the thresholds do not depend on register. The classifier tries tone 3, 4, 2, 5, 1 in that order and returns *ambiguous* rather than forcing a label. Tone 3 is judged on its shape (an early, dominant valley of the right depth), not on slope, so a flat contour that sags in the middle is not a tone 3. Thresholds live in `DEFAULTS.tone`; the `strict`, `default` and `tolerant` presets trade missed tone 3s against false ones. Capture is 16 kHz with a 1024-sample window, which the benchmark found to be accurate and about 4.5× cheaper than 48 kHz / 2048.

**Image quiz** (`quiz.js`, data in `assets/img/`). The deck is the current level; distractors come from the current and earlier levels, preferably from the same category. Words that cannot be told apart from a picture (e.g. a university building and a primary school) are declared in `CONFUSABLE` in `scripts/image_words.py` and are never offered together. Illustrations are generated, normalised to a white background and committed (`assets/img/hsk<n>/*.webp`). To add a word, add a line to `scripts/image_words.py`, then:

```bash
python3 scripts/generate_images.py        # needs the mcode-tools CLI; skips images that exist
python3 scripts/build_images.py manifest  # rebuilds manifests and index.json
python3 scripts/build_images.py check
python3 scripts/polish_images.py          # once, on freshly built images: pure white background, stray residues, unnatural skin tones
```

**Canvas scenes** (`scenes-kit.js`, `scenes.js`). Words that no single picture can show (grammar words, verbs of thought, time words) are drawn by a short looping animation: `scenes.js` holds one drawing function per word, built from the characters, props and arrows of `scenes-kit.js`. `scripts/scene_words.tsv` lists them with their reviewed pinyin and meanings. With `prefers-reduced-motion` a scene is a still picture. `tests/scenes.test.mjs` checks that every word has a scene and that it moves.

**Reviewed readings and meanings.** The upstream data sometimes gives a surname's reading or a variant (查 “Zhā, surname Zha”). `word-fixes.js` (HSK 1–2, generated by `scripts/build_images.py`) and `word-readings.js` (HSK 3–6, hand-written) correct the pinyin and put the useful meaning first (all six levels reviewed in full; a word missing from both files keeps the first meaning of the data), for the app and for the static pages alike.

**Learn sessions** (`learnPlan`, `learnSteps` in `quiz.js`). Up to 5 new words, in the order the lessons use them, mixed with up to 6 due reviews. Each new word is introduced, recognised right away, then asked twice more at growing distance. *I already know it* takes a word out, schedules a check in a week and brings in the next one.

**Practice sessions and streak** (`quiz.js`, `progress.js`). A session is 10 cards, due words first, then new ones; a missed word comes back once before the summary. `progress.js` counts words practised per local day (daily goal 10: 1 per answered card or question, all the distinct words of a lesson when it is marked reviewed) and derives the streak; it is pure logic with `localStorage` as a thin wrapper.

**Originals** (`assets/img-raw/`, git-ignored and never deployed). The 1024 px originals of the illustrations live on the `raw-images` and `originaux` branches; copy them into `assets/img-raw/{hsk1,hsk2}/`. `scripts/reprocess_raw.py` rebuilds a published image from its original by **cropping only** (to the dark strokes of the drawing, onto white, 512 px) — `normalize_images.py` and `clean_images.py` detected the subject by saturation and erased anything pale (grey hair, white cups, highlights), so they are no longer used on originals. Words generated several times have one file per version (`cha.png`, `cha__v2.jpg`, …; the later ones are the corrections that removed an ambiguity). `python3 scripts/reprocess_raw.py --all` crops every version and keeps the one closest to the published image; it skips the few words with no matching original (`OTHER_DRAWING` in the script).

**Spaced repetition** (`srs.js`). A simplified SM-2 with right/wrong grades: a correct answer is due again in 1 day, then 3, then the interval grows by the ease factor; a miss brings the word back in 10 minutes. A correct answer on a word that is not yet due changes nothing. The *Due* button builds a deck from every word that is due. State is kept in `localStorage`.

**Lessons** (`lessons/`). `lessons/source.json` (HSK 1) and `lessons/source-hsk2.json` are the hand-edited sources; `python3 scripts/build_lessons.py` validates them (each line is segmented by longest match against the words of its level and the levels below, and the build fails on any out-of-scope word) and writes `lessons/hsk1.json` and `lessons/hsk2.json`. Every word of both levels is used at least once. Each lesson has a `scene` (who, where, why, shown above the dialogue); A is always a woman's voice and B a man's; strangers say 您 and “vous”. Exercises (`practice.js`) are computed from the dialogue: understand a line by ear, fill a gap, put words in order; 75 % right marks the lesson as reviewed.

**Strokes** (`strokes/<hex code point>.json`). One file per character of the six lists, from hanzi-writer-data, read by the `charDataLoader` in `word-detail.js`. `vendor/fontawesome/all.min.css` only keeps the icons in use: add the rule when you use a new one.

**Offline.** `sw.js` caches pages, scripts, data and images. Bump `VERSION` in it to flush the cache after a breaking change.

## Credits and licenses

Source code: MIT.

Illustrations (`assets/img/`): generated with an AI image model by the author and released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

Data and assets keep their own licenses:

- [complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary) — word lists (MIT)
- [CC-CEDICT](https://www.mdbg.net/chinese/dictionary?page=cc-cedict) — English meanings (CC BY-SA 4.0)
- [CFDICT](https://chine.in/mandarin/open/CFDICT/) — French meanings (CC BY-SA 3.0)
- [Make Me a Hanzi](https://github.com/skishore/makemeahanzi) — origin of the stroke data
- [Hanzi Writer](https://hanziwriter.org) (MIT) and [Font Awesome Free](https://fontawesome.com) (icons CC BY 4.0, font OFL, code MIT; reduced to the icons in use) are served from `vendor/`, stroke data (hanzi-writer-data, Arphic Public License, see `strokes/ARPHICPL.TXT`) from `strokes/`: the pages call no third-party server.
