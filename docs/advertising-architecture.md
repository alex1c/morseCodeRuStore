# Advertising architecture — Morse Trainer (G4)

## Stack

- Yandex Mobile Ads RN **8.7.0** (manual init).
- AppMetrica RN **4.2.0** — permission API: `setDataSendingEnabled`; Play activates only after analytics grant.
- Runtime: `src/ads/*`.
- Interstitial params (G4): cooldown **60s**, session cap **3**, launch threshold **3–5**, meaningful sessions **1**. Launch opportunity is kept on temporary ad unreadiness.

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

`npm run build:production:rustore` runs strict validation before prebuild/build. Validator executes real TypeScript getters against resolved Expo configuration; QA uses the actual applicationId plugin. Real artifact inspection remains mandatory.

## QA build

Isolated TEMP workspace; owner `android/` never deleted.

## R1.3 ownership and bounded recovery

See remediation-report-r1.3.md for evidence. Terminal watchdog starts before show invocation; a pending native show Promise cannot retain navigation after dismiss. Active show ownership (not just unsafe) survives provider lifecycle. Native banner callbacks close over their mount owner. Retry episodes are placement/process owned and pause while detached. Preload reuses one loader, cancels timed-out requests, and bounds unresolved native work at two. Playback protects the asynchronous preparation phase too.
