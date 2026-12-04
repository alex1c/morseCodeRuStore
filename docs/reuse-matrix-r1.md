# Reuse matrix — Phase R1

Reference: `shiftCalendarRuStore@11633569246c7a3aba15744d8a9794df877d1841`  
DevTools: `8492b2d` (VERSION 1.5.8 on feature branch)

| Component | Source | Target | Action |
|-----------|--------|--------|--------|
| Monetization params | `adsMonetizationParams.ts` | `src/ads/adsMonetizationParams.ts` | ADAPT (cap 3) |
| Session policy | `adsSessionPolicy.ts` | `src/ads/adsSessionPolicy.ts` | ADAPT (Morse triggers + audio/training) |
| Launch counter | `launchCounter.ts` | `src/ads/launchCounter.ts` | ADAPT (Morse storage key) |
| Banner focus/retry/gate | calendar helpers | `src/ads/banner*.ts` | REUSE |
| Interstitial lifecycle | `interstitialLifecycle.ts` | same | REUSE |
| Interstitial controller | calendar | Morse controller | ADAPT |
| AdsProvider | calendar | Morse | ADAPT (no UMP/share) |
| BannerAdSlot | calendar | Morse | ADAPT |
| Screen footer | calendar Screen | Morse Screen | ADAPT |
| Manual init + Maven plugins | calendar plugins | `plugins/*` | ADAPT |
| QA applicationId | calendar plugin | Morse `.qa` | ADAPT |
| Consent bus | `optional-sdk-sync` | Morse privacy | ADAPT |
| SDK consent bridge | calendar | Morse | ADAPT |
| RuStore consent store | — | `rustore-ads-consent.ts` | NEW (foundation) |
| Play Billing / UMP | calendar | — | NOT APPLICABLE |
| Widget | calendar | — | NOT APPLICABLE |
