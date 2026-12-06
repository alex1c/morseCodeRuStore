# Google Play ASO and visual asset pipeline

Reusable ForestMusic pipeline adapted from Shift Calendar Phase 7.2 / 8
and DevTools playbooks `GOOGLE_PLAY_ASO.md` and `GOOGLE_PLAY_VISUAL_ASSETS.md`.

G3.1.1 prepares listing copy, captions, validators, and the feature-graphic
helper. It does **not** capture screenshots or generate the full image pack.

## Official requirements

Re-verify before each release:

- https://support.google.com/googleplay/android-developer/answer/9859152
- https://support.google.com/googleplay/android-developer/answer/9866151

Limits: title 30 · short 80 · full 4000.  
Canonical framed screenshot size: **1080×1920** RGB PNG.  
Listing icon **512×512**. Feature graphic **1024×500** RGB, no alpha.

## Scripts and artifacts

| Path | Purpose |
|------|---------|
| `listing_copy.py` | Canonical 10-locale Play listing copy |
| `validate_listing_metadata.py` | Limits, locale completeness, claim checks |
| `captions.json` | Marketing captions for 8 screenshot slots |
| `prepare_feature_graphic.py` | Crop a later source to 1024×500 RGB |

Paste files: `release-artifacts/google-play/listing/<locale>/`.

## Validate listing copy

```text
python scripts/google-play/validate_listing_metadata.py --write
```

Expected: `"overall_ok": true` in `release-artifacts/google-play/listing-validation.json`.

## Later visual batch (not this phase)

1. Owner approves icon, feature graphic, caption band, and AVD geometry.
2. Capture from the QA package only, after the privacy/consent design is frozen.
3. Compose, validate, contact sheets, then visual inspection of every frame.

Use QA package `com.calculatorplatform.morsecodetrainer.qa`. Never wipe
production. Crop demo ads in compose. Do not change production ads, consent,
or the Play production gate for marketing.

## AVD profile (later)

```text
adb shell wm size 1080x1920
adb shell wm density 320
adb shell cmd uimode night no
```
