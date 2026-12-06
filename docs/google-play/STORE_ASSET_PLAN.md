# Store visual assets plan (G3.1.1)

**Goal:** one reusable Play screenshot system and a feature-graphic brief.  
**Do not** generate the full localized image pack in this phase.  
**Do not** start emulator troubleshooting loops.  
**Do not** change the launcher icon without owner approval.

## 1. Inventory (current)

| Asset | Path / note | Play requirement | Status |
|-------|-------------|------------------|--------|
| Launcher / Expo icon master | `assets/icon_gpt.png` | Listing uses separate 512 | Keep as app icon source |
| Play listing icon candidate | later `release-artifacts/google-play/icon-512.png` | 512×512, 32-bit PNG, ≤1024 KB | **Not generated** |
| Adaptive foreground | `assets/android-icon-foreground.png` | Device adaptive | Keep |
| RuStore product screenshots | `release-artifacts/screenshots/` | Phone screenshots | Raw UI only; not a Play framed pack |
| Feature graphic 1024×500 | later `release-artifacts/google-play/feature-graphic-1024x500.png` | JPEG or 24-bit PNG no alpha | **MISSING** — brief below |

### Icon notes

- Master: `assets/ICON_MASTER.md`, navy `#0A1630`.
- Play listing icon must be a full square, no pre-applied mask, no badges.
- G3.1.1 does not export the 512 listing icon.

## 2. Screenshot scenario (8 slots)

Use one frame template later: caption band + real QA UI. Capture from `com.calculatorplatform.morsecodetrainer.qa` only.

| # | Scene | Real screen | Caption key |
|---|-------|-------------|-------------|
| 1 | Home / continue learning | `HomeScreen` | `01-home` |
| 2 | Step-by-step lesson | `LessonScreen` | `02-lesson` |
| 3 | Koch method | `KochScreen` | `03-koch` |
| 4 | Copy by ear with Farnsworth spacing visible in setup or signal chrome | `ReceiveScreen` / receive setup | `04-receive` |
| 5 | Sending with the on-screen key | `TransmitSessionScreen` | `05-transmit` |
| 6 | Translator | `TranslatorScreen` | `06-translator` |
| 7 | Daily practice | Daily session or daily entry | `07-daily` |
| 8 | Progress | `StatsScreen` | `08-progress` |

**Capture rules for the later pack**

- Switch language inside the QA app. Do not photoshop translated chrome.
- Hide or crop `[DEMO AD]`, consent dialogs, keyboards, and debug chrome.
- First three frames prioritize authentic UI.
- Phone screenshots: JPEG or 24-bit PNG, ForestMusic canonical 1080×1920.

Captions live in `scripts/google-play/captions.json` for all 10 locales.

## 3. Shared visual design system (brief)

| Token | Value | Use |
|-------|-------|-----|
| Brand navy | `#0A1630` | Caption band / icon field (adaptive background) |
| Page bg | `#F4F7F6` | Light store canvas matching splash |
| Caption type | High-contrast light text on navy | One short line |
| Locale work | Translate captions only | One layout |

Owner design approval is required before the full 80-frame batch.

## 4. Feature graphic brief (1024×500)

**File later:** `release-artifacts/google-play/feature-graphic-1024x500.png`  
**Format:** 24-bit PNG **without alpha** or JPEG.  
**Helper:** `scripts/google-play/prepare_feature_graphic.py`  
**This phase:** brief only. Do not generate the final graphic.

### Composition (one language-independent scene)

1. Navy field `#0A1630`, not a stretched app icon.
2. Left/center: telegraph-key motif from the approved icon, plus a short Morse pulse line.
3. Keep focal content in the center safe area.
4. No rankings, awards, store badges, CTAs, or invented claims.
5. Prefer no localized words so one graphic can serve every listing.

## 5. Out of scope

- Emulator capture
- Final PNG/JPEG generation
- App, consent, ads, or production-gate changes
