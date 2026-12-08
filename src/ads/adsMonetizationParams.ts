/**
 * Central advertising monetization parameters (ForestMusic / Morse Trainer).
 * Tunable for measurement — not permanent business law.
 * G4 Business First: cooldown 60s, session cap 3, launch threshold 3–5,
 * first meaningful session protected, banner retries 30s / 60s / 120s.
 */

/** Wall-clock cooldown between any two interstitial impressions. */
export const INTERSTITIAL_GLOBAL_COOLDOWN_MS = 60_000

/** Maximum interstitial impressions per JS process session. */
export const INTERSTITIAL_MAX_PER_SESSION = 3

/**
 * First completed meaningful training is protected: opportunities require
 * at least this many completed sessions already in history.
 */
export const MIN_MEANINGFUL_SESSIONS_FOR_INTERSTITIAL = 1

/** Inclusive randomized cold-launch threshold bounds. */
export const LAUNCH_THRESHOLD_MIN = 3
export const LAUNCH_THRESHOLD_MAX = 5

/**
 * Delays (ms) after a failed banner load before the next bounded remount.
 * Max three retries after the initial request (four attempts total).
 */
export const BANNER_RETRY_DELAYS_MS = [30_000, 60_000, 120_000] as const

export const BANNER_MAX_AUTO_RETRIES = BANNER_RETRY_DELAYS_MS.length
