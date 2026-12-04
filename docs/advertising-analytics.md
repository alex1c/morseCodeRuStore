# Advertising analytics — Phase R1.1

ForestMusic naming preserved. Privacy-safe props only (`store`, `format`, `placement`, `trigger`, `outcome`, `reason`, `error_bucket`, `latency_bucket`, `retry_attempt`, ephemeral `result` correlation id).

## Event matrix

| Event | Meaning |
|-------|---------|
| `sdk_init` / `sdk_init_failed` | SDK initialize outcome |
| `ad_error` (`sdk_unavailable`) | Module missing / unavailable |
| `ad_opportunity` | Opportunity evaluated |
| `interstitial_requested` | Preload requested (background) |
| `interstitial_loaded` | Preload ready |
| `interstitial_failed` | Preload/show/missing_terminal failure |
| `interstitial_skipped` | Eligibility / not ready / stale |
| `interstitial_shown` | Show attempted / shown |
| `interstitial_impression` | SDK impression |
| `interstitial_dismissed` | SDK dismiss |
| `ad_request` / `ad_loaded` / `ad_impression` / `ad_no_fill` | Format-agnostic mirrors |
| `banner_requested` | **App-level** stickySize/remount (not every SDK refresh) |
| `banner_loaded` / `banner_load_failed` / `banner_impression` | Banner lifecycle |
| `banner_retry` / `banner_retry_exhausted` | Bounded retry |
| `banner_lifecycle` | focus / blur / retry_resumed |

## Correlation

`result` may carry ephemeral opportunity id (`ad-op-N`) — technical only, not a user id.

## Error normalization

`normalizeAdErrorBucket` reads `Error`, `{description}`, and Yandex `{nativeEvent:{error}}` shapes. Raw messages never sent.

## Diagnostics goals

From events, explain: SDK unavailable, not ready, eligibility reject, loaded-but-not-shown, native show attempt, real impression, placement/trigger, reload/retry/exhaustion.
