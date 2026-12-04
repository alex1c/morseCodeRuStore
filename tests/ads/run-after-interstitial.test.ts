import {
	resetInterstitialNavigationLockForTests,
	runAfterInterstitial,
} from '@/src/ads'

describe('runAfterInterstitial', () => {
	beforeEach(() => {
		resetInterstitialNavigationLockForTests()
	})

	test('continues exactly once even when ad fails', async () => {
		let navigations = 0
		await runAfterInterstitial(
			async () => {
				throw new Error('ad boom')
			},
			'result_home',
			() => {
				navigations += 1
			},
		)
		expect(navigations).toBe(1)
	})

	test('blocks concurrent double tap', async () => {
		let navigations = 0
		let release!: () => void
		const gate = new Promise<void>((resolve) => {
			release = resolve
		})
		const first = runAfterInterstitial(
			async () => {
				await gate
				return true
			},
			'result_home',
			() => {
				navigations += 1
			},
		)
		const second = runAfterInterstitial(
			async () => true,
			'result_retry',
			() => {
				navigations += 1
			},
		)
		release()
		await Promise.all([first, second])
		expect(navigations).toBe(1)
	})
})
