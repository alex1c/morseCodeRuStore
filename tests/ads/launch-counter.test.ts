import {
	LAUNCH_THRESHOLD_MAX,
	LAUNCH_THRESHOLD_MIN,
	applyColdLaunchIncrement,
	pickLaunchThreshold,
} from '@/src/ads'

describe('cold launch counter', () => {
	test('bounds are 6–10', () => {
		expect(LAUNCH_THRESHOLD_MIN).toBe(6)
		expect(LAUNCH_THRESHOLD_MAX).toBe(10)
		for (let i = 0; i < 40; i += 1) {
			const value = pickLaunchThreshold(() => i / 40)
			expect(value).toBeGreaterThanOrEqual(6)
			expect(value).toBeLessThanOrEqual(10)
		}
	})

	test('thresholdReached resets count', () => {
		const current = {
			schemaVersion: 1 as const,
			launchCount: 5,
			nextThreshold: 6,
		}
		const result = applyColdLaunchIncrement(current, () => 0)
		expect(result.thresholdReached).toBe(true)
		expect(result.state.launchCount).toBe(0)
	})
})
