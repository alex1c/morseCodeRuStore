# Google Play release checklist — G3.2.1

This checklist records the current app state. It does not open the production gate and does not build a production AAB.

## Identity

| Item | Current value | Status |
|------|---------------|--------|
| Package | `com.calculatorplatform.morsecodetrainer` | configured |
| versionName | `1.1.0` | configured |
| versionCode | `2` | configured |
| minSdk | `24` | from QA APK badging |
| targetSdk | `36` | from QA APK badging |
| compileSdk | `36` | from QA APK badging |

## Data Safety

Declare only what the live app and SDKs actually do:

- On-device: progress, Koch progress, stats, settings, session history, daily streak, consent choices.
- Translator text is memory-only.
- Backup is created only when the user asks and is not uploaded by the app.
- Yandex Mobile Ads and AppMetrica may process technical/ad data under their own policies.
- App analytics events must stay coarse and must not include answers, translator text, or backup contents.
- Location is not requested.

Play Console answers must be filled by the owner from this inventory. This phase does not submit Data Safety.

## AD_ID

- QA APK manifest includes `com.google.android.gms.permission.AD_ID`.
- Data Safety must not claim “no advertising ID” while the ads SDK can access AAID.
- AppMetrica activation keeps advertising-identifier tracking disabled where the SDK allows it.

## Permissions

QA APK currently declares:

- `CAMERA` — flashlight only, requested on demand
- `VIBRATE`
- `INTERNET`
- `ACCESS_NETWORK_STATE`
- `WAKE_LOCK`
- `MODIFY_AUDIO_SETTINGS`
- `FOREGROUND_SERVICE`
- `FOREGROUND_SERVICE_MEDIA_PLAYBACK`
- `AD_ID`
- install-referrer bind permission from the ads/analytics stack

Blocked in app config: `SYSTEM_ALERT_WINDOW`, storage read/write, `RECORD_AUDIO`.

No location permission is declared.

## 16 KB page size

Not verified in this phase. Production AAB was not built. Owner must confirm 16 KB alignment on the later signed production artifact.

## Play App Signing and certificates

- Production signing properties live outside the repo: `D:\secure\android-signing\morseCodeRuStore\signing.properties`.
- Production AAB script refuses debug signing.
- Play App Signing enrollment and upload-key / app-signing certificate fingerprints are owner Console actions.
- This phase does not create, rotate, or upload certificates.

## Privacy URLs

- In-app URL remains `https://forest-music.ru/privacy/morse-trainer`.
- Prepared landing drafts: `docs/privacy/landing/morse-trainer-en.html` and `morse-trainer-ru.html`.
- Live URLs were previously 404. Publication to ForestMusicLanding is still an owner deploy step.
- Consent section in those drafts is preliminary.

## Remaining blockers

- Production Google Play AAB stays blocked until legal consent and signing are agreed.
- Feature graphic replacement PNG was not found in the workspace or Downloads.
- Affected store screenshots after course-title localization: `01-home` and `08-progress` in all 10 locales. They were not recaptured in this phase.
- 16 KB alignment and Play App Signing certificates are unverified until the later production artifact and Console setup.
