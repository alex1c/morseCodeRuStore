# Advertising analytics — Phase R1

ForestMusic-stable event **string values** (AppMetrica):

| Constant | Event name |
|----------|------------|
| SDK_INIT | `sdk_init` |
| SDK_INIT_FAILED | `sdk_init_failed` |
| AD_OPPORTUNITY | `ad_opportunity` |
| AD_REQUEST | `ad_request` |
| AD_LOADED | `ad_loaded` |
| AD_IMPRESSION | `ad_impression` |
| AD_NO_FILL | `ad_no_fill` |
| AD_ERROR | `ad_error` |
| INTERSTITIAL_* | `interstitial_*` |
| BANNER_* | `banner_*` |
| BANNER_RETRY_EXHAUSTED | `banner_retry_exhausted` |
| BANNER_LIFECYCLE | `banner_lifecycle` |

## Allowlisted props

`store`, `format`, `placement`, `trigger`, `outcome`, `result`, `reason`, `error_bucket`, `latency_bucket`, `retry_attempt` (+ existing product props).

## Impression rule

Emit `*_impression` / `ad_impression` **only** from SDK impression callbacks, gated per creative load (`createBannerImpressionGate`). SDK-managed banner refresh opens a new load window via `onAdLoaded`.

## Eligibility reasons

See `src/ads/eligibilityReasons.ts`. Reject events fire only for real opportunities (`ad_opportunity` → `interstitial_skipped`), not per React re-render.
