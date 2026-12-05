# DevTools feedback - R1.3 / Phase R1 closure

## Решение 05.12.2026

Phase R1 закрыта **APPROVE WITH CONDITIONS** на application SHA `95a2a5b72c354f08c58716154ba86d7fb2de3e68`. Проверенные универсальные решения из `reuse-matrix-r1.md` подлежат переносу в ForestMusic DevTools отдельной задачей. Перенос должен сохранить SDK limitations и сопровождаться приёмкой в целевом приложении. Это решение заменяет статус proposal для проверенных решений; не превращает оставшиеся NOT RUN/NOT OBSERVABLE в физический PASS. Фактический перенос в рамках закрытия не выполнялся.

## Историческое заключение R1.3

Neither DevTools nor Shift Calendar was modified.

Confirmed installed Android RN Yandex 8.7.0 contract: successful showAd does not resolve its Promise. Terminal handling must be event-driven, with watchdog before invocation. Fullscreen ownership starts at invocation and survives provider remount/consent/background until matching terminal. Show Promise resolution and onAdShown are not impressions.

Reusable candidates after physical QA: immutable banner mount owners, placement/runtime retry episodes, one reused loader with bounded unresolved work, true TypeScript runtime identity execution and a mandatory strict gate in the documented build workflow. Do not publish these as a device-verified standard yet.

Calendar reference: 11633569246c7a3aba15744d8a9794df877d1841. The previously reviewed presentInterstitialWithLifecycle starts show without awaiting its resolution before attaching the independent terminal wait; it is not the same R1.2 sequential-await regression. Calendar's route cancellation/provider ownership and missing-terminal recovery remain VERIFY items. No full Calendar audit or claims of closure are made here.
