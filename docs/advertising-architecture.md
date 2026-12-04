# Advertising architecture — Morse Trainer Phase R1.2

## Stack

- Yandex Mobile Ads RN **8.7.0** (manual init).
- AppMetrica RN **4.2.0** — permission API: `setDataSendingEnabled`.
- Runtime: `src/ads/*`.

## Interstitial — preload-first

Phases: idle → loading → ready → showing → idle / retry_wait / unsafe / disposed.

| Concern | Behavior |
|---------|----------|
| Preload timeout | 30s watchdog on create+loadAd; invalidate generation; retry_wait 30s |
| Present result | Discriminated: `not_shown` / `completed` / `fullscreen_unknown` with `continuation` |
| Unsafe | Process-level; remount does **not** clear; late matching terminal recovers |
| Continuation | Only when `continuation === 'safe'` **and** opportunity still live |
| Final eligibility | Sync recheck immediately before native `show()` |
| Generations | Monotonic load/show ids — never reset to 0 on reopen |

## Banner

- Native BannerView only while focused; `markNativeReleased` forces reload after success→blur→focus.
- Failed state does **not** free-retry on focus; only budgeted 30/60/120 timer.
- Retry pause on blur/background; resume on focus/foreground.
- Impression gate uses owner tokens + epoch; reset invalidates old owners.

## Playback protection

Per-operation tokens (no shared mutable release slot). Vibration/flashlight waiters settle on stop. Transmit key-hold releases on background.

## Identity validation

`validate:release:production` → `--strict-production` parses `ads.ts` + runtime helper. Soft validate with `APP_VARIANT=production` fails closed.

## QA build

Isolated TEMP workspace; owner `android/` never deleted.
