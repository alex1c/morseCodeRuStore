/**
 * R11-03 — cancelled opportunity must not continue; final eligibility before show.
 */

import {
	cancelAdOpportunity,
	createAdOpportunity,
	createAdsSessionState,
	evaluateInterstitialEligibility,
	injectReadyInterstitialForTests,
	isAdOpportunityLive,
	presentReadyInterstitial,
	resetAdOpportunityForTests,
	resetInterstitialNavigationLockForTests,
	resetInterstitialStoreForTests,
	resetPlaybackProtectionForTests,
	acquirePlaybackProtection,
	runAfterInterstitial,
	ADS_ELIGIBILITY_REASONS,
} from '@/src/ads'
import type { InterstitialAdLike } from '@/src/ads/interstitialLifecycle'
import {
	applyOptionalSdkPermissionsSync,
	resetOptionalSdkSyncForTests,
} from '@/src/privacy/optional-sdk-sync'

function makeAd (): InterstitialAdLike {
	const ad: InterstitialAdLike = {
		show: async () => {
			queueMicrotask(() => {
				ad.onAdShown?.()
				ad.onAdImpression?.()
				ad.onAdDismissed?.()
			})
		},
	}
	return ad
}

describe('R11-03 stale continuation + final eligibility', () => {
	beforeEach(() => {
		jest.useFakeTimers()
		resetInterstitialStoreForTests()
		resetAdOpportunityForTests()
		resetInterstitialNavigationLockForTests()
		resetPlaybackProtectionForTests()
		resetOptionalSdkSyncForTests()
		applyOptionalSdkPermissionsSync({
			adsAllowed: true,
			analyticsAllowed: false,
			yandexUserConsent: false,
		})
	})
	afterEach(() => {
		jest.useRealTimers()
		resetPlaybackProtectionForTests()
		resetOptionalSdkSyncForTests()
	})

	test('CANCELLED_CONTINUATION: cancelled opportunity → zero navigation', async () => {
		let navigations = 0
		const opportunity = createAdOpportunity({
			trigger: 'result_home',
			routeKey: 'result-1',
		})
		let release!: () => void
		const gate = new Promise<void>((resolve) => {
			release = resolve
		})
		const run = runAfterInterstitial(
			async () => {
				await gate
				cancelAdOpportunity(opportunity, 'route_blur')
				return { shown: false, continuation: 'safe' as const }
			},
			'result_home',
			() => {
				navigations += 1
			},
			{ opportunity },
		)
		release()
		await run
		expect(navigations).toBe(0)
		expect(isAdOpportunityLive(opportunity)).toBe(false)
	})

	test('FINAL_ELIGIBILITY_RECHECK: training active before show blocks native show', async () => {
		let showCalled = 0
		const wrapped: InterstitialAdLike = {
			show: async () => {
				showCalled += 1
			},
		}
		injectReadyInterstitialForTests(wrapped)

		const result = await presentReadyInterstitial({
			isOpportunityLive: () => true,
			finalEligibility: () => {
				const live = {
					...createAdsSessionState({ isFirstLaunchSession: false }),
					meaningfulSessionCount: 5,
					isTrainingActive: true,
				}
				const decision = evaluateInterstitialEligibility(
					live,
					'result_home',
					Date.now(),
					{ adsAllowed: true, sdkReady: true },
				)
				if (!decision.allowed) {
					return { allowed: false, reason: decision.reason }
				}
				return { allowed: true }
			},
			terminalTimeoutMs: 1000,
		})
		expect(result.kind).toBe('not_shown')
		if (result.kind === 'not_shown') {
			expect(result.reason).toBe(ADS_ELIGIBILITY_REASONS.TRAINING_ACTIVE)
		}
		expect(showCalled).toBe(0)
	})

	test('protection acquired during async prep blocks show', async () => {
		const ad = makeAd()
		injectReadyInterstitialForTests(ad)
		const releases: (() => void)[] = []
		const result = await presentReadyInterstitial({
			isOpportunityLive: () => true,
			finalEligibility: () => {
				releases.push(acquirePlaybackProtection())
				const decision = evaluateInterstitialEligibility(
					{
						...createAdsSessionState({ isFirstLaunchSession: false }),
						meaningfulSessionCount: 5,
						isAudioActive: false,
					},
					'result_home',
					Date.now(),
					{ adsAllowed: true, sdkReady: true },
				)
				if (!decision.allowed) {
					return { allowed: false, reason: decision.reason }
				}
				return { allowed: true }
			},
			terminalTimeoutMs: 1000,
		})
		expect(result.kind).toBe('not_shown')
		if (result.kind === 'not_shown') {
			expect(result.reason).toBe(ADS_ELIGIBILITY_REASONS.AUDIO_ACTIVE)
		}
		for (const release of releases) {
			release()
		}
	})
})

