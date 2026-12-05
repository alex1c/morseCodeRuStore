# Phase R1.5 — Physical QA Defect Remediation & Re-acceptance

Дата: 05.12.2026, Europe/Moscow. Рабочая роль: implementer + device QA. Phase R1 закрыта по решению владельца: **APPROVE WITH CONDITIONS** на application SHA `95a2a5b72c354f08c58716154ba86d7fb2de3e68`. Оставшиеся проверки перенесены на финальную приёмку; текущая серия остановлена.

Заключение о закрытии: три исходных дефекта QA-01/02/03 исправлены и проверены на OPPO. Для QA-03 принят явный повторный Start после grant без process restart; автоматическое продолжение первого запроса не заявляется. FAIL Translator banner в последнем smoke признан ошибкой QA-автоматизации: скриншот `r1.5-followup/smoke-translator-banner.png` показывает demo-баннер, а XML содержит WebView без дочернего рекламного текста. Отсутствие XML-текста не доказывает отсутствие или ошибку загрузки баннера; исправление production-кода не требуется.

Проверенные универсальные решения рекламной инфраструктуры подлежат переносу в ForestMusic DevTools отдельной задачей (см. `docs/reuse-matrix-r1.md` и `docs/devtools-feedback-r1.3.md`). Сам перенос не выполнен. Условия и SDK limitations сохраняются; внутренние native counters не объявляются физически доказанными.

## 1. Start SHA / Final SHA

Start: `3fea35bff2b6934d57e715f0ad001a384a3e86d4`. При начале продолжения уже существовал partial R1.5 commit `bb687e8bf72b0bc1bcfd353710e1e59f638f682b`; его APK и промежуточный отчёт сохранены.
Final source: `95a2a5b72c354f08c58716154ba86d7fb2de3e68`, запушен в `release/rustore-1.1.0`. Новая сборка сделана из этого SHA с чистыми tracked files.

## 2. Root cause

- **QA-01, P1:** beforeRemove отменял удаление, а пустая ветка вызывала goBack и снова входила в beforeRemove. R1.4 stack содержит Maximum call stack / shouldPreventRemove / dispatch. Сохранён R1.5 leave latch с повторным dispatch исходного navigation action. Проверяются реальные ReceiveSession/TransmitSession, не только helper. Пустой выход не создаёт результат/завершённую историю; непустой сохраняет подтверждение.
- **QA-02, P1:** stale prepare/cleanup/progress могли менять новую операцию; отмена не завершала UI и pending JS operation. Промежуточный bb687e8 не закрывал late prepare, delayed Stop и реальный background во время prepare. Теперь ownership/cancellation/protection существуют до первого await, cleanup упорядочен до следующего native Start, старые callbacks игнорируются. Audio gate/engine фиксируют поколение до async подготовки и удаляют только собственный player; старый Stop не меняет новый UI. Нет timeout ради смены кнопки.
- **QA-03, P2:** permission-зависимый effect TorchHost перерегистрировал driver, а permission dialog взаимодействовал с AppState отменой. Driver стабилен, cancelled prepare не активирует камеру позднее; после permission/readiness проверяется ownership. Фон никогда глобально не игнорируется, включая системный dialog. Разрешённый контракт: после grant готовая кнопка и понятный повторный Start без restart. CameraView использует фактические enableTorch/onCameraReady установленного expo-camera; readiness timeout сообщает ошибку, не подменяет ready. OFF и release предпринимаются независимо, rejected toggles — ошибка операции.

## 3. Baseline или R1 regression

По read-only сравнению с pre-R1 `4b1f377` рекурсивный Back, generation после stop, stale completion и permission-зависимая регистрация уже присутствовали в исходниках 1.0.0. Это baseline по истории кода, а не объявление физического тестирования production 1.0.0. Production APK не устанавливался. Evidence: baseline-classification.json; никаких откатов рекламы для исправления не потребовалось.

## 4. RED / GREEN

