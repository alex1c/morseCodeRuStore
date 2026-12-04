# Advertising placement matrix — Phase R1.1

Verified against Screen `footer={<BannerAdSlot …/>}` on normal render paths (including Settings and SymbolDetail).

| Screen | Banner | Interstitial | Protected | Notes |
|--------|--------|--------------|-----------|-------|
| Onboarding | NO | NO | Yes | |
| Home | YES `home` | launch_threshold on calm exits | No | |
| Course | YES `course` | NO | No | |
| Learning | YES `learning` | NO | Soft (playback token) | |
| Stats | YES `stats` | NO | No | |
| Translator | YES `translator` | NO | Soft / keyboard / playback | |
| Reference | YES `reference` | NO | Soft / playback | |
| Settings | YES `settings` | NO | Soft during backup | **normal path footer** |
| Errors | YES `errors` | NO | No | |
| SymbolDetail | YES `symbol_detail` | NO | Soft playback | **normal path footer** |
| Receive setup | YES `receive_setup` | NO | Soft | |
| Transmit setup | YES `transmit_setup` | NO | Soft | |
| LessonResult | YES `lesson_result` | next/retry/home | Soft | |
| ReceiveResult | YES `receive_result` | retry/mode/home | Soft | |
| TransmitResult | YES `transmit_result` | retry/mode/home | Soft | |
| DailyResult | YES `daily_result` | daily_result_continue | Soft | |
| Lesson | NO | NO | **Yes** training | |
| ReceiveSession | NO | NO | **Yes** | |
| TransmitSession | NO | NO | **Yes** + key-hold token | |
| QuickPractice / Weak / Pair launch | NO | NO | Soft launch | |

IDs: banner `R-M-20020170-1`, interstitial `R-M-20020170-4`, rewarded disabled.
