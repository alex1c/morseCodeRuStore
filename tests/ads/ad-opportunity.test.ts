import {
	cancelAdOpportunity,
	cancelActiveAdOpportunity,
	createAdOpportunity,
	isAdOpportunityLive,
	resetAdOpportunityForTests,
} from '@/src/ads'

describe('route-bound ad opportunity', () => {
	beforeEach(() => {
		resetAdOpportunityForTests()
	})

	test('returning to same route name does not revive cancelled opportunity', () => {
		const first = createAdOpportunity({
			trigger: 'result_home',
			routeKey: 'Home-abc',
		})
		cancelAdOpportunity(first, 'route_blur')
		expect(isAdOpportunityLive(first)).toBe(false)

		const second = createAdOpportunity({
			trigger: 'result_home',
			routeKey: 'Home-def',
		})
		expect(isAdOpportunityLive(first)).toBe(false)
		expect(isAdOpportunityLive(second)).toBe(true)
		expect(second.id).not.toBe(first.id)
	})

	test('cancelActive clears current opportunity', () => {
		const op = createAdOpportunity({
			trigger: 'result_retry',
			routeKey: 'r1',
		})
		cancelActiveAdOpportunity('hardware_back')
		expect(isAdOpportunityLive(op)).toBe(false)
	})
})
