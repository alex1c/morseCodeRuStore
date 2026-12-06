# R4.2 — RuStore 1.1.0: BLOCKED

Дата: 06.12.2026. Ветка: `release/rustore-1.1.0`.
Start SHA: `f5a19ec`. Version/build source SHA: `c06dfab540191256332c91300d412665a6708a89`.

## Итог

**NOT READY FOR RUSTORE CONSOLE UPLOAD — SIGNER MISMATCH.**

Существующий `scripts/build-production-aab.ps1` завершил сборку, но полученный AAB подписан Android Debug, а не сертификатом опубликованной1.0.0. Такой артефакт не обеспечивает обновление1.0.0 и не предназначен для загрузки в Console. При обнаружении блокера работа остановлена: signing pipeline не исправлялся, повторная сборка не выполнялась.

## Выполнено

- Владелец подтвердил опубликованную версию1.0.0(1) в ответ на запрос максимального занятого versionCode. Подготовлена1.1.0 / code2. Синхронизированы app.json, package.json, корневая версия lockfile, APP_VERSION, ожидаемые значения release validator/test. Зависимости и функционал не менялись.
- Policy tests: cooldown90000ms, отказ через10s и допуск на90s, cap3 после трёх показов; генерация threshold6–10 и reset при достижении6. Целевой прогон2 suites /8 tests PASS. Это unit coverage, не повтор физических границ рекламной политики.
- OPPO CPH2687RU / Android16, QA APK из R4.1.1: владелец отключил только CAMERA у QA без очистки данных. Back отменил системный permission dialog; повторный запрос → «Запретить». Оба сценария вернули idle Play без stuck Stop или restart; CAMERA granted=false подтверждено. QA оставлен с отказом камеры. Rotation NOT RUN: поддерживается только portrait.
- Обязательные gates: Jest88 suites /398 tests PASS (включая runtime identity negative mutations и legacy data regressions); typecheck PASS; lint0 errors,1 прежний exhaustive-deps warning LessonScreen:259; strict production validation PASS; QA validation PASS; scoped git diff check PASS.
- Production build существующим script: BUILD SUCCESSFUL in10m21s,753 tasks. Production AAB не устанавливался на телефон. Полная физическая QA и архитектурный аудит не повторялись.
- До сборки локальный production-keystore совпал с сохранённым production AAB1.0.0 по сертификату. Приватные ключи/пароли не копировались в репозиторий или отчёт.

## Артефакт: НЕ ЗАГРУЖАТЬ

- Путь: `android/app/build/outputs/bundle/release/app-release.aab`.
- Размер:77 519 126 bytes.
- SHA-256: `2a579bd1c1a2a865852676d6f540dbbff78a350bcbad84b0952674ead07a9419`.
- Фактический package: `com.calculatorplatform.morsecodetrainer`; versionName1.1.0 / versionCode2; debuggable=false; minSdk24.
- Сохранены ABI1.0.0: arm64-v8a, armeabi-v7a, x86, x86_64.
- Embedded app.config: production/rustore, без qaApplicationId и QA-имени; QA package/scheme в manifest отсутствуют. Hermes bundle содержит production banner `R-M-20020170-1`, interstitial `R-M-20020170-4` и production analytics identity. Strict gate подтвердил demo=false/rewarded=null. Наличие неактивных QA/demo веток общего JS-кода не считается включённой QA-конфигурацией.
- Manifest automatic SDK initialization=false и AppMetrica easy integration=false подтверждены. JAR integrity verification PASS; это не подтверждение правильного production-сертификата.

## Блокер подписи

Ожидаемый SHA-256 сертификата (сохранённый AAB1.0.0 и production-keystore):
`C9:F9:F9:8E:8B:FC:0A:AE:4B:8B:EA:1F:A4:B5:1C:CC:D0:89:34:C1:75:49:DF:15:E4:FB:B1:F2:97:26:98:26`.

Фактический сертификат нового AAB, subject Android Debug:
`FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C`.

До вызова production script локальный release buildType ссылался на `signingConfigs.release` и защищённый signing.properties вне репозитория. После `expo prebuild` в том же script release buildType ссылается на `signingConfigs.debug`; фактическая подпись AAB это подтверждает. Локальная ручная настройка signing не пережила prebuild. Требуется отдельное исправление production signing pipeline, сохраняющее release signing после prebuild, затем новая сборка и проверка сертификата. Ключ существует и совпадает с1.0.0; заменять ключ нельзя.

Evidence: `release-artifacts/r4.2/` — production-build.log, jest.txt, typecheck.txt, lint.txt, policy-targeted.txt, production-validation.txt, qa-validation.txt, camera screenshots/XML и physical-results.json, aab-manifest.xml, embedded-production-config.json, aab-signature-verification.txt, baseline-signer.json, keystore-signer-match.json, blocked-artifact.json.

## Границы

Предыдущие ограничения R1/R4.1/R4.1.1 не превращаются в новые физические PASS: native SDK counters не наблюдаемы, физические cooldown/cap/cold-launch boundaries не повторялись, точного pre-completion snapshot R4.1.1 нет. Файлы данных приложения не очищались. Постороннее существовавшее изменение physical-qa-report-r1.5.md не включено в release commit. Публикация, тег и merge в main не выполнялись.
