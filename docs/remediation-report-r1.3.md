# Phase R1.3 - implementation report

Start SHA: `1ce5606ce21dbec3ba2bc807576d3698e82cd609`.
Final SHA: the commit containing this report (recorded in the delivery message).
Role: implementer. No APK/AAB build, install, publication, version bump or Phase R2.

## Remediation matrix

| Finding | Production path | Minimal correction | Regression evidence |
|---|---|---|---|
| R12-01 P1 pending show | interstitialReadyStore + controller/navigation | Watchdog before invocation; terminal event settles independently; handled sync throw/rejection | r13-fullscreen: pending dismiss/fail, timeout, early terminal, late rejection, duplicate, navigation lock |
| R12-02 P1 fullscreen ownership | interstitialReadyStore | Active show generation blocks preload/present from invocation through matching terminal; survives dispose/reopen | r13-fullscreen: remount before/after timeout, consent/background, stale terminal, cancelled recovery |
| P2 stale interstitial callbacks | interstitialReadyStore | Owner guard before shown/impression flags or events; impression only from SDK callback | r13-fullscreen: old callbacks add zero events, duplicate impression |
| P2 banner callback ownership | BannerAdSlot, bannerImpressionGate | Per-native-mount immutable owner in OwnedBannerView; cleanup invalidates that owner | r13-banner real React renderer: old failed/loaded/impression, keyboard, refresh, dual mounted surfaces |
| P2 banner retry lifetime | bannerRetryScheduler, BannerAdSlot, bannerFocusSession | Placement/process episode survives unmount; paused timer rebinds to focused component; success resets episode | r13-banner: four failed requests then exhaustion survives actual unmount/mount |
| P2 bounded preload | interstitialReadyStore, AdsProvider | Reuse one loader; shared pending create; cancel timed-out loads; max two unresolved load Promises; foreground/runtime gates | r13-preload: repeated hangs, cancellation, late create, ordinary network failure, background, initialization gate |
| P2 runtime identity | resolve-runtime-ads-identity, validator, production build entry | Execute actual TS modules with resolved Expo Constants; execute QA applicationId plugin; no regex selection model | TEMP mutation fixtures: production demo, wrong analytics key, QA production unit, wrong store/variant/package, QA override |
| P2 playback acquisition | morseOutput/coordinator | Acquire local token before first await, release in finally | r13-output tests actual coordinator, not token helper |

## RED to GREEN

- Initial fullscreen tests: 5 failures including both pending terminal cases, watchdog, remount and late rejection. All pass after the production fix.
- Initial real BannerAdSlot renderer tests: old failed/loaded/impression, keyboard and full remount budget all failed. They now pass.
- Initial repeated hanging preload tests: 5 loaders and 4 create calls instead of single-flight. They now pass with a single native loader/create and <=2 unresolved loads.
- Initial runtime mutation fixtures: all three original mutations and a production QA override were falsely accepted. All are now rejected; valid production/QA pass.
- Exact coordinator source from start SHA, tested in TEMP with r13-output: RED depth 0; current production coordinator GREEN depth 1 before first await and 0 after stop.
- Exact interstitial store source from start SHA, tested in TEMP with the standalone stale-callback test: RED 9 events vs 6 before stale callbacks; current code emits no extra events.
- The previous generation regression now models stale load A and load B on the reused loader. It still asserts that A cannot replace B; it no longer requires allocating a second loader while create A is pending.

## Installed Android SDK contract

RN plugin/native SDK remain 8.7.0. The installed Android YandexInterstitialAdModule.showAd successful branch calls show(activity) without resolving its Promise. JS show() awaits that native Promise. Therefore successful invocation may leave show() pending even after terminal callbacks. Application lifecycle is event-driven; the SDK is not patched.

Watchdog is armed before show(); terminal wins late Promise rejection; duplicate/stale callbacks cannot settle twice. onAdShown and attempts are not impressions. Active ownership exists before native invocation and is independent of provider lifecycle. Timeout preserves uncertainty; it never proves native closure.

## Preload policy and limits

One native loader is reused for this JS runtime. One unresolved create is shared, including across dispose/reopen. Total create+load budget remains 30s; ordinary failed/rejected loads retry after 30s in foreground. A timeout requests cancelLoading(), without awaiting its potentially pending bridge Promise. Each unresolved load is cancelled at most once. At most two actual load Promises may remain unresolved; no forced call/remount/background signal bypasses the bound. An eventual settlement releases capacity. A late create is reused for a fresh current load.

Background starts no new native work or retry timers. Existing loads may finish; this never auto-shows an ad. SDK readiness is explicit, so foreground cannot request before consent-ordered initialization. Ordinary rejected network requests release capacity and recover. An unrecoverable native create or two permanently lost load completions require native settlement/process restart: there is no public JS destroy/reconcile API. This is documented rather than hidden behind unbounded retries.

## Approved release workflow

Future production build: `npm run build:production:rustore` (`scripts/build-production-aab.ps1`). It fixes production/RuStore environment, runs strict runtime validation before prebuild, checks generated applicationId, then runs bundleRelease. The script was NOT used to build during R1.3. A PowerShell 5.1 mock-command harness proved strict failure stops before prebuild and restores environment. Arbitrary manual Gradle commands are outside this approved workflow.

Standalone QA continues to use build-qa-apk.ps1 in an isolated TEMP workspace. Owner android and release artifacts are preserved.

## Verification and limits

Final automated checks: Jest 77 suites / 337 tests PASS; typecheck PASS; full lint PASS; strict production PASS; QA validation PASS; all 7 negative runtime mutation cases rejected; git diff check PASS. PowerShell 5.1 parse/fail-fast harness PASS. SDK/device behavior and actual artifact identity are not inferred from mocks. No dependency updates.

## Physical QA gate (OPPO CPH2687RU / Android 16)

Use standalone .qa with demo units and no Metro. Check pending-show dismiss/failure, Back, missing/late terminal, background and remount ownership; banner refocus/keyboard/refresh/exhaustion; audio/vibration/flashlight start-stop-background and transmit key; Daily/Quick/Weak/Pair; single result continuation and saved progress. Never perform commercial clicks/impressions for testing.

Before release: inspect real artifact package/embedded config, manifest/dependencies, signer/checksum; verify production IDs and AppMetrica identity; perform physical QA. Production release readiness is not claimed.

## Implementation verdict

PHASE R1.3 - CODE COMPLETE, READY FOR PHYSICAL QA. This is an implementation result, not a new independent audit or production release readiness claim.
