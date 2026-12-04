# Monetization policy — Морзе-тренер (Phase R1)

Learning remains fully free. No paywall. Rewarded disabled.

## Baseline metrics (owner-provided)

### РСЯ (05.11.2026–04.12.2026), cabinet 20020170

| Metric | Value |
|--------|-------|
| Reward | 17.32 ₽ |
| Requests | 1233 |
| Visible impressions | 232 |
| Fill rate | 97.57% |

Banner `R-M-20020170-1`: 844 req / 223 vis / 14.33 ₽ / fill 96.56% / vis÷req 26.42%  
Interstitial `R-M-20020170-4`: 389 req / 9 vis / 2.98 ₽ / fill 99.74% / vis÷req 2.31%

### AppMetrica (05.09.2026–04.12.2026)

Users 178; new 173; inactive 153 (7d); returned 21; WAU ~12–22.  
Lesson starts ≫ completes (separate R2 investigation).

## Banners

- Sticky bottom via `Screen` `footer` (outside ScrollView).
- Production unit: `R-M-20020170-1` only (reserves unused).
- Retry after failure: 30s / 60s / 120s (max 3), cancelled on blur/background/unmount.
- Impression analytics only from SDK `onAdImpression`.
- Keyboard open → hide banner on Translator and other keyed surfaces.

## Interstitial

| Param | Value |
|-------|-------|
| Unit | `R-M-20020170-4` |
| Cooldown | 90 seconds |
| Session cap | 3 impressions / JS process |
| Cold-launch threshold | random 6–10 meaningful cold starts |
| First completed training | protected (`meaningfulSessionCount < 2`) |
| Daily special exclude | **removed** |
| Rewarded | disabled (`R-M-20020170-5` unwired) |

### Triggers

- `result_home`
- `result_next_lesson`
- `result_retry`
- `result_mode_switch`
- `daily_result_continue`
- `launch_threshold` (pending opportunity only; calm Home exits)

Navigation always continues (exactly-once) regardless of ad outcome.

## Consent (RuStore foundation)

- No global ads kill switch.
- `adsAllowed` follows store channel.
- `yandexUserConsent` independent (Settings personalization toggle).
- `setUserConsent` + `setLocationConsent(false)` before every `MobileAds.initialize`.
- Analytics independent of personalization.

## QA

- Package: `com.calculatorplatform.morsecodetrainer.qa`
- Demo Yandex units; zero AppMetrica key.
- Script: `scripts/build-qa-apk.ps1`
