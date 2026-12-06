# R4.2.1 — Production signing: READY FOR RUSTORE CONSOLE UPLOAD

Дата: 06.12.2026. Ветка: `release/rustore-1.1.0`.
Start SHA: `d9a8c66`.

## Итог

**READY FOR RUSTORE CONSOLE UPLOAD.**

Production signing сохраняется после `expo prebuild`. Собранный AAB 1.1.0(2) подписан сертификатом опубликованной 1.0.0. Debug signing для production release больше не используется.

## Что исправлено

- Добавлен config plugin `plugins/withProductionSigning.js` по схеме «Графика смен»: release signing читается из внешнего `signing.properties` и переживает prebuild.
- Использован существующий production-keystore 1.0.0. Новый ключ не создавался.
- Если properties, keystore или signing config отсутствуют, production release останавливается и не откатывается на debug signing.
- QA (`APP_VARIANT=qa`) по-прежнему собирается debug-keystore.
- `scripts/build-production-aab.ps1` проверяет signing до prebuild, проверяет generated Gradle после prebuild и запускает обязательную проверку сертификата.
- `scripts/verify-production-aab.ps1` сверяет SHA-256 сертификата с 1.0.0, JAR integrity, package, versionName, versionCode и production identity.

Пароли, keystore и `signing.properties` в Git не добавлялись.

## Артефакт

- Путь: `android/app/build/outputs/bundle/release/app-release.aab`
- Размер: 77 519 167 bytes
- SHA-256: `5E7D20AFFC18552510C1EFB2E03183EF74539218F56DD741080F5DFDD54BACBB`
- Package: `com.calculatorplatform.morsecodetrainer`
- versionName: `1.1.0`
- versionCode: `2`
- debuggable: нет
- QA application id в manifest: нет
- Embedded config: `appVariant=production`, `storeId=rustore`, без QA application id и QA-имени
- Bundle содержит production banner `R-M-20020170-1`, interstitial `R-M-20020170-4` и production AppMetrica identity. Неактивные demo-строки общего JS-кода не включают QA-конфигурацию.

## Сертификат

Ожидаемый SHA-256 сертификата 1.0.0:
`C9:F9:F9:8E:8B:FC:0A:AE:4B:8B:EA:1F:A4:B5:1C:CC:D0:89:34:C1:75:49:DF:15:E4:FB:B1:F2:97:26:98:26`

Фактический SHA-256 сертификата нового AAB совпал.
Subject: `CN=Aleksei Ivanov, OU=ForestMusic, O=ForestMusic`.
`jarsigner -verify`: `jar verified`. Self-signed warning ожидаем для локального upload-ключа и не означает debug signing.

## Границы

Функционал, зависимости и versionCode не менялись. Полный Jest и физическая QA не повторялись. Strict production validation перед сборкой: PASS. Публикация, тег и merge в main не выполнялись. Постороннее изменение `physical-qa-report-r1.5.md` в release commit не входит.
