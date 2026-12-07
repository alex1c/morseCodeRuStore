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
| `prepare_play_icon.py` | 512×512 listing icon from `assets/icon_gpt.png` |
| `prepare_feature_graphic.py` | Language-independent 1024×500 navy graphic |
| `capture_play_en.py` | Pixel_10 EN raw capture from the QA package |
| `capture_play_locales.py` | Localized raw capture for all 10 Play locales |
| `build_play_screenshots.py` | Batch compose, contact sheets, and validation |
| `capture-raw-screenshot.ps1` | Binary-safe ADB screenshot helper |
| `compose_play_screenshots.py` | 1080×1920 navy/gold smartphone compositor |
| `validate_play_assets.py` | Dimensions, mode, size, and EN pilot completeness |
| `contact_sheets.py` | Locale contact sheets for owner review |

Paste files: `release-artifacts/google-play/listing/<locale>/`.

## Validate listing copy

```text
python scripts/google-play/validate_listing_metadata.py --write
```

Expected: `"overall_ok": true` in `release-artifacts/google-play/listing-validation.json`.

## G3.1.2 EN visual pilot

1. Build a Google Play QA APK with demo ads and isolated analytics.
   Keep TEMP on the same drive as the repo, outside the working tree:

```text
$env:TEMP='D:\qa-tmp-morse'; $env:TMP=$env:TEMP
powershell -File scripts/build-qa-apk.ps1 -Store googleplay
```

2. Capture EN raw screens on Pixel_10:

```text
python scripts/google-play/capture_play_en.py --serial emulator-5554
```

3. Compose, contact sheets, and validate the EN pilot only:

```text
python scripts/google-play/prepare_play_icon.py
python scripts/google-play/prepare_feature_graphic.py
python scripts/google-play/compose_play_screenshots.py --locale en
python scripts/google-play/contact_sheets.py --locale en
python scripts/google-play/validate_play_assets.py --pilot-en
```

Owner approval of the EN design is required before the other 9 locales.

## G3.1.4 full screenshot pack

Reuse the installed Play QA APK when localization is already on device.
Capture real localized screens, then compose the approved navy/gold template:

```text
python scripts/google-play/build_play_screenshots.py --capture --serial emulator-5554
```

Expected: 80 framed screenshots, 10 locale contact sheets, and
`validation-report.json` with `"overall_ok": true`.

Use QA package `com.calculatorplatform.morsecodetrainer.qa`. Never wipe
production. Crop demo ads in compose. Do not change production ads, consent,
or the Play production gate for marketing.

## AVD profile

```text
adb shell wm size 1080x1920
adb shell wm density 320
adb shell cmd uimode night no
```
