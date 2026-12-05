# Reuse matrix — Morse ↔ ForestMusic DevTools ↔ Shift Calendar

## Решение Phase R1, 05.12.2026

Phase R1 закрыта **APPROVE WITH CONDITIONS** на application SHA `95a2a5b72c354f08c58716154ba86d7fb2de3e68`. Проверенные универсальные решения подлежат переносу в ForestMusic DevTools отдельной задачей:

- Event-driven terminal settlement; watchdog до native show; fullscreen ownership до matching terminal, без ожидания успешного show Promise и без ложного закрытия по таймеру.
- Preload-first и route-bound opportunities, отмена устаревших переходов, защита навигации от повторного вызова.
- Неизменяемый владелец banner mount, retry episode на placement/runtime, ограниченный бюджет30/60/120 и пауза в фоне.
- Повторно используемый loader, single-flight create и ограниченное число unresolved loads с cancellation/generation guards.
- Fail-closed runtime identity, strict build validation, разделение QA/production analytics и рекламы, consent-before-init.

Переносятся решения с сохранением границ доказательств: automated checks и выполненная OPPO QA не доказывают все внутренние native counters/failure cases. Условия финальной приёмки и SDK limitations остаются обязательными. Дефекты отсутствующего terminal callback или native disposal не объявлены устранёнными. Учебная навигация и Morse-specific timing не являются универсальным стандартом для копирования.

Сам перенос в DevTools здесь не выполнен; Shift Calendar не изменён. Матрица ниже сохраняется как историческое сравнение R1.1.

| Capability | DevTools 1.5.8 | Calendar @1163356 | Morse R1.1 | Notes |
|------------|----------------|-------------------|------------|-------|
| Manual Yandex init | Yes | Yes | Yes | Keep |
| Consent before init | Yes | Yes | Yes | Keep |
| Sticky banner | Yes | Yes | Yes | Focus-owned native view in Morse |
| Banner retry 30/60/120 | Yes | Partial | Yes + session budget + BG pause | Morse improved |
| Impression generation | Partial | Stale risk | Generation-owned gate | Morse fixed |
| Interstitial preload-first | Recommended | Incomplete (nav lock) | **Implemented** | Do not copy calendar lock |
| Route-bound opportunity | Recommended | Weak | **Implemented** | |
| Playback / output protect | N/A | N/A | Token-based | Morse-specific |
| analyticsAllowed gate | Expected | Verify | **Applied** | |
| Production identity fail-closed | Expected | Soft spots | Strict validator | |
| PowerShell fail-fast QA | Expected | Verify | Fixed | |

Calendar may still inherit: nav-lock across load, stale opportunities, banner blur keep-alive, analyticsAllowed soft apply, soft production identity. Do not port those patterns.
