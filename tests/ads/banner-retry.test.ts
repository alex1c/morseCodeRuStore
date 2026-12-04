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

	test('cancel prevents fire; dispose cancels future schedule', () => {
		const scheduler = createBannerRetryScheduler()
		let fired = false
		scheduler.scheduleAfterFailure(() => {
			fired = true
		})
		scheduler.cancel()
		jest.advanceTimersByTime(30_000)
		expect(fired).toBe(false)

		scheduler.dispose()
		expect(scheduler.scheduleAfterFailure(() => undefined)).toEqual({
			kind: 'cancelled',
		})
	})
})
