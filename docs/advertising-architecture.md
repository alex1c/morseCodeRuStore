# Advertising architecture — Morse Trainer Phase R1.1

## Stack

- Yandex Mobile Ads RN **8.7.0** (manual init; auto ContentProvider init disabled).
- Central config: `src/config/ads.ts`, store: `src/config/store.ts` / `active-store.ts`.
- Runtime: `src/ads/*` (preload-first interstitial, route-bound opportunities).

## Init sequence

1. `bootstrapRustoreAdsConsent` → optional SDK permissions bus.
2. `setUserConsent(yandexUserConsent)` + `setLocationConsent(false)`.
3. `MobileAds.initialize()` once per allowed generation.
4. Background `preloadInterstitialAd()` after successful init.
5. Banner/interstitial requests only after `ready && sdkAvailable && adsAllowed`.

## Interstitial — preload-first state machine

Phases (`interstitialReadyStore`): `idle` → `loading` → `ready` → `showing` → `idle` / `retry_wait` / `unsafe` / `disposed`.

| Stage | Behavior |
|-------|----------|
| Background preload | Network load; never awaited on user navigation |
| Ready store | Holds one creative; single-flight load |
| Opportunity | Route-bound `AdOpportunity` with cancel on blur/unmount/back/background/teardown/consent |
| Eligibility | Policy + sync `isPlaybackProtected()` |
| Present | `presentReadyInterstitial` — show-only, no load |
| Continuation | Exactly-once via `runAfterInterstitial`; short navigation lock only during opportunity |

If ready ad is absent: register skip reason, continue user action immediately, kick/continue background preload. Never show that creative later for the completed opportunity.

### Missing terminal callback

If fullscreen show is accepted but no dismiss/failed-to-show arrives within the terminal budget:

- Mark store `unsafe` / `isInterstitialShowUnsafe()`.
- Do **not** continue into the next lesson (may still be under open ad).
- Block further shows until process recovery (no unsafe timeout that starts UX under an open ad).
- Session cap still increments conservatively for the accepted fullscreen attempt.

Physical device QA is required to confirm native lifecycle guarantees of Yandex 8.7.0.

## Banner path

`BannerAdSlot` mounts native `BannerView` **only while focused**.

- Blur/unmount → unmount native view + invalidate impression generation.
- Retry budget: lifetime of the slot instance within the ads runtime session (30/60/120, max 3).
- Budget resets on successful load or new ads runtime — **not** on blur/focus alone.
- Background pauses the timer; foreground resumes remaining delay.
- Impression gate rejects stale generations; same `requestKey` refresh re-opens an impression window.

App-level `BANNER_REQUESTED` counts stickySize/remount requests — not every SDK-managed refresh.

## Playback protection

Token-based `acquirePlaybackProtection()` (ref-counted) wired into:

- `MorseOutputController` (audio / vibration / flashlight)
- `createSymbolPlaybackController` (lesson / receive / symbol detail)
- Transmit key-hold path

Eligibility reads the sync counter; React `isAudioActive` is a mirror, not the source of truth.

## Analytics permission

`analyticsAllowed` independently gates AppMetrica activate / `setStatisticsSending` / reporter. Not equivalent to `yandexUserConsent`.

## Differences vs calendar

| Topic | Calendar | Morse |
|-------|----------|-------|
| Triggers | share_return, launch_threshold | training result transitions + launch |
| Session cap | 5 | **3** |
| Preload-first | partial / lock risks | **required** (R1.1) |
| Training/audio flags | N/A | token + training flags |
| UMP / Billing | present (Play) | **not** in R1 |
| Tab bar | yes | stack-only safe area |
