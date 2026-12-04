# Remediation matrix — Phase R1.1

Audited SHA: `c9bc077244d1283af1dd1d4d2371d00b9c6ff468`

| ID | Severity | Finding | Status | Evidence |
|----|----------|---------|--------|----------|
| R1-01 | P1 | Navigation lock waits on network / missing terminal | **FIXED** | `interstitialReadyStore.ts`, `runAfterInterstitial.ts`, lifecycle tests |
| R1-02 | P1 | Stale opportunity + unused isAudioActive | **FIXED** | `adOpportunity.ts`, `playbackProtection.ts`, coordinator/playback/transmit |
| R1-03 | P2 | BannerView stays mounted after blur | **FIXED** | `BannerAdSlot.tsx` focus-only native mount |
| R1-04 | P2 | Retry broken after background | **FIXED** | `bannerRetryScheduler.ts` pause/resume + session budget |
| R1-05 | P2 | Stale onLoaded accepted | **FIXED** | `bannerImpressionGate.ts` generation ownership |
| R1-06 | P2 | Settings/SymbolDetail banner only on edge paths | **FIXED** | normal-path footers |
| R1-07 | P2 | analyticsAllowed ignored | **FIXED** | `appMetricaAdapter.ts` + App.tsx subscribe |
| R1-08 | P2 | Incomplete ads diagnostics | **FIXED** | lifecycle outcomes + error buckets |
| R1-09 | P2 | Production identity soft | **FIXED** | `validate-release-config.cjs --strict-production` |
| R1-10 | P2 | QA script no fail-fast | **FIXED** | `build-qa-apk.ps1` |
| R1-11 | P2 | Lint set-state-in-effect | **FIXED** | AdsProvider/BannerAdSlot restructure |
| R1-12 | P3 | Docs drift | **FIXED** | architecture/placement/policy/limitations/feedback |
