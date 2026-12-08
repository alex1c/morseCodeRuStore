# Google Play privacy and consent — G4

This is an implementation checklist, not a legal opinion. Production Google Play gate stays closed until the owner opens it.

## Data Safety inventory (actual behavior)

Declare in Play Console according to live SDK behavior at submission time:

| Category | Collected? | Shared? | Notes |
|----------|------------|---------|-------|
| App activity / analytics events | Optional | Yes (Yandex analytics) | Coarse product/technical events only after analytics grant on Play |
| Device or other IDs (AAID) | Possible via ads SDK | Yes (Yandex ads) | Manifest includes `AD_ID`; do **not** claim “no advertising ID” |
| Crash logs | Possible via analytics SDK | Yes if analytics on | Not a first-party crash reporter |
| Location | No | No | No location permission; analytics location tracking off |
| Personal info / financial / messages | No | No | No accounts, no chat |
| Photos / files | No upload | No | User-initiated local backup only |
| On-device learning progress | Local only | No | May restore via Android Auto Backup |

- Translator text is memory-only.
- Analytics can be turned off independently of ads.
- Personalization refusal does not disable ads.

## AAID

- Manifest currently includes `com.google.android.gms.permission.AD_ID` from the ads stack.
- AppMetrica is activated with `advIdentifiersTracking: false` and only after analytics is allowed on Play.
- Play Data Safety must declare advertising ID use if the ads SDK can access AAID.

## Permissions

- No location permission is added.
- Camera/flashlight remains on-demand for Morse light output.
- Do not add Billing, AdMob, UMP, or a paid CMP in this phase.

## Consent

- RuStore stays STANDARD. Ads availability follows the store channel. Personalization and analytics stay independent. Missing notice no longer wrongly forces personalization off; explicit user denial is preserved.
- Google Play without Play Country is `UNKNOWN` / availability-first **variant B**: first-run shows personalization + analytics; personalization false until grant; analytics false until decision; ads may serve after a recorded decision.
- EEA/UK/CH (when explicitly configured) still requires an explicit personalization decision. Refusal keeps non-personalized ads available and does not add a global ads kill switch.
- Decisions store timestamp + policy version and remain editable in Settings.
- Saved consent is applied before SDK init on every cold start.

## Android Auto Backup

- `allowBackup=true` with standard `@xml/backup_rules` and `@xml/data_extraction_rules`.
- Includes: `sharedpref`, `database`, `file`. Cache and `getNoBackupFilesDir()` stay out by platform default.
- Learning progress and settings restore with the Google account.
- Consent flags (`@morse/ads-consent-v1`) use the same AsyncStorage backend, so they **are included** in Auto Backup today. No separate storage migration in this phase. After restore they remain editable in Settings.

## Target audience

- Current product is a Morse trainer, not a children’s app. Play Console target-audience answers must stay truthful.

## app-ads.txt

- ForestMusic must publish `app-ads.txt` for the developer website used in the Play listing before Play ads go live.

## Unresolved limits

- Play Country via Billing is not implemented. Without it, Play builds cannot distinguish EEA from other Play countries automatically.
- `UNKNOWN` is not treated as EEA and not treated as consent.
- Publishing RU/EN policy pages to `forest-music.ru` remains an owner action until the live URLs stop returning 404.
- Production Play monetization stays blocked until the owner opens the production gate and supplies/verifies live credentials.
