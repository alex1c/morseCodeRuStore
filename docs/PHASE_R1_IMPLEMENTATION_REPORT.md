# Phase R1 — Implementation report

See chat final report for full owner-facing summary. This file tracks in-repo artifacts.

## Policy snapshot

- Cooldown 90s, session cap 3, launch 6–10, first training protected, Daily not specially excluded.
- Production IDs unchanged: banner `-1`, interstitial `-4`, rewarded `-5` unwired.
- Yandex Mobile Ads **8.7.0**.

## Commands

```powershell
npm test
npm run typecheck
npm run validate:release
# QA APK (no device install):
.\scripts\build-qa-apk.ps1
```

## Known limitations

- Physical OPPO QA not run in this phase.
- Privacy URL live publish status not verified from CI environment.
- Google Play regional / Billing deferred to G1.
- Course completeness / Koch deferred to R2/G2.
