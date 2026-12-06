# Listing metadata matrix (G3.1.1)

Character counts are Unicode lengths from `scripts/google-play/listing_copy.py` after validation.  
Limits: title ≤ 30 · short ≤ 80 · full ≤ 4000 ([Play Console Help](https://support.google.com/googleplay/android-developer/answer/9859152), verified 2026-12-06).

Paste files: `release-artifacts/google-play/listing/<locale>/{title,short-description,full-description}.txt`

| Locale | Title | Ch | Short ch | Full ch | Primary keywords | Localization rationale |
|--------|-------|----|----------|---------|------------------|------------------------|
| en | Morse Code Trainer: Learn CW | 28 | 67 | 952 | morse code trainer; learn cw; morse code; cw trainer | Owner-approved English title after public Play title check |
| ru | Азбука Морзе: тренажёр CW | 25 | 69 | 907 | азбука морзе; тренажёр морзе; учить азбуку морзе; cw | Local search term over launcher-only brand |
| de | Morsecode-Trainer: CW lernen | 28 | 69 | 1090 | morsecode trainer; cw lernen; morsecode; morsealphabet | Morsecode + CW lernen |
| es | Código Morse: aprende CW | 24 | 73 | 982 | código morse; aprender cw; entrenador morse | Native código Morse |
| fr | Code Morse : apprendre le CW | 28 | 71 | 1061 | code morse; apprendre le cw; entraîneur morse | French spacing before colon |
| pt-BR | Código Morse: aprenda CW | 24 | 71 | 959 | código morse; aprender cw; treinador morse | Brazilian Portuguese verbs |
| it | Codice Morse: impara il CW | 26 | 77 | 995 | codice morse; imparare cw; trainer morse | Native codice Morse |
| pl | Kod Morse’a: nauka CW | 21 | 75 | 916 | alfabet morse’a; nauka cw; trenażer morse’a | Polish genitive form |
| tr | Mors Kodu: CW öğren | 19 | 73 | 915 | mors kodu; cw öğren; mors eğitmeni | Store-facing Mors Kodu |
| id | Kode Morse: Belajar CW | 22 | 79 | 961 | kode morse; belajar cw; pelatih morse | Native kode Morse + CW |

Exact short/full strings: `release-artifacts/google-play/listing/<locale>/`. Counts from `listing-validation.json` (`overall_ok: true`).

## Claim checklist (all locales)

| Claim | Present |
|-------|---------|
| Lessons | yes |
| Koch | yes |
| Farnsworth | yes |
| Copy / receive | yes |
| Send / transmit | yes |
| Translator | yes |
| Daily practice | yes |
| Progress / statistics | yes |
| Russian and/or international Morse | yes |
| Ads / optional Yandex analytics may appear | yes |
| Ad-free / #1 / reviews / installs / USB paddle / QSO generator | **no** |
