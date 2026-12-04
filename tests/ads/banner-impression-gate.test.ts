import { createBannerImpressionGate } from '@/src/ads'

describe('banner impression gate', () => {
	test('dedupes impression per load and allows refresh after new load', () => {
		const gate = createBannerImpressionGate()
		gate.onLoaded(1)
		expect(gate.onImpression(1)).toBe(true)
		expect(gate.onImpression(1)).toBe(false)
		gate.onLoaded(2)
		expect(gate.onImpression(2)).toBe(true)
		expect(gate.onImpression(1)).toBe(false)
	})
})
