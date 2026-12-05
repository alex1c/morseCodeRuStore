# Known limitations - Phase R1.3

## Phase R1 closure, 05.12.2026

**APPROVE WITH CONDITIONS** на application SHA `95a2a5b72c354f08c58716154ba86d7fb2de3e68`. QA-01/02/03 исправлены и проверены на OPPO; FAIL Translator banner оказался ошибкой XML-автоматизации при визуально присутствующем demo-баннере. Оставшиеся проверки перенесены на финальную приёмку (`remediation-report-r1.5.md`, `deferred-findings-r1.md`). QA APK уже собран и проверен в R1.5; историческое отсутствие сборки в R1.3 ниже не означает отсутствия QA APK сейчас. Production release readiness не объявляется; ограничения SDK ниже сохраняются.

- Physical Yandex SDK verification remains required. Unit/renderer tests do not prove OPPO/native lifecycle behavior.
- Installed Android RN 8.7.0 showAd can leave show Promise pending on success. The application now settles by terminal callbacks, with watchdog installed before invocation.
- If no matching terminal ever arrives, the bridge has no public fullscreen state query. Unsafe is preserved; affected advertising transitions cannot safely continue until terminal/process restart. Back behavior and system dismissal require device QA. No timer pretends to close a native fullscreen.
- Native loader is reused; pending create is single-flight, unresolved loads are bounded at two. Cancellation is best effort and may not settle JS Promises. Permanent loss of create or both load completions requires native settlement/process restart. Ordinary rejected network loads recover after 30s, and no new work starts in background.
- No public InterstitialAd disposal API exists in the installed JS bridge. Cancellation and generation guards are used; native resource behavior still requires device verification.
- Banner failure episode is per placement/JS runtime: initial + 30/60/120, then exhausted across navigation/keyboard/full component remount. Success resets the episode. A new JS process starts a new runtime budget.
- App-level banner request events are not every SDK-managed refresh. SDK impressions are not assumed identical to visible impressions in the RСЯ dashboard.
- Existing 11 Expo compatibility recommendations and two extraneous npm packages are unchanged baseline items.
- Real APK/AAB was not built in R1.3. Artifact identity/permissions/dependencies/signing/checksum and standalone QA isolation remain release gates.
