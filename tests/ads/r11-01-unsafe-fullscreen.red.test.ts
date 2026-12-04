/**
 * R11-01 regressions — unsafe fullscreen recovery.
 */

import {
	disposeInterstitialStore,
	injectReadyInterstitialForTests,
	isInterstitialShowUnsafe,
	getInterstitialStorePhase,
	presentReadyInterstitial,
	reopenInterstitialStore,
	resetInterstitialNavigationLockForTests,
	resetInterstitialStoreForTests,
	runAfterInterstitial,
} from '@/src/ads'
import type { InterstitialAdLike } from '@/src/ads/interstitialLifecycle'

function makeAd (opts: { autoDismissMs?: number | null } = {}): InterstitialAdLike {
	const ad: InterstitialAdLike = {
		show: async () => {
			queueMicrotask(() => {
				ad.onAdShown?.()
				ad.onAdImpression?.()
			})
			if (opts.autoDismissMs != null) {
				setTimeout(() => ad.onAdDismissed?.(), opts.autoDismissMs)
			}
		},
	}
	return ad
}

describe('R11-01 unsafe fullscreen recovery', () => {
	beforeEach(() => {
		jest.useFakeTimers()
		resetInterstitialStoreForTests()
		resetInterstitialNavigationLockForTests()
	})
	afterEach(() => {
		jest.useRealTimers()
	})

	test('UNSAFE_SECOND_ACTION: second Next Lesson must not navigate while unsafe', async () => {
		const ad = makeAd({ autoDismissMs: null })
		injectReadyInterstitialForTests(ad)
		let navigations = 0

		const first = runAfterInterstitial(
			async () =>
				presentReadyInterstitial({
					isOpportunityLive: () => true,
					terminalTimeoutMs: 100,
				}),
			'result_next_lesson',
			() => {
				navigations += 1
			},
		)
		await jest.advanceTimersByTimeAsync(150)
		await first
		expect(isInterstitialShowUnsafe()).toBe(true)
		expect(navigations).toBe(0)

		await runAfterInterstitial(
			async () =>
				presentReadyInterstitial({
					isOpportunityLive: () => true,
					terminalTimeoutMs: 100,
				}),
			'result_next_lesson',
			() => {
				navigations += 1
			},
		)
		expect(navigations).toBe(0)
	})

	test('LATE_DISMISS: late terminal recovers unsafe for matching show instance', async () => {
		const ad = makeAd({ autoDismissMs: null })
		injectReadyInterstitialForTests(ad)
		const present = presentReadyInterstitial({
			isOpportunityLive: () => true,
			terminalTimeoutMs: 100,
		})
		await jest.advanceTimersByTimeAsync(150)
		const timedOut = await present
		expect(timedOut.kind).toBe('fullscreen_unknown')
		expect(isInterstitialShowUnsafe()).toBe(true)

		ad.onAdDismissed?.()
		expect(isInterstitialShowUnsafe()).toBe(false)
		expect(getInterstitialStorePhase()).not.toBe('unsafe')
	})

	test('dispose+reopen leaves unsafe intact until terminal recovery', async () => {
		const ad = makeAd({ autoDismissMs: null })
		injectReadyInterstitialForTests(ad)
		const p = presentReadyInterstitial({
			isOpportunityLive: () => true,
			terminalTimeoutMs: 50,
		})
		await jest.advanceTimersByTimeAsync(60)
		await p
		expect(isInterstitialShowUnsafe()).toBe(true)

		disposeInterstitialStore()
		reopenInterstitialStore()
		expect(isInterstitialShowUnsafe()).toBe(true)
	})
})
