# Deferred findings — after R1.1

## Решение о закрытии Phase R1, 05.12.2026

**APPROVE WITH CONDITIONS**, проверенный application SHA `95a2a5b72c354f08c58716154ba86d7fb2de3e68`. Три исходных физических дефекта закрыты; Translator banner FAIL признан ложным результатом XML-проверки. Подробности: `remediation-report-r1.5.md`.

Оставшиеся NOT RUN и NOT OBSERVABLE перенесены на финальную приёмку, включая permission denied/cancel, offline/recovery нового APK, Reference/SymbolDetail/Visual, оставшиеся result transitions/double tap, физические границы рекламной политики и итоговые diagnostics/историю. Точный callback/native ownership/request count требует подходящего наблюдения, а не вывода из скриншота. Закрытие R1 не заменяет финальную release-приёмку.

Проверенные универсальные рекламные решения подлежат переносу в ForestMusic DevTools отдельной задачей с сохранением известных SDK limitations. Это решение заменяет прежний статус «optional proposal» для этих решений; фактический перенос ещё не выполнен.

## Исторический список R1.1

Items explicitly out of R1.1 scope or requiring physical QA / product approval:

1. Physical device confirmation of Yandex 8.7.0 interstitial terminal callbacks and unsafe recovery UX.
2. Production AAB build / publish (not in R1.1).
3. QA APK assemble on CI device farm.
4. Expo dependency upgrades recommended by `expo install --check` (11 packages).
5. Removal of extraneous `npm ls` packages (`@img/sharp-wasm32`, `tslib`) unless proven required.
6. Google Play monetization / UMP / regional consent.
7. Curriculum / learning-completion funnel (Phase R2).
8. Optional reusable DevTools standard patch (propose after independent R1.1 acceptance).
9. Shift Calendar source changes (forbidden in R1.1; feedback only).
