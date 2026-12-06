# Google Play privacy and consent — G2.4.1

This is an implementation checklist, not a legal opinion. Production Google Play ads and AppMetrica IDs remain unset.

## Data Safety

- Local-only: progress, stats, settings, session history, consent choices.
- Translator text is memory-only.
- Backup is user-initiated and not uploaded by the app.
- Third-party SDKs: Yandex Mobile Ads and AppMetrica. Disclose device/ad identifiers and technical analytics according to the live SDK behavior at submission time.
- App analytics events stay coarse and must not include answers, translator text, or backup contents.
- Analytics can be turned off independently of ads.

## AAID

- Manifest currently includes `com.google.android.gms.permission.AD_ID` from the ads stack.
- AppMetrica is activated with `advIdentifiersTracking: false`.
- Play Data Safety must still declare advertising ID use if the ads SDK can access AAID.
- Do not claim “no advertising ID” unless a later SDK audit proves it.

## Permissions

- No location permission is added.
- Camera/flashlight remains on-demand for Morse light output.
- Do not add Billing, AdMob, UMP, or a paid CMP in this phase.

## Consent

- RuStore stays STANDARD. Ads availability follows the store channel. Personalization and analytics stay independent.
- Google Play without Play Country is `UNKNOWN` / availability-first: first-run notice, personalization false until grant, ads may serve after a recorded decision.
- EEA/UK/CH requires an explicit personalization decision. Refusal keeps `setUserConsent(false)` and does not add a global ads kill switch.
- Saved consent is applied before SDK init on every cold start and reapplied after initialize.
- Yandex clarification (2026-12-04 / DevTools v1.6.0): `setUserConsent(false)` is allowed by default and limits ad-selection data use. Consent necessity is the developer's responsibility. This is not a legal-compliance guarantee and not permission to show ads without consent.

## Target audience

- Current product is a Morse trainer, not a children’s app. Play Console target-audience answers must stay truthful.
- Do not declare the app as designed for children unless the owner later changes the product and Families review.

## app-ads.txt

- ForestMusic must publish `app-ads.txt` for the developer website used in the Play listing before Play ads go live.
- This phase does not publish or verify that file.

## Unresolved legal / regional limits

- Play Country via Billing is not implemented. Without it, Play builds cannot distinguish EEA from other Play countries automatically.
- `UNKNOWN` is not treated as EEA and not treated as consent.
- BillingClient without IAP still has residual Play-review risk and needs a separate owner decision.
- Regional rules for US/BR and other Play countries are only partially encoded and need a later legal review.
- Publishing RU/EN policy pages to `forest-music.ru` is an owner action.
- `setUserConsent(false)` does not prove consent-free processing and does not authorize ads where consent is legally required.
- Production Play monetization stays blocked until real Play ad and AppMetrica IDs are supplied.
