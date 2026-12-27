# Changelog

## Unreleased — complete HSK 1 and HSK 2

- Every HSK 1–2 word (491) can now be practised: the 353 words without an illustration have a small canvas animation in the same style (`scenes-kit.js`, `scenes.js`).
- *Learn*: a guided session that introduces 5 new words with picture, sound and example sentence, then asks them back three ways, mixed with due reviews. *I already know it* skips a word and brings in the next.
- New listening exercise, a slow playback everywhere, a map of the learner's words, example sentences taken from the lessons.
- 20 HSK 2 lessons that only use HSK 1–2 words, with 213 recorded lines and 60 grammar points.
- Lesson exercises (`practice.js`): understand by ear, fill the gap, put in order.
- Dictionary search covers the six levels, ranks exact matches first and accepts pinyin with, without or with partial tones; the interface language is remembered from page to page.
- Readings and first meanings corrected for 2,655 HSK 3–6 words (`word-readings.js`): surnames, variants, rare readings, and a misleading first meaning (早餐 was “déjeuner”). All four levels were reviewed in full.
- Pinyin of the lessons: 一 and 不 change tone by character, no longer by syllable (医院 was shown with the wrong tone).
- Audio: 32 words re-recorded with a mainland voice (星期, 儿 words, neutral tones, 长, 教, 着); `audio/index.json` lists all 491 words again (it had shrunk to 273, leaving single-character words to the system voice).
- Offline: lesson and quiz data are cached at install, recordings of the open lesson and session are fetched ahead.
- Illustrations reviewed one by one: grey residues and crop marks removed, four images rebuilt from their originals (ears, breath cloud cut off), unnatural skin tones corrected (`scripts/polish_images.py`); seven ambiguous ones (头, 眼睛, 笑, 丈夫, 妻子, 儿子, 女儿) replaced by an animation.
- Look: lighter paper, tabs in the top bar on desktop, a preview of the next new words, a picture for each lesson, faces for the two speakers, animated feedback and confetti at the end of a good session.
- Dictionary: 你好 or “nihao”, which are not entries, list the words they are made of. *Trace* now says what to do and how it went.
- Reviews fall due from 4 a.m. on their day, not at the exact time the word was learned.
- Lesson exercises: a time phrase is accepted before or after the subject, no gap question has two right answers, the summary lists the lines to review.
- First names in dialogues (小雪, 小雨) are one word, not “small” + “snow”; a note explains why nǐ hǎo is written ní hǎo.
- Two open tabs no longer overwrite each other's progress; a lesson counts once a day toward the goal; `?lang=en` in a link is honoured.
- Offline: the HSK 1 and 2 dictionary is available after the first visit; an update is always fetched past the HTTP cache.
- Reading: 40 graded texts (`/textes/`, 20 per level) and a series of 22 well-known films retold with HSK 1–2 words (`/films/`), each with pinyin, translation, recorded audio and questions; the dialogues and the grammar points also have their own pages (`/dialogues/`, `/grammaire/`). `scripts/build_texts.py` refuses any word outside the lists.
- No third party: Font Awesome, Hanzi Writer and the stroke data are served by the site (`vendor/`, `strokes/`), so the strokes also work offline. New name, “xuehanyu, apprendre le chinois librement”; every page says that it is free, without ads and without tracking.
- The HSK 1 dialogues are rewritten: each one is a small scene, introduced by one sentence, with lines that answer each other and an ending, strangers say 您 (and “vous” in French). Dialogues, grammar notes, texts and translations were reread by simulated critics (native teacher, learner, inspector, translator) and corrected.
- *Learn these words* on a lesson opens a session on its vocabulary.
- Meanings: slang and vulgar senses are filtered out of the dictionary data; 55 meanings corrected, and no quiz question offers two right answers.
- 19 recordings with a wrong tone or a cut-off syllable redone; recordings carry a version, so returning visitors get the new ones.
- Accessibility: names, headings, landmarks and contrast fixed until axe-core reports nothing on any screen; full English for labels, parts of speech and credits.
- Installed app: when the phone's network stalls without an error, pages and data come from the cache after 2 seconds instead of waiting forever; this also holds when a file stops arriving halfway. A quiz that failed to load is tried again by itself, on tap, when the network returns and when the learner comes back to the app. A lesson that failed to load is tried again by itself after a few seconds, and at once when the learner comes back to the app.
- Quiz hub: the next-words pictures are still and play when tapped, animations are capped at 30 frames per second and stop off screen (the hub kept the processor busy all the time).
- English pages: the whole site also exists under `/en/`, with English addresses, titles and descriptions in the HTML, so that search engines see it (before, English was only filled in by JavaScript at the French address). The switch changes language without losing the session on the app pages. Grammar patterns are translated too (“要 + noun / verb”).
- Texts, films, dialogues and grammar pages have the FR / EN switch of the other pages; one *Translation* button replaces *Français* and *English*.

