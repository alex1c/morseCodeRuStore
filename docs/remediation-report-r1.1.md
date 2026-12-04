# PHASE R1.1 — Remediation report

## Executive summary

Codex Phase R1 REJECT findings R1-01…R1-12 remediated on `release/rustore-1.1.0` with preload-first interstitial architecture, route-bound opportunities, token Morse playback protection, focus-owned banners, session retry budget, analyticsAllowed enforcement, fail-closed production validation, and PowerShell fail-fast QA scripting. Automated suite: **287** tests passing. Physical device QA remains required. Not release-ready; Phase R2 not started.

## SHAs / branch

| | |
|--|--|
| Start (audited) | `c9bc077244d1283af1dd1d4d2371d00b9c6ff468` |
| Branch | `release/rustore-1.1.0` |
| Final | `babfcce` (pre-push; confirm after origin update) |

## Remediation matrix

| ID | Verdict | Change | Regression |
|----|---------|--------|------------|
| R1-01 | **FIXED** | Preload-first ready store; show-only lock; unsafe on missing terminal; no nav under open ad | `tests/ads/interstitial-lifecycle-r11.test.ts` |
| R1-02 | **FIXED** | Route-bound `AdOpportunity`; token `playbackProtection` in output/playback/transmit | opportunity + lifecycle + coordinator tests |
| R1-03 | **FIXED** | `BannerAdSlot` mounts BannerView only while focused | architecture + focus unmount |
| R1-04 | **FIXED** | Session retry budget; pause/resume; no blur budget reset | `banner-retry.test.ts` |
| R1-05 | **FIXED** | Generation-owned impression gate (stale loaded/failed/impression rejected; same-key refresh OK) | `banner-impression-gate.test.ts` |
| R1-06 | **FIXED** | Settings + SymbolDetail normal-path footers | placement matrix |
| R1-07 | **FIXED** | `analyticsAllowed` gates AppMetrica activate/send/report | `analytics-permission.test.ts` |
| R1-08 | **FIXED** | Expanded lifecycle outcomes + nativeEvent error buckets | `error-buckets.test.ts` + analytics doc |
| R1-09 | **FIXED** | `--strict-production` fail-closed resolved identity | `validate-release-config.test.ts` |
| R1-10 | **FIXED** | PS 5.1 `$LASTEXITCODE` fail-fast + env restore | `qa-build-script.test.ts` |
| R1-11 | **FIXED** | Removed set-state-in-effect / refs-during-render in AdsProvider & BannerAdSlot | eslint clean on touched files |
| R1-12 | **FIXED** | Docs aligned to real architecture | this tree |

## New interstitial architecture

`preloadInterstitialAd` → ready store → `tryShowInterstitial` (eligibility only) → `presentReadyInterstitial` → lifecycle → reload.

## Remaining limitations

See `docs/known-limitations-r1.md`. Unsafe fullscreen cannot be cleared without confirmed native terminal event / process restart. Mock bridge ≠ device proof.

## Automated checks

- Jest 287 pass
- `tsc --noEmit` pass
- ESLint on R1.1 surfaces pass (`--max-warnings 0`)
- `validate-release-config` baseline + strict production + QA pass
- `npm ls --depth=0`: 2 extraneous baseline packages
- `expo install --check`: 11 packages behind — **not updated** (per brief)

## Verdict

**PHASE R1.1 — CODE COMPLETE, READY FOR INDEPENDENT RE-AUDIT.**