- Exact start-SHA sources в отдельной TEMP fixture: реальные screen integration tests RED (7). Исправленные screen paths GREEN (7).
- На bb687e8 четыре deferred-native ownership tests RED: pending prepare/background, late old prepare, stale Stop и native toggle rejection. Теперь GREEN.
- Actual audio gate/engine: RED на старых источниках для отмены в initial async cleanup, GREEN после ownership fix.
- Real TorchHost renderer: grant/cancel/retry, denied/blocked, driver stability, native ready, enableTorch/release; production coordinator проверяет cancellation, stale error/completion, mode replace и protection depth.
Логи red-pending.txt, red-audio.txt, red-screens-start-sha.txt, green-ownership.txt, green-screens-final.txt и jest-final.txt. Общий exploratory red-start-sha.txt содержит также несовместимости ранней fixture; он не заменяет уточнённый RED экранов.

## 5. Изменённые production files

- `src/features/learning/audioGate.ts`
- `src/features/morseAudio/expoAvPlayer.ts`
- `src/features/morseOutput/TorchHost.tsx`
- `src/features/morseOutput/coordinator.ts`
- `src/features/morseOutput/torchDriver.ts`
- `src/features/playback/symbolPlayback.ts`
- `src/features/session/sessionLeaveGuard.ts`
- `src/screens/ReceiveSessionScreen.tsx`
- `src/screens/TranslatorScreen.tsx`
- `src/screens/TransmitSessionScreen.tsx`

Тесты и инженерное описание также в коммитах. Рекламные production modules, timing/domain content, зависимости и версии не менялись.

## 6. Automated checks

PASS: 83 Jest suites / 371 tests (baseline337); новые regressions; typecheck; полный lint без warnings; strict production validation; QA validation; существующие negative runtime identity mutations в full suite; git diff --check. Сохранены R1.3 fullscreen/banner/preload/runtime/privacy tests. Физическая матрица ниже не выведена из этих результатов.

## 7. APK

- `D:\petProject\morseCodeRuStore\release-artifacts\qa\morse-trainer-qa-1.0.0-vc1-95a2a5b-e1cd9185.apk`
- 49708279 bytes; создан 2026-12-05T14:50:12.390867+03:00
- SHA-256 `e1cd9185b8f5d3ce3e82d98a3d40df123cbefe3e73ac9a47469944df82b5139a`; checksum: r1.5-followup/apk.sha256.txt.
- BUILD SUCCESSFUL in7m18s,801 tasks; существующий isolated script, TEMP/TMP=D:/qt, arm64-v8a для OPPO. Нет ad policy overrides.
Предыдущие 3fea35b/396eb587 и bb687e8/bf5794c5 APK/checksums/report сохранены. Старый R1.5 report дополнительно сохранён как physical-qa-report-r1.5-bb687e8-intermediate.md.

## 8. Artifact identity

Фактический aapt: .qa package, versionName1.0.0/code1, label Морзе-тренер QA, min24/target36, не debuggable, portrait. Embedded extra appVariant=qa/storeId=rustore/qaApplicationId=.qa; Hermes bundle 2692960 bytes. Demo banner/interstitial и zero QA analytics UUID проверены в bundle. apksigner verify PASS, QA Android Debug signer совпадает с предыдущими APK. Manifest automatic SDK init=false и AppMetrica easy integration=false.
Permissions сохранены (CAMERA/VIBRATE/INTERNET и необходимые service/network permissions); нет RECORD_AUDIO/location/storage/SYSTEM_ALERT_WINDOW. Фактические dependencies: Yandex Mobile Ads8.7.0; AppMetrica8.5.1 (mobileads требует диапазон8.5.1–<9; исходный запрос8.4.1 разрешается транзитивно). Это не обновление dependency files. Полные badging/manifest/signature/dependency evidence в r1.5-followup.

## 9. Physical QA matrix

OPPO CPH2687RU (getprop CPH2687), Android16/API36, serial6af40c5. Только новый95a2a5b APK. PASS — выполнено; FAIL — дефект; NOT RUN — не выполнено; NOT OBSERVABLE — достоверно не наблюдается.

