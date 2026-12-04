# Monetization policy — Морзе-тренер (Phase R1.1)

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
Lesson starts ≫ completes (separate R2 investigation).

## Banners

- Sticky bottom via `Screen` `footer` (outside ScrollView).
- Production unit: `R-M-20020170-1` only (reserves unused).
- Native BannerView owned only by the focused screen.
- Retry after failure: 30s / 60s / 120s (max 3) — **session lifetime budget** per slot instance; not reset on blur/focus.
- Background pauses retry; foreground resumes remaining delay.
- Impression analytics only from SDK `onAdImpression` with generation ownership.
- Keyboard open → hide banner.

## Interstitial

| Param | Value |
|-------|-------|
| Unit | `R-M-20020170-4` |
| Architecture | Preload-first ready store |
| Cooldown | 90 seconds |
| Session cap | 3 fullscreen attempts / JS process (conservative; not analytics-only) |
| Cold-launch threshold | random 6–10 meaningful cold starts |
| First completed training | protected (`meaningfulSessionCount < 2`) |
| Active training | protected |
| Morse output | token `isPlaybackProtected()` |
| User nav wait on network | **forbidden** |

Cold-launch pending opportunity: consumed on evaluation (shown or skipped). Never waits on network; never late-shows after the opportunity ends.

## Consent

- RuStore: ads channel availability independent of personalization.
- `yandexUserConsent` → MobileAds.setUserConsent only.
- `analyticsAllowed` → AppMetrica only (independent purpose).
- Location consent always false.

## Identity

- Production package `com.calculatorplatform.morsecodetrainer`
- versionName `1.0.0` / versionCode `1`
- Strict production release validation: `node scripts/validate-release-config.cjs --strict-production`
