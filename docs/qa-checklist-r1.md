# Device QA checklist — Phase R1 (OPPO / Pixel)

Do **not** overwrite production package without owner approval. Prefer QA APK.

1. Install `com.calculatorplatform.morsecodetrainer.qa` side-by-side with production.
2. Confirm demo banner unit in logcat / QA chrome; no production `R-M-20020170-*` requests.
3. Home/Course/Learning/Stats/Translator/Reference/Settings/Errors/Results show sticky bottom banner outside scroll.
4. Scroll long Stats — banner stays visible.
5. Fail banner (airplane briefly) — retries at ~30/60/120s while focused; cancel on leave.
6. Complete first lesson — interstitial must **not** show on first completion exits.
7. Complete second+ sessions — interstitial may show on Home / Next / Retry with ≤3 per process and ≥90s gap.
8. DailyResult Home path may show interstitial (no special exclude).
9. During Lesson/Receive/Transmit — no interstitial; audio continues until blur.
10. Double-tap Home on result — navigates once.
11. Settings personalization toggle does not remove banners.
12. Onboarding — no ads.
13. App background during load — no crash; no show in background.
14. Confirm production package data untouched.
