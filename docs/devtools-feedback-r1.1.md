# DevTools feedback — Morse Phase R1.1

Reference: ForestMusic DevTools **1.5.8** (`8492b2d`). Do **not** update DevTools main without separate approval. After independent Morse R1.1 acceptance, propose a minimal reusable standard patch.

## Recommended reusable standards

1. **Preload-first interstitial** — never await network on user navigation; ready-ad store with idle/loading/ready/showing/retry_wait/unsafe/disposed.
2. **Route-bound opportunity** — bind to route key + generation; cancel on blur/unmount/back/background/teardown/consent; never revive by route name alone.
3. **Cancellation + exactly-once continuation** — short lock only for the show opportunity; duplicate terminal must not double-navigate.
4. **Missing native callback** — do not start next UX under a potentially open fullscreen; mark unsafe; block further shows.
5. **Safe fullscreen recovery** — separate load timeout vs show-start failure vs indeterminate open fullscreen.
6. **Token-based playback / critical-output protection** — sync eligibility; ref-counted acquire/release; do not rely solely on React effects.
7. **Banner generation ownership** — reject stale loaded/failed/impression; allow same-instance refresh impression windows.
8. **Retry lifetime + foreground recovery** — 30/60/120 budget not reset by blur/focus; pause/resume across background.
9. **Resolved production identity validation** — fail-closed on missing/typo/dev/demo identity using resolved config, not string presence alone.
10. **PowerShell fail-fast** — check `$LASTEXITCODE` after every external command; restore env in `finally`; never trust stale android/APK.
11. **Integration lifecycle test suite** — mock bridge + fake timers + real controllers/providers for the scenarios that unit helpers missed.

## Possible inherited defects in Shift Calendar (@1163356)

Do not change calendar sources here. Independently verify:

- Navigation lock spanning interstitial network load
- Stale opportunity after route leave/return
- BannerView remaining mounted after blur
- Retry budget reset / broken after background
- Stale banner callbacks accepted after remount
- `analyticsAllowed` persisted but not gating AppMetrica
- Soft production identity validation
- QA PowerShell without `$LASTEXITCODE` fail-fast

## Next step (post Morse acceptance)

Propose a minimal DevTools patch extracting preload-first + opportunity + impression gate + retry pause/resume + strict identity helpers — without Morse curriculum/UX specifics.
