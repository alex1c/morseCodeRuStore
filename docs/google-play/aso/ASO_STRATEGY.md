# Google Play ASO strategy — Morse Trainer (G3.1.1)

**Status:** Listing copy ready for Console paste. Not published.  
**Baseline:** `18a5bd1a710d3cf99b07b12a17635a9e2af29271`  
**Limits verified:** 2026-12-06 against [Play Console Help — Create and set up your app](https://support.google.com/googleplay/android-developer/answer/9859152) (title 30 · short 80 · full 4000).

## Product positioning

Structured **CW / Morse code trainer** for people who want to learn the alphabet by ear, then copy and send. The launcher name remains `Морзе-тренер`. The Play default listing title is separate.

### Verified claims (implemented)

- Step-by-step lessons that gradually remove visual hints.
- Koch method: two starting symbols, then one new symbol after a 20-item session at ≥90%.
- Farnsworth spacing: character WPM stays selected; gaps between letters and words stretch.
- Copy by ear: letters, groups, words, phrases.
- Sending with the on-screen key and rhythm feedback.
- Morse translator: text ↔ Morse, playback as sound, vibration, or flashlight.
- Daily practice and streak.
- Progress statistics, weak symbols, and confused pairs.
- Russian Morse, international Morse, or both.
- Reference chart.
- Local progress; no account required.
- Yandex ads and optional analytics may appear.

### Forbidden / avoided claims

- Advertisement-free operation.
- Rankings, “#1”, awards, install counts, or unattributed reviews.
- USB key / paddle support, QSO generator, microphone decoder, or head-copy modes.
- Features that exist only in competitor listings.

## English title evaluation

Candidate: **`Morse Code Trainer: Learn CW`** (28 characters). Owner-approved.

| Factor | Assessment |
|--------|------------|
| Keyword relevance | Combines “Morse Code Trainer” and “Learn CW”, both observed on public Play titles such as N5SLN Morse Trainer — Learn CW, Cadenza: Morse Code Trainer, and Morse Code Complete: Learn CW. |
| Differentiation | Description and later screenshots carry lessons, Koch, Farnsworth, send, translator, and daily practice. |
| Brand | Listing title can differ from the launcher label `Морзе-тренер`. |
| Risk | Common category terms. Acceptable if copy stays truthful. |

**Decision:** Keep as the default English title.

## Default listing language

**English (United States) — `en-US`.**

Rationale: Play’s create-app default is en-US. International discovery indexes English first. RU remains a fully localized store listing and the historic RuStore brand.

## Category and tags

| Setting | Recommendation | Rationale |
|---------|----------------|-----------|
| Application type | App | Not a game |
| Category | **Education** | Structured lessons and progress; confirm chips in Console |
| Tags (≤5) | Education-related tags that clearly match the listing | Do not pick Families / designed for children |

## Target audience

- Adults and teens who want to learn Morse / CW.
- Content rating expected: **Everyone** (confirm questionnaire).
- Not Families / designed for children.

## Screenshot order (scenario only in G3.1.1)

1. Home · 2. Lesson · 3. Koch · 4. Receive + Farnsworth · 5. Transmit · 6. Translator · 7. Daily · 8. Progress

Lead with learning clarity, then the CW methods, then practice modes, then progress.

## Initial ASO tests (hypotheses only)

1. EN short description emphasizing **Koch + Farnsworth** vs **daily practice**.
2. RU title `Азбука Морзе: тренажёр CW` vs later brand-only `Морзе-тренер` after the first ranking snapshot.
3. DE title keeps `Morsecode-Trainer` and `CW lernen`.
4. FR uses native `Code Morse` and `apprendre le CW`.

No invented volumes or difficulty scores. Measure after release with Play Console acquisition reports.

## Out of scope for this phase

- App, consent, ads, and production-gate changes
- Emulator / AVD capture
- Full screenshot and feature-graphic generation
- Play Console publication
