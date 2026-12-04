/**
 * Bounded banner auto-retry after onAdFailedToLoad.
 *
 * Yandex sticky-banner docs strongly discourage unrestricted reload from
 * onAdFailedToLoad; limited retries are allowed to avoid request storms:
 * https://ads.yandex.com/helpcenter/en/dev/react-native/adaptive-sticky-banner
 *
 * Schedule: 30s → 60s → 120s after each failure (max 3 retries).
 * Cancelled on blur, unmount, background, success, or ads ineligibility.
 */

import {
	BANNER_MAX_AUTO_RETRIES,
	BANNER_RETRY_DELAYS_MS,
} from './adsMonetizationParams'

export type BannerRetryScheduleResult =
	| { kind: 'scheduled'; attempt: number; delayMs: number }
	| { kind: 'exhausted' }
	| { kind: 'cancelled' }

export type BannerRetryScheduler = {
	/** Record a failure and schedule the next remount if attempts remain. */
	scheduleAfterFailure: (
		onFire: (attempt: number) => void,
	) => BannerRetryScheduleResult
	/** Cancel pending timer (blur / unmount / background / success). */
	cancel: () => void
	/** Reset attempt counter (e.g. successful load). */
	resetAttempts: () => void
	getAttemptCount: () => number
	hasPending: () => boolean
	dispose: () => void
}

export function createBannerRetryScheduler (
	delaysMs: readonly number[] = BANNER_RETRY_DELAYS_MS,
): BannerRetryScheduler {
	let attemptCount = 0
	let timer: ReturnType<typeof setTimeout> | null = null
	let disposed = false

	const clearTimer = () => {
		if (timer != null) {
			clearTimeout(timer)
			timer = null
		}
	}

	return {
		scheduleAfterFailure (onFire) {
			if (disposed) {
				return { kind: 'cancelled' }
			}
			clearTimer()
			if (attemptCount >= delaysMs.length || attemptCount >= BANNER_MAX_AUTO_RETRIES) {
				return { kind: 'exhausted' }
			}
			const delayMs = delaysMs[attemptCount] ?? delaysMs[delaysMs.length - 1]
			const attempt = attemptCount + 1
			attemptCount = attempt
			timer = setTimeout(() => {
				timer = null
				if (disposed) {
					return
				}
				onFire(attempt)
			}, delayMs)
			return { kind: 'scheduled', attempt, delayMs }
		},

		cancel () {
			clearTimer()
		},

		resetAttempts () {
			clearTimer()
			attemptCount = 0
		},

		getAttemptCount: () => attemptCount,
		hasPending: () => timer != null,

		dispose () {
			disposed = true
			clearTimer()
		},
	}
}
