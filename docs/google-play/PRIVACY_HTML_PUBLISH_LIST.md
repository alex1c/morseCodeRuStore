# Privacy HTML publication list — forest-music.ru (G3.1.1)

This is a publication inventory. G3.1.1 does **not** deploy the landing site
and does **not** change the in-app privacy URL.

## Canonical URLs expected by the app

| Use | URL | Live status on 2026-12-06 |
|-----|-----|---------------------------|
| EN / default in-app and store URL | `https://forest-music.ru/privacy/morse-trainer` | 404 |
| RU in-app link (`PRIVACY_POLICY_URL` + `/ru.html`) | `https://forest-music.ru/privacy/morse-trainer/ru.html` | not published |
| Playbook directory form | `https://forest-music.ru/privacy/morse-trainer/` | 404 |

The current app constant stays `https://forest-music.ru/privacy/morse-trainer`.
A later landing deploy must make that exact URL resolve. Prefer a directory
that also serves `/` and `/index.html`, without changing the app in this phase.

## Source files in this repository

| File | Language | Notes |
|------|----------|-------|
| `docs/privacy/morse-trainer-en.html` | EN | G2.4.1 draft. No ForestMusic chrome, canonical, or `privacy.css`. |
| `docs/privacy/morse-trainer-ru.html` | RU | G2.4.1 draft. Same structural gap. |
| `release-artifacts/privacy/morse-trainer.html` | older RuStore draft | Do not publish this older page as the Play policy. |
| `docs/privacy-data-map.md` | audit source | Keep disclosures aligned with the live app. |
| `docs/google-play-privacy-compliance.md` | Play checklist | Consent policy is still under legal review. |

## Target files in ForestMusicLanding

Follow `alex1c/ForestMusicLanding` `public/privacy/README.md`.

| Landing path | Public URL | Action |
|--------------|------------|--------|
| `public/privacy/morse-trainer/index.html` | `/privacy/morse-trainer/` | Create EN policy from the audited G2.4.1 draft, restyled to Hexonica / Shift Calendar chrome |
| `public/privacy/morse-trainer/ru.html` | `/privacy/morse-trainer/ru.html` | Create RU policy with the same chrome |
| `public/privacy/index.html` | `/privacy/` | Add a Morse Trainer card |
| `public/privacy/privacy.css` | shared | Reuse; do not invent a second stylesheet |

Required landing chrome, copied from live Shift Calendar / Hexonica pages:

- `<link rel="canonical">` and `hreflang` EN/RU/`x-default`
- ForestMusic header/footer
- `/privacy/privacy.css`
- truthful SDK, consent, deletion, and contact sections

## Related public files

| File | Live status on 2026-12-06 | Owner action |
|------|---------------------------|--------------|
| `https://forest-music.ru/app-ads.txt` | 200, includes `yandex.com, 330008077, DIRECT` | Confirm this is the developer website used in the Play listing |
| `https://www.forest-music.ru/app-ads.txt` | 200, same Yandex DIRECT line | Confirm host used in Console |
| `https://forest-music.ru/.well-known/app-ads.txt` | 404 | Publish only if the chosen host convention requires it |

## Deploy sequence (owner, later)

1. Restyle EN/RU HTML in `ForestMusicLanding`. Do not invent new collection claims.
2. `npm ci`, `npm run typecheck`, `npm run lint`, `npm run build`. Confirm `dist/privacy/morse-trainer/`.
3. Commit/push landing `main`.
4. Run the manual Timeweb workflow and confirm HTTP 200 for the exact in-app URLs.
5. Only then paste the live privacy URL into Play Console.

## Blockers for publication

- Current source HTML is not landing-ready.
- Live EN/RU privacy URLs still return 404.
- Legal consent research is still in progress; policy text must stay aligned with the frozen consent implementation until that review closes.
