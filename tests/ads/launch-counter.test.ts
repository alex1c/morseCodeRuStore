import {
	LAUNCH_THRESHOLD_MAX,
	LAUNCH_THRESHOLD_MIN,
	applyColdLaunchIncrement,
	pickLaunchThreshold,
} from '@/src/ads'

describe('cold launch counter', () => {
	test('bounds are 3–5', () => {
		expect(LAUNCH_THRESHOLD_MIN).toBe(3)
		expect(LAUNCH_THRESHOLD_MAX).toBe(5)
		for (let i = 0; i < 40; i += 1) {
			const value = pickLaunchThreshold(() => i / 40)
			expect(value).toBeGreaterThanOrEqual(3)
			expect(value).toBeLessThanOrEqual(5)
		}
	})

	test('thresholdReached resets count', () => {
		const current = {
			schemaVersion: 1 as const,
			launchCount: 2,
			nextThreshold: 3,
		}
		const result = applyColdLaunchIncrement(current, () => 0)
		expect(result.thresholdReached).toBe(true)
		expect(result.state.launchCount).toBe(0)
	})
})
