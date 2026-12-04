# QA checklist — Phase R1.1 (physical device)

Automated Jest covers lifecycle regressions with a mock bridge. **Physical QA is mandatory** before release claims.

## Interstitial

- [ ] Not-ready → immediate navigation; background preload continues
- [ ] Ready → show → dismiss → single navigation
- [ ] Double tap does not double-navigate
- [ ] Hardware Back / blur cancels opportunity (no late show on Translator)
- [ ] Route leave/return does not revive stale opportunity
- [ ] Missing terminal callback does not start next lesson under open ad
- [ ] Session cap 3, cooldown 90s, first-training protection, training-active protection
- [ ] Cold-launch threshold 6–10 without network wait on Home

## Playback protection

- [ ] Translator / Reference / Learning / SymbolDetail audio+vib+flash
- [ ] Lesson / Receive / Transmit / Daily / Quick / Weak / Pair
- [ ] Transmit key hold
- [ ] Stop / blur / background / error release protection

## Banner

- [ ] Only focused screen owns BannerView (stack: two screens mounted)
- [ ] Failure → background → foreground resumes retry (30/60/120)
- [ ] Exhaustion survives remount/focus
- [ ] Settings + SymbolDetail show sticky footer on normal paths
- [ ] No banner on onboarding / active training sessions

## Analytics / identity

- [ ] analyticsAllowed=false blocks AppMetrica events
- [ ] true→false / false→true applied
- [ ] Ads events distinguish trigger/placement/outcome
- [ ] Production release validation rejects demo identity
- [ ] QA script aborts after prebuild failure