## Unreleased — interface redesign

- New design system in `style.css`: solid surfaces on the paper backdrop, sans-serif UI, serif hanzi, tokens for colour, radius and spacing, visible keyboard focus, `prefers-reduced-motion`.
- Pinyin is no longer italic: italic Georgia drew the tone-3 mark (ǎ ǐ ǒ) detached from its letter.
- App shell: slim top bar with tabs on desktop, fixed bottom tab bar on phones.
- Practice (`quiz.html`) is now a hub plus focused 10-card sessions: streak, daily goal, words due, mastery bar; flashcards hide the answer until revealed; multiple-choice answers get immediate feedback with a continue bar; missed words come back once at the end; end-of-session summary. Keyboard: space to reveal, 1/2 to grade, 1–4 to choose.
- `progress.js` (new, with tests): words practised per day, goal (10 words) and streak, kept in `localStorage`. An answered card or question counts as 1 word, a reviewed lesson as all its distinct words; the hub says so.
- Lessons: a path with done / up-next states and overall progress, chat-style dialogue, switch-style Pinyin / Translation toggles, a sticky action bar, and a "next lesson" button. The page opens on the first lesson not reviewed yet.
- Dictionary: word hero (pinyin, meaning, badges) above a stroke grid, labelled actions, and only the facts that exist (no more rows of dashes).
- Illustrations: 140 images rebuilt from their originals by cropping only (the old pipeline erased pale parts such as grey hair and left stray dashes). Originals are kept in the git-ignored `assets/img-raw/`.
- Home: one primary call to action (practice) and two secondary ones.
- Installable app: richer manifest (id, shortcuts, maskable icon), install button on Android/desktop, step-by-step instructions on iPhone (where push only exists for apps added to the home screen).
- Daily reminder (Web Push): choose a time on the practice page; a notification is sent only if nothing was practised that day, and stops after 14 idle days. Small backend in `server/` (Python + SQLite, no account: the push subscription is the only identifier). See `server/push_server.py`; deployed with `scripts/deploy-push.ps1`.
- SEO: `scripts/build-seo.mjs` generates one static page per word (5,000+, content in the HTML, JSON-LD) and a list page per HSK level, plus `sitemap-mots.xml`; `deploy.ps1` runs it. Dictionary deep links (`app.html?w=学&l=1`). 301 (not 302) from the bare domain to `www`.
- Bottom tab bar: fixed height (no safe-area in the padding), the safe area is filled under it; the word sheet opens above it; tests check that nothing is hidden under the bar.
- Word card (`word-detail.js`): the dictionary's card (strokes, trace-it-yourself, listen, tone practice, facts) is now one shared module. Clicking a word of a lesson's vocabulary opens exactly that card; `app.js` and `lessons.js` no longer carry their own copy.
- Lessons: grammar points per lesson (`lessons/hsk1-grammar.json`, tags "New" / "New use" computed from the earlier lessons), recorded audio for every line (voice A female, B male, checked against the dialogue: titles of address, agreements), and speaker/voice consistency tests.
- Pronunciation plays recorded files first (`audio/`, Kokoro, Apache-2.0) and falls back to the system voice, with a message when the device has no Chinese voice. Anonymous visit counts with Umami.

## 1.0.0 — 2026-11-06

First tagged release.

- Dictionary for HSK 1–6 with stroke order, stroke quiz and tone practice.
- Image quiz: 145 illustrated HSK 1–2 words, with spaced-repetition scheduling and a *Due* deck.
- 25 HSK 1 conversation lessons restricted to HSK 1 vocabulary.
- Offline support (service worker) and a proper web manifest.
- HTML escaping of all data rendered through `innerHTML`; CDN assets pinned with SRI.
- CI running the syntax check and the test suite.
