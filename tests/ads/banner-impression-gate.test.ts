import { createBannerImpressionGate } from '@/src/ads'

describe('banner impression gate', () => {
	test('loaded(0) → impression accepted; duplicate rejected', () => {
		const gate = createBannerImpressionGate()
		expect(gate.onLoaded(0)).toBe(true)
		expect(gate.onImpression(0)).toBe(true)
		expect(gate.onImpression(0)).toBe(false)
	})

	test('same-instance refresh loaded(0) opens next impression window', () => {
		const gate = createBannerImpressionGate()
		expect(gate.onLoaded(0)).toBe(true)
		expect(gate.onImpression(0)).toBe(true)
		// SDK-managed refresh keeps the same requestKey.
		expect(gate.onLoaded(0)).toBe(true)
		expect(gate.onImpression(0)).toBe(true)
	})

	test('stale loaded from older instance is rejected', () => {
		const gate = createBannerImpressionGate()
		expect(gate.onLoaded(2)).toBe(true)
		expect(gate.onImpression(2)).toBe(true)
		expect(gate.onLoaded(1)).toBe(false)
		expect(gate.getActiveRequestKey()).toBe(2)
	})

	test('stale failed and stale impression from older instance rejected', () => {
		const gate = createBannerImpressionGate()
		expect(gate.onLoaded(2)).toBe(true)
		expect(gate.onFailed(1)).toBe(false)
		expect(gate.onImpression(1)).toBe(false)
		expect(gate.onImpression(2)).toBe(true)
	})

	test('invalidate rejects all subsequent callbacks', () => {
		const gate = createBannerImpressionGate()
		gate.onLoaded(1)
		gate.invalidate('blur')
		expect(gate.onLoaded(2)).toBe(false)
		expect(gate.onImpression(2)).toBe(false)
		gate.reset()
		expect(gate.onLoaded(3)).toBe(true)
	})
})
