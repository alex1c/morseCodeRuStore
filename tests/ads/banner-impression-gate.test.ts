import { createBannerImpressionGate } from '@/src/ads'

describe('banner impression gate (owner tokens)', () => {
	test('loaded → impression accepted; duplicate rejected', () => {
		const gate = createBannerImpressionGate()
		const owner = gate.createOwner(0)
		expect(gate.onLoaded(owner)).toBe(true)
		expect(gate.onImpression(owner)).toBe(true)
		expect(gate.onImpression(owner)).toBe(false)
	})

	test('same-instance refresh reopens impression window', () => {
		const gate = createBannerImpressionGate()
		const owner = gate.createOwner(0)
		expect(gate.onLoaded(owner)).toBe(true)
		expect(gate.onImpression(owner)).toBe(true)
		expect(gate.onLoaded(owner)).toBe(true)
		expect(gate.onImpression(owner)).toBe(true)
	})

	test('stale owner after reset cannot reclaim', () => {
		const gate = createBannerImpressionGate()
		const oldOwner = gate.createOwner(1)
		expect(gate.onLoaded(oldOwner)).toBe(true)
		gate.reset()
		const newOwner = gate.createOwner(2)
		expect(gate.onLoaded(oldOwner)).toBe(false)
		expect(gate.onLoaded(newOwner)).toBe(true)
		expect(gate.onImpression(oldOwner)).toBe(false)
		expect(gate.onFailed(oldOwner)).toBe(false)
	})

	test('STALE_DURING_NEW_REQUEST: old loaded between reset and new loaded rejected', () => {
		const gate = createBannerImpressionGate()
		const oldOwner = gate.createOwner(1)
		gate.onLoaded(oldOwner)
		gate.reset()
		expect(gate.onLoaded(oldOwner)).toBe(false)
		const fresh = gate.createOwner(1)
		expect(gate.onLoaded(fresh)).toBe(true)
	})

	test('older instance rejected after newer owner', () => {
		const gate = createBannerImpressionGate()
		const a = gate.createOwner(1)
		const b = gate.createOwner(2)
		expect(gate.onLoaded(b)).toBe(true)
		expect(gate.onLoaded(a)).toBe(false)
		expect(gate.onImpression(a)).toBe(false)
	})
})
