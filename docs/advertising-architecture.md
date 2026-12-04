# Advertising architecture — Morse Trainer Phase R1

## Stack

- Yandex Mobile Ads RN **8.7.0** (manual init; auto ContentProvider init disabled).
- Central config: `src/config/ads.ts`, store: `src/config/store.ts` / `active-store.ts`.
- Runtime: `src/ads/*` adapted from `shiftCalendarRuStore@1163356`.

## Init sequence

1. `bootstrapRustoreAdsConsent` → optional SDK permissions bus.
2. `setUserConsent(yandexUserConsent)` + `setLocationConsent(false)`.
3. `MobileAds.initialize()` once per allowed generation.
4. Banner/interstitial requests only after `ready && sdkAvailable && adsAllowed`.

## Banner path

`BannerAdSlot` → focus session → stickySize → BannerView remount on requestKey → impression gate → bounded retry scheduler.

## Interstitial path

`useRunAfterInterstitial` → `AdsProvider.requestInterstitial` → `evaluateInterstitialEligibility` → load → re-check live state → `presentInterstitialWithLifecycle` → mark shown / reload opportunity.

## Differences vs calendar

| Topic | Calendar | Morse |
|-------|----------|-------|
| Triggers | share_return, launch_threshold | training result transitions + launch |
| Session cap | 5 | **3** |
| Training/audio flags | N/A | required |
| UMP / Billing country | present (Play) | **not** in R1 |
| Tab bar | yes | stack-only safe area |
