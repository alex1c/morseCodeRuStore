# Phase R1.5 — targeted defect remediation

Start: `3fea35bff2b6934d57e715f0ad001a384a3e86d4`. Existing partial implementation: `bb687e8bf72b0bc1bcfd353710e1e59f638f682b`. Final source is the commit containing this document; physical evidence/report are under `release-artifacts/qa/`.

## Confirmed causes and correction

- QA-01: empty Receive/Transmit `beforeRemove` prevented removal, then called `goBack` recursively. The existing R1.5 leave latch re-dispatches the original action once. Real screen integration now covers Weak/Pair/Receive/Daily/Quick and Transmit; empty exit writes no session history or result opportunity. Meaningful-session cancellation semantics remain unchanged.
- QA-02: cancellation omitted terminal progress; stale async prepare/cleanup could become a new owner, clear its UI/timers, or release its native output. Each coordinator operation now owns cancellation, timers, progress and protection from before its first await. Native cleanup is ordered before the next native start. Cancelled operations settle independently of late native prepare/play completion. Audio gate/engine claim generation before preparation; engine unloads only its owned player. Translator also rejects stale Stop completion.
- QA-03: permission-dependent TorchHost registration tore down the camera during grant. The driver remains stable and checks cancellation after permission/readiness. Every background transition still cancels output, including permission dialogs; after grant an explicit Start is safe without process restart. A late cancelled prepare cannot mount or release a new camera. CameraView readiness must be observed; its existing native readiness timeout now reports failure rather than falsely claiming ready. Native torch toggle errors report failure and still attempt OFF and release independently.

## Provenance

Read-only comparison with pre-R1 `4b1f377` shows recursive empty-session Back, coordinator generation-after-stop/stale completion, and permission-dependent TorchHost registration already existed in the 1.0.0 source. This is source provenance, not a claim of physical testing of production 1.0.0. No production APK was installed.

## Regression evidence

- Exact start-SHA sources extracted outside the repository and run against the real screen integration: 7 RED tests, including recursive beforeRemove and stuck Translator. Current sources: 7 GREEN.
- Intermediate bb687e8: 4 additional deferred-native ownership tests RED. Current sources GREEN: background during pending prepare, late old prepare, late old Stop, rejected native torch toggles.
- Actual audio gate and engine RED/GREEN: cancellation during initial async cleanup cannot start an old sound.
- Real TorchHost renderer covers permission grant/cancel/retry, denial/blocked, stable driver, native readiness, enableTorch contract and release.
- Full Jest: 83 suites / 371 tests pass. Typecheck, full lint, strict production and QA runtime validation pass; R1.3 negative runtime mutation tests remain in the full suite. Final physical results are recorded separately, never inferred from Jest.

## Preserved scope

No dependency/version/signing changes, ads architecture rewrite, production AAB, publication, main merge, release tag, DevTools changes, or Phase R2. Ads policy and identities remain accepted R1.3 values. Existing owner Android files and all earlier APK/checksum/report artifacts are preserved. The isolated build uses the documented same-drive TEMP workaround.
