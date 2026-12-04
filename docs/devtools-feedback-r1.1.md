# DevTools feedback — after Morse R1.2

Reference: ForestMusic DevTools **1.5.8** (`8492b2d`). Do **not** update DevTools main without approval.

## Confirmed reusable standards (accepted in Morse)

1. Preload-first interstitial with load watchdog (create+loadAd timeout → retry).
2. Discriminated present result with explicit `continuation: safe|unsafe`.
3. Process-level unsafe fullscreen ownership (survives provider remount).
4. Late matching terminal recovers unsafe without continuing cancelled UX.
5. Route-bound opportunity; cancel blocks continuation; lock before create.
6. Final sync eligibility immediately before native show.
7. Monotonic generations across reopen.
8. Banner focus: native release → needsLoad; no free focus retry after failure.
9. Impression owner tokens + epoch invalidate.
10. Per-operation playback tokens; settle async waiters on cancel.
11. AppMetrica 4.2.0: `setDataSendingEnabled` (not setStatisticsSending).
12. Strict production validation against `ads.ts` source of truth.
13. QA build in isolated workspace (never delete owner android/).

## Still do not promote without independent review

- Morse-specific training/playback coupling.
- Aggressive retry intervals beyond approved 30/60/120.

## Possible Calendar inheritances

Same as R1.1 feedback: nav-lock across load, stale opportunity, banner blur keep-alive, soft identity, nonexistent AppMetrica permission method names.