| Сценарий | Статус | Наблюдение / evidence в r1.5-followup |
|---|---|---|
| Standalone startup | PASS | Проверенный .qa APK установлен поверх QA; cold start без Metro, видимый demo-баннер. 01-new-apk-home.png |
| QA-03 first grant readiness | PASS | После выдачи permission UI готов к явному повторному Start, есть подсказка. Процесс не перезапускался. 02-first-permission.png, 03-after-first-grant.png |
| QA-02 audio repeat 1 | PASS | Три быстрых нажатия, Home/foreground, тот же PID; готовая кнопка после ожидания. В корректном прогоне проверены IME, viewport и текст SOS. rapid-audio-0.png |
| QA-02 audio repeat 2 | PASS | Три быстрых нажатия, Home/foreground, тот же PID; готовая кнопка после ожидания. В корректном прогоне проверены IME, viewport и текст SOS. rapid-audio-1.png |
| QA-02 audio repeat 3 | PASS | Три быстрых нажатия, Home/foreground, тот же PID; готовая кнопка после ожидания. В корректном прогоне проверены IME, viewport и текст SOS. rapid-audio-2.png |
| QA-03 retry physical LED | PASS | Владелец подтвердил мигание после повторного Start без restart. 04-grant-retry-complete.png |
| QA-02 vibration repeat 1 | PASS | Три быстрых нажатия, Home/foreground, тот же PID; готовая кнопка после ожидания. В корректном прогоне проверены IME, viewport и текст SOS. rapid-vibration-0.png |
| QA-02 vibration repeat 2 | PASS | Три быстрых нажатия, Home/foreground, тот же PID; готовая кнопка после ожидания. В корректном прогоне проверены IME, viewport и текст SOS. rapid-vibration-1.png |
| QA-02 torch repeat 1 | PASS | Три быстрых нажатия, Home/foreground, тот же PID; готовая кнопка после ожидания. В корректном прогоне проверены IME, viewport и текст SOS. rapid-torch-0.png |
| QA-02 torch repeat 2 | PASS | Три быстрых нажатия, Home/foreground, тот же PID; готовая кнопка после ожидания. В корректном прогоне проверены IME, viewport и текст SOS. rapid-torch-1.png |
| Physical audio/vibration/torch | PASS | Владелец подтвердил фактические звук, вибрацию и вспышки. normal-3-audio.png, normal-2-vibration.png, normal-2-torch.png |
| Background long audio UI | PASS | Длинный сигнал, Home через 2 секунды, foreground возвращает готовность; физическое прекращение подтверждено отдельной строкой. background-long-audio.png |
| Background long vibration UI | PASS | Длинный сигнал, Home через 2 секунды, foreground возвращает готовность; физическое прекращение подтверждено отдельной строкой. background-long-vibration.png |
| Background long torch UI | PASS | Длинный сигнал, Home через 2 секунды, foreground возвращает готовность; физическое прекращение подтверждено отдельной строкой. background-long-torch.png |
| Physical background stop | PASS | Владелец подтвердил: все три выхода прекращались после Home. background-long-audio.png, background-long-vibration.png, background-long-torch.png |
| Lesson early Back | PASS | Прослушивание intro, Back до quiz; безопасный возврат Home. lesson-empty-back.png |
| First training / Result Next Lesson | PASS | История 0 → завершение первого урока → Next Lesson без fullscreen. first-result-next-protected.png |
| QA-01 weak empty exit 1 | PASS | Пустая сессия: HW/UI Back; третий повтор с background/foreground. Тот же PID, возврат на предыдущий экран без результата. weak-empty-exit-0.png |
| QA-01 weak empty exit 2 | PASS | Пустая сессия: HW/UI Back; третий повтор с background/foreground. Тот же PID, возврат на предыдущий экран без результата. weak-empty-exit-1.png |
| QA-01 weak empty exit 3 | PASS | Пустая сессия: HW/UI Back; третий повтор с background/foreground. Тот же PID, возврат на предыдущий экран без результата. weak-empty-exit-2.png |
| QA-01 pair empty exit 1 | PASS | Пустая сессия: HW/UI Back; третий повтор с background/foreground. Тот же PID, возврат на предыдущий экран без результата. pair-empty-exit-0.png |
| QA-01 pair empty exit 2 | PASS | Пустая сессия: HW/UI Back; третий повтор с background/foreground. Тот же PID, возврат на предыдущий экран без результата. pair-empty-exit-1.png |
| QA-01 pair empty exit 3 | PASS | Пустая сессия: HW/UI Back; третий повтор с background/foreground. Тот же PID, возврат на предыдущий экран без результата. pair-empty-exit-2.png |
| QA-01 no false history | PASS | После шести пустых выходов агрегат истории и числа попыток/ошибок совпали с исходными. stats-before-empty-exits.png, stats-after-empty-exits.png |
| QA-01 one answer Continue/Finish | PASS | После одного ответа сохранено подтверждение Continue/Finish; оба действия работают, отмена не создаёт result screen. one-answer-cancel.png |
| receive early Back | PASS | Обычный Receive: старт, Back до ответа, возврат к настройкам в том же процессе. receive-empty-start.png, receive-empty-exit.png |
| transmit early Back | PASS | Transmit: старт, Back до ответа, возврат к настройкам в том же процессе. transmit-empty-start.png, transmit-empty-exit.png |
| daily early Back | PASS | Карточка Daily → реальная сессия48 → пустой Back без сбоя. daily-empty-start.png, daily-empty-exit.png |
| quick early Back | PASS | Правильная карточка Quick → сессия20 → пустой Back без сбоя. quick-correct-start.png, quick-correct-exit.png |
| Neighbor exits no false history | PASS | После пустых выходов в соседних режимах история не увеличилась. neighbor-history-before.png, neighbor-history-after.png |
| Native hidden BannerView ownership | NOT OBSERVABLE | UI не раскрывает достоверное число скрытых native BannerView.  |
| SDK-managed banner refresh | NOT OBSERVABLE | Одинаковый demo creative не доказывает SDK refresh или число native requests.  |
| Exact interstitial callback count | NOT OBSERVABLE | Один наблюдаемый переход не доказывает точное число вызовов callbacks без инструментирования.  |
| Missing terminal / native show rejection | NOT OBSERVABLE | Физическая инъекция native failure не выполнялась; публичного fullscreen query нет. Автоматические тесты учтены отдельно.  |
| Native retry storm count | NOT OBSERVABLE | UI не раскрывает полный счётчик native requests.  |
| Consent-before-init native call order | NOT OBSERVABLE | Флаги APK и source checks проверены; точная native временная последовательность публично не раскрывается.  |
| Rotation | NOT RUN | APK intentionally portrait-only; landscape behavior not supported  |
| Daily complete result | PASS | Обычная конечная Daily завершена через интерфейс с синтетическими QA-ответами; показан результат. daily-full-result.png |
| Daily result retry fullscreen | PASS | Real Daily result retry opened native demo AdActivity; owner dismissal pending daily-result-before-retry.png, daily-retry-demo-fullscreen.png |
| Ads re-enabled after output and early exits | PASS | After completed/cancelled audio, vibration, torch and empty trainings, real Daily result opened demo interstitial; no global ad protection remained stuck daily-retry-demo-fullscreen.png |
| Result double tap | NOT RUN | Second tap deliberately skipped because AdActivity already owned focus; not counted as a double-tap test daily-result-before-retry.png |
| Fullscreen Home/Recents restore | PASS | Owner returned through Recents and confirmed ad still visible; native AdActivity verified daily-retry-demo-fullscreen.png, fullscreen-return-recents.png |
| Fullscreen hardware Back | PASS | Hardware Back did not dismiss this native creative; AdActivity kept focus, no premature training navigation fullscreen-after-hardware-back.png |
| Fullscreen background cancels stale continuation | PASS | After Home/Recents and owner dismiss, remained on Daily result; source cancels app_background opportunity. No stale training launched after-fullscreen-dismiss.png |
| Daily result retry available continuation | PASS | Fresh Retry after cancelled opportunity opened exactly one visible 1/48 session without new fullscreen; lock released daily-retry-session.png |
| Transmit hold Back | PASS | Back во время удержания реального ключа: возврат к настройкам без результата и без смены PID. Физическая остановка тона отдельно не наблюдалась. transmit-before-hold.png, transmit-hold-back.png |

