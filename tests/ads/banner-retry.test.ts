import {
	BANNER_MAX_AUTO_RETRIES,
	createBannerRetryScheduler,
} from '@/src/ads'
import { BANNER_RETRY_DELAYS_MS } from '@/src/ads/adsMonetizationParams'

describe('banner retry scheduler', () => {
	beforeEach(() => {
		jest.useFakeTimers()
	})
	afterEach(() => {
		jest.useRealTimers()
	})

	test('schedules 30/60/120 then exhausts', () => {
		const scheduler = createBannerRetryScheduler()
		const fires: number[] = []
		expect(BANNER_MAX_AUTO_RETRIES).toBe(3)
		expect([...BANNER_RETRY_DELAYS_MS]).toEqual([30_000, 60_000, 120_000])

		const r1 = scheduler.scheduleAfterFailure((attempt) => fires.push(attempt))
		expect(r1).toEqual({ kind: 'scheduled', attempt: 1, delayMs: 30_000 })
		jest.advanceTimersByTime(30_000)
		expect(fires).toEqual([1])

		const r2 = scheduler.scheduleAfterFailure((attempt) => fires.push(attempt))
		expect(r2).toEqual({ kind: 'scheduled', attempt: 2, delayMs: 60_000 })
		jest.advanceTimersByTime(60_000)

		const r3 = scheduler.scheduleAfterFailure((attempt) => fires.push(attempt))
		expect(r3).toEqual({ kind: 'scheduled', attempt: 3, delayMs: 120_000 })
		jest.advanceTimersByTime(120_000)

		expect(scheduler.scheduleAfterFailure(() => undefined)).toEqual({
			kind: 'exhausted',
		})
		expect(fires).toEqual([1, 2, 3])
		scheduler.dispose()
	})

	test('cancel prevents fire without resetting budget', () => {
		const scheduler = createBannerRetryScheduler()
		let fired = false
		scheduler.scheduleAfterFailure(() => {
			fired = true
		})
		scheduler.cancel()
		jest.advanceTimersByTime(30_000)
		expect(fired).toBe(false)
		expect(scheduler.getAttemptCount()).toBe(1)

		scheduler.dispose()
		expect(scheduler.scheduleAfterFailure(() => undefined)).toEqual({
			kind: 'cancelled',
		})
	})

	test('pause/resume preserves remaining delay across background', () => {
		const scheduler = createBannerRetryScheduler()
		const fires: number[] = []
		scheduler.scheduleAfterFailure((attempt) => fires.push(attempt))
		jest.advanceTimersByTime(10_000)
		scheduler.pause()
		jest.advanceTimersByTime(60_000)
		expect(fires).toEqual([])
		scheduler.resume()
		jest.advanceTimersByTime(19_999)
		expect(fires).toEqual([])
		jest.advanceTimersByTime(1)
		expect(fires).toEqual([1])
		scheduler.dispose()
	})

	test('exhaustion survives cancel (no focus bypass)', () => {
		const scheduler = createBannerRetryScheduler()
		for (let i = 0; i < 3; i += 1) {
			scheduler.scheduleAfterFailure(() => undefined)
			jest.runOnlyPendingTimers()
		}
		scheduler.cancel()
		expect(scheduler.isExhausted()).toBe(true)
		expect(scheduler.scheduleAfterFailure(() => undefined)).toEqual({
			kind: 'exhausted',
		})
		scheduler.dispose()
	})

	test('success resetAttempts restores budget', () => {
		const scheduler = createBannerRetryScheduler()
		scheduler.scheduleAfterFailure(() => undefined)
		jest.runOnlyPendingTimers()
		expect(scheduler.getAttemptCount()).toBe(1)
		scheduler.resetAttempts()
		expect(scheduler.getAttemptCount()).toBe(0)
		const next = scheduler.scheduleAfterFailure(() => undefined)
		expect(next).toEqual({ kind: 'scheduled', attempt: 1, delayMs: 30_000 })
		scheduler.dispose()
	})
})
