# PHASE R1.2 — Remediation report

## Executive summary

Targeted regression-first fix of Codex R1.1 REJECT findings R11-01…R11-12 on `release/rustore-1.1.0`. Confirmed code defects closed with RED→GREEN evidence. Physical device QA still required for native fullscreen lifecycle. Phase R2 not started. Not release-ready.

## SHAs

| | |
|--|--|
| Start (rejected) | `fa1b986fa1e176531c6cf2d709137a5dca6d518d` |
| Branch | `release/rustore-1.1.0` |
| Final | _(branch HEAD after push)_ |

## Acceptance matrix

| Finding | RED evidence | Fix | GREEN evidence | Status |
|---------|--------------|-----|----------------|--------|
| R11-01 | UNSAFE_SECOND_ACTION navigations=1; LATE_DISMISS stuck; REMOUNT cleared unsafe | Discriminated `PresentReadyResult`; process-level unsafe; late terminal recovery; remount preserves unsafe | `r11-01-unsafe-fullscreen.red.test.ts` | **FIXED** (+ physical QA for real open ad) |
| R11-02 | hanging create() stayed loading | 30s preload watchdog; invalidate gen; retry_wait | `r11-02-hanging-preload.red.test.ts` | **FIXED** |
| R11-03 | cancelled continuation navigated | Live check before continue; finalEligibility before show; lock before opportunity | `r11-03-stale-continuation.test.ts` | **FIXED** |
| R11-04 | reopen reset gen→0 | Monotonic loadGeneration across reopen | `r11-04-generation-collision.test.ts` | **FIXED** |
| R11-05 | success→blur→focus no BannerView | `markNativeReleased` → needsLoad on refocus | `r11-05-banner-refocus.test.ts` | **FIXED** (helper+slot; full RTL component render not in stack — note) |
| R11-06 | focus free-retries after failure | Failed state blocks focus load; budgeted timer only; pause on blur | banner-retry + focus session | **FIXED** |
| R11-07 | stale callback after reset | Owner tokens + epoch bump on reset/invalidate | `banner-impression-gate.test.ts` | **FIXED** |
| R11-08 | shared release fn / hanging vib wait | Per-op tokens; settle waiters on stop; transmit BG release | `r11-08-playback-tokens.test.ts` | **FIXED** |
| R11-09 | setStatisticsSending nonexistent | `setDataSendingEnabled`; APP_OPEN once after bootstrap | `r11-09-appmetrica.test.ts` | **FIXED** |
| R11-10 | validator trusted duplicates | Parse ads.ts + runtime helper; soft prod fails closed | validate-release tests | **FIXED** |
| R11-11 | deleted owner android/ | Isolated TEMP workspace + robocopy | qa-build-script.test.ts | **FIXED** |
| R11-12 | docs drift | architecture/limitations/feedback updated | docs/* | **FIXED** |

## Fullscreen recovery contract

- `not_shown` + `continuation: 'safe'` → continue UX
- `completed` + `safe` → continue UX
- `fullscreen_unknown` / `continuation: 'unsafe'` → **do not** continue; block further shows
- Late dismiss/fail for matching `showGeneration` clears unsafe (does not auto-continue cancelled opportunity)
- Provider remount / reopen does **not** clear unsafe

## Remaining limitations / physical QA

- Real open Yandex fullscreen without callbacks
- Ad closed by system without SDK callback
- BannerAdSlot full React Navigation stack mount (tests cover focus session + gate; device confirms BannerView)
- Artifact AAB identity gate fixtures prepared conceptually; real AAB not built

## Automated checks

- Jest 304 pass
- tsc OK
- eslint on R1.2 surfaces OK
- `--strict-production` OK

## Verdict

**PHASE R1.2 — CODE COMPLETE, READY FOR TARGETED RE-AUDIT AND PHYSICAL QA.**
