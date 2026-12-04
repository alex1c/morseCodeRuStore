/**
 * Central advertising monetization parameters (ForestMusic / Morse Trainer).
 * Tunable for measurement — not permanent business law.
 * Phase R1: cooldown 90s, session cap 3, launch threshold 6–10,
 * banner retries 30s / 60s / 120s (Yandex sticky-banner guidance).
 */

/** Wall-clock cooldown between any two interstitial impressions. */
export const INTERSTITIAL_GLOBAL_COOLDOWN_MS = 90_000

/** Maximum interstitial impressions per JS process session. */
export const INTERSTITIAL_MAX_PER_SESSION = 3

/**
 * First completed meaningful training is protected: opportunities require
 * at least this many completed sessions already in history.
 */
export const MIN_MEANINGFUL_SESSIONS_FOR_INTERSTITIAL = 2

/** Inclusive randomized cold-launch threshold bounds. */
export const LAUNCH_THRESHOLD_MIN = 6
export const LAUNCH_THRESHOLD_MAX = 10

/**
 * Delays (ms) after a failed banner load before the next bounded remount.
 * Max three retries after the initial request (four attempts total).
 */
export const BANNER_RETRY_DELAYS_MS = [30_000, 60_000, 120_000] as const

export const BANNER_MAX_AUTO_RETRIES = BANNER_RETRY_DELAYS_MS.length
