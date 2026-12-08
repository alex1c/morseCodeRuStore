# Monetization policy — Морзе-тренер (G4 Business First)

Learning remains fully free. No paywall. Rewarded disabled. No Billing / AdMob / UMP / CMP.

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
Lesson starts ≫ completes (separate product investigation).

## Banners

- Sticky bottom via `Screen` `footer` (outside ScrollView).
- Production unit: `R-M-20020170-1` only (reserves unused).
- Native BannerView owned only by the focused screen.
- Retry after failure: 30s / 60s / 120s (max 3) — **session lifetime budget** per slot instance; not reset on blur/focus.
- Background pauses retry; foreground resumes remaining delay.
- Impression analytics only from SDK `onAdImpression` with generation ownership.
- Keyboard open → hide banner.

## Interstitial (G4)

| Param | Value |
|-------|-------|
| Unit | `R-M-20020170-4` |
| Architecture | Preload-first ready store |
| Cooldown | **60 seconds** |
| Session cap | **3** fullscreen attempts / JS process |
| Cold-launch threshold | random **3–5** meaningful cold starts |
| First completed training | protected (`meaningfulSessionCount < 1`) |
| Active training / Morse output / torch | protected |
| User nav wait on network | **forbidden** |

Cold-launch pending opportunity: kept when the only failure is temporary ad / SDK unreadiness; consumed after a durable policy skip or a successful show. Never waits on network; never late-shows after the opportunity ends.

## Consent (G4 variant B on Play)

- Ads availability, personalization, and analytics stay independent.
- Declining personalization does **not** turn ads off.
- Google Play: first-run explicit personalization opt-in (false until grant); analytics false until decision; AppMetrica does not activate until analytics is allowed; decisions editable in Settings with timestamp + policy version.
- RuStore: store channel keeps ads available; personalization default is not forced off by a missing notice; user refusal in Settings is preserved.
- Location consent always false.

## Identity

- Production package `com.calculatorplatform.morsecodetrainer`
- versionName `1.1.0` / versionCode `2`
- Google Play final production gate stays closed until owner opens it.
- Strict production release validation: `node scripts/validate-release-config.cjs --strict-production`
