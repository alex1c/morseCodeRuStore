/**
 * Bounded banner auto-retry after onAdFailedToLoad.
 *
 * Schedule: 30s → 60s → 120s after each failure (max 3 retries).
 *
 * Lifetime budget: per placement within the current JS runtime
 * session. Successful load resets the budget. Blur/focus/keyboard remount
 * must NOT reset attempts (prevents budget bypass via rapid navigation).
 *
 * Background: pause the running timer and resume remaining delay on
 * foreground — never fire requests while backgrounded.
 *
 * https://ads.yandex.com/helpcenter/en/dev/react-native/adaptive-sticky-banner
 */

import {
	BANNER_MAX_AUTO_RETRIES,
	BANNER_RETRY_DELAYS_MS,
} from './adsMonetizationParams'

export type BannerRetryScheduleResult =
	| { kind: 'scheduled'; attempt: number; delayMs: number }
	| { kind: 'exhausted' }
	| { kind: 'cancelled' }
	| { kind: 'paused' }

export type BannerRetryScheduler = {
	/** Record a failure and schedule the next remount if attempts remain. */
	scheduleAfterFailure: (
		onFire: (attempt: number) => void,
	) => BannerRetryScheduleResult
	/** Cancel pending timer without resetting attempt budget. */
	cancel: () => void
	/** Pause remaining delay (app background). */
	pause: () => void
	/** Resume remaining delay after foreground (if a pause was active). */
	resume: (onFire?: (attempt: number) => void) => BannerRetryScheduleResult | null
	/**
	 * Reset attempt counter after a successful load OR a brand-new ads
	 * runtime. Do NOT call on blur/focus alone.
	 */
	resetAttempts: () => void
	hasFailure: () => boolean
	getAttemptCount: () => number
	hasPending: () => boolean
	isExhausted: () => boolean
	dispose: () => void
}

type Pending = {
	attempt: number
	delayMs: number
	remainingMs: number
	startedAt: number
	onFire: (attempt: number) => void
}

export function createBannerRetryScheduler (
	delaysMs: readonly number[] = BANNER_RETRY_DELAYS_MS,
): BannerRetryScheduler {
	let attemptCount = 0
	let timer: ReturnType<typeof setTimeout> | null = null
	let disposed = false
	let pending: Pending | null = null
	let paused = false
	let failureEpisode = false

	const clearTimer = () => {
		if (timer != null) {
			clearTimeout(timer)
			timer = null
		}
	}

	const armTimer = (entry: Pending) => {
		clearTimer()
		pending = {
			...entry,
			startedAt: Date.now(),
			remainingMs: entry.remainingMs,
		}
		paused = false
		timer = setTimeout(() => {
			timer = null
			const fired = pending
			pending = null
			if (disposed || !fired) {
				return
			}
			fired.onFire(fired.attempt)
		}, entry.remainingMs)
	}

	return {
		scheduleAfterFailure (onFire) {
			failureEpisode = true
			if (disposed) {
				return { kind: 'cancelled' }
			}
			clearTimer()
			pending = null
			paused = false
			if (
				attemptCount >= delaysMs.length ||
				attemptCount >= BANNER_MAX_AUTO_RETRIES
			) {
				return { kind: 'exhausted' }
			}
			const delayMs =
				delaysMs[attemptCount] ?? delaysMs[delaysMs.length - 1]
			const attempt = attemptCount + 1
			attemptCount = attempt
			armTimer({
				attempt,
				delayMs,
				remainingMs: delayMs,
				startedAt: Date.now(),
				onFire,
			})
			return { kind: 'scheduled', attempt, delayMs }
		},

		cancel () {
			clearTimer()
			pending = null
			paused = false
		},

		pause () {
			if (disposed || paused || pending == null) {
				return
			}
			if (timer != null) {
				const elapsed = Date.now() - pending.startedAt
				pending.remainingMs = Math.max(
					0,
					pending.remainingMs - elapsed,
				)
			}
			clearTimer()
			paused = true
		},

		resume (onFire) {
			if (pending && onFire) pending.onFire = onFire
			if (disposed || !paused || pending == null) {
				return null
			}
			paused = false
			armTimer(pending)
			return {
				kind: 'scheduled',
				attempt: pending.attempt,
				delayMs: pending.remainingMs,
			}
		},

		resetAttempts () {
			clearTimer()
			pending = null
			paused = false
			attemptCount = 0
			failureEpisode = false
		},

		hasFailure: () => failureEpisode,
		getAttemptCount: () => attemptCount,
		hasPending: () => timer != null || (paused && pending != null),
		isExhausted: () =>
			attemptCount >= delaysMs.length ||
			attemptCount >= BANNER_MAX_AUTO_RETRIES,

		dispose () {
			disposed = true
			clearTimer()
			pending = null
			paused = false
		},
	}
}

// Process/runtime lifetime; detach pauses the timer but never resets the episode.
const placementRetries = new Map<string, BannerRetryScheduler>()
export function getBannerPlacementRetryScheduler (placement: string): BannerRetryScheduler {
	let scheduler = placementRetries.get(placement)
	if (!scheduler) {
		scheduler = createBannerRetryScheduler()
		placementRetries.set(placement, scheduler)
	}
	return scheduler
}
export function resetBannerPlacementRetriesForTests (): void {
	for (const scheduler of placementRetries.values()) scheduler.dispose()
	placementRetries.clear()
}