## 10. Три исходных дефекта

QA-01: итог по фактическим повторениям в матрице. QA-02: три корректных audio rapid-повтора, по два vibration/torch; тот же PID, idle Play. QA-03: чистый permission через ручной reset только CAMERA, grant → готовность → Start без restart, владелец подтвердил LED; последующие повторы и background также в матрице. Первые прогоны с IME, лишним Back или charging overlay не засчитаны; это ограничения automation, а не исправления продукта. Используются переснятые корректные кадры с SOS и viewport checks.

## 11. Рекламный regression smoke

Demo Home/Translator banners подтверждены. Остальные выполненные переходы/fullscreen/offline — отдельные строки матрицы. Source policy: sticky banners30/60/120, cooldown90s, cap3, launches6–10, first-training protection, Daily opportunities, production IDs, rewarded off и consent/analytics policy не изменены. Demo не доказывает production fill/eCPM/revenue. Точный callback counter, скрытые native owners и missing terminal нельзя объявлять физическим PASS по одному скриншоту.

## 12. Crash / ANR / logcat

Сбор только QA PID/exit-info и выбранных SDK lifecycle/error строк. Permission-revoke kill и package update отделяются от crash; UiAutomation shell errors не приписываются приложению. В промежуточном exit-info нового APK crash/ANR не обнаружены; финальный диагностический сбор перенесён на финальную приёмку. Старые R1.4 crashes — evidence RED, не новые crashes сборки95a2a5b.

