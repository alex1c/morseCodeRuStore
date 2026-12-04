# Reuse matrix — Morse ↔ ForestMusic DevTools ↔ Shift Calendar

| Capability | DevTools 1.5.8 | Calendar @1163356 | Morse R1.1 | Notes |
|------------|----------------|-------------------|------------|-------|
| Manual Yandex init | Yes | Yes | Yes | Keep |
| Consent before init | Yes | Yes | Yes | Keep |
| Sticky banner | Yes | Yes | Yes | Focus-owned native view in Morse |
| Banner retry 30/60/120 | Yes | Partial | Yes + session budget + BG pause | Morse improved |
| Impression generation | Partial | Stale risk | Generation-owned gate | Morse fixed |
| Interstitial preload-first | Recommended | Incomplete (nav lock) | **Implemented** | Do not copy calendar lock |
| Route-bound opportunity | Recommended | Weak | **Implemented** | |
| Playback / output protect | N/A | N/A | Token-based | Morse-specific |
| analyticsAllowed gate | Expected | Verify | **Applied** | |
| Production identity fail-closed | Expected | Soft spots | Strict validator | |
| PowerShell fail-fast QA | Expected | Verify | Fixed | |

Calendar may still inherit: nav-lock across load, stale opportunities, banner blur keep-alive, analyticsAllowed soft apply, soft production identity. Do not port those patterns.
