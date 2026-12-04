# Known limitations — Phase R1.2

## Code vs physical QA

- Missing terminal recovery is verified in Jest with mock ads. **Physical device** must confirm: real open fullscreen, system-dismiss without callback, and late SDK dismiss after app-side timeout.
- Banner refocus is proven via `bannerFocusSession` + BannerAdSlot ownership rules. Full React Navigation dual-screen BannerView count should be confirmed on device.
- Mock native bridge ≠ physical Yandex SDK.

## Documented contracts (not bugs)

- Unsafe fullscreen blocks further interstitials until matching terminal recovery or process restart — training is not permanently disabled by policy, but interstitial shows stay blocked while unsafe.
- Cancelled opportunities never auto-continue after late terminal.
- App-level `BANNER_REQUESTED` ≠ every SDK-managed refresh.
- Expo package drift (11 packages) and 2 extraneous npm packages remain baseline — not updated in R1.2.

## Artifact gate

Post-build AAB identity validation is specified; production AAB not built in this phase.