## 13. Production isolation

До установки production отсутствовал, QA существовал. Только adb install -r проверенного .qa, без uninstall/clear production и без очистки QA данных. Для CAMERA shell revoke запрещён OPPO SecurityException; reset выполнял владелец в настройках именно QA. Owner android hashes совпадают с R1.4 preflight, прежние APK hashes совпали. Сеть компьютера не менялась.
На старте этой серии Home показывал0 изученных символов, Statistics — пустую историю. Поэтому не утверждается сохранность старой учебной истории R1.4 через предыдущую промежуточную работу bb687e8; проверяется сохранение фактического QA состояния этой серии после install-r и cold restart.

## 14. Remaining findings / coverage

Оставшиеся непроведённые проверки перенесены на финальную приёмку: permission denied/cancel, offline/recovery нового APK, Reference/SymbolDetail/Visual, оставшиеся result transitions/double tap, физические границы cooldown90/cap3/cold launches6–10, проверка списка истории и финальные diagnostics. Сохранение WPM16 после cold restart, возврат15 и агрегат истории2→2 уже подтверждены; проверка списка последних тренировок не завершена из-за automation selector. Статусы ниже отражают выполненный scope и не заменяют финальную приёмку. Полный Daily48 и переход к уроку2 после первой тренировки выполнены; обычное post-dismiss continuation без ухода в фон и точный callback count не объявлены доказанными.
Известные несвязанные замечания: same-drive TEMP workaround; nonfatal Yandex RN bridge SoftException в новой архитектуре (accepted R1.4 observation), без переписывания SDK. Любые NOT RUN/NOT OBSERVABLE не превращаются в PASS из-за Jest.

## 15. Remaining SDK limitations

R1.3 limitations сохранены: native show Promise может не завершиться при terminal callback; missing terminal не доказывает закрытие и не лечится таймером; create/load cancellation best effort, максимум2 unresolved loads, permanent native loss требует settlement/process restart. Demo refresh/fill и внутренние ownership/counters не равны production telemetry.

## 16. Git status

Application source95a2a5b запушен; отдельный closure commit содержит только документацию. Прежние untracked release-artifacts сохранены и в closure commit не включаются, кроме этого отчёта. Новые тесты, сборка или аудит для закрытия не запускались. В R1.5 не создавались production AAB, version bump, main merge, release tag, публикация, Shift Calendar/ForestMusic DevTools изменения или R2.

## 17. Verdict

**PHASE R1 — APPROVE WITH CONDITIONS** на application SHA `95a2a5b72c354f08c58716154ba86d7fb2de3e68`.

Production release readiness не объявляется. Phase R1 закрыта; оставшиеся проверки выполняются только в рамках отдельной финальной приёмки.
