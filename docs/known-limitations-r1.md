# Known limitations — Phase R1.1

## Confirmed / documented

- No physical device QA executed in this coding phase. Native Yandex 8.7.0 fullscreen terminal callbacks and sticky refresh must be verified on device.
- Missing terminal callback recovery marks the interstitial store **unsafe** and blocks further shows; it does **not** auto-dismiss a native fullscreen or safely resume product UX under an open ad.
- Mock native bridge in Jest is not proof of physical SDK behavior.
- Standalone QA APK script is fail-fast; artifact not produced in R1.1.
- AppMetrica/РСЯ post-release comparison pending owner dashboards after publish.
- Google Play ad units / regional policy not configured.
- Expo package drift (11 packages behind `expo install --check`) and 2 extraneous packages (`@img/sharp-wasm32`, `tslib`) are **baseline environment** issues — not updated in R1.1.
- Course alphabet coverage gaps unchanged (R2).

## Banner request semantics

App-level `BANNER_REQUESTED` counts stickySize / remount requests. SDK-managed same-instance refreshes are not separately counted as app requests.
