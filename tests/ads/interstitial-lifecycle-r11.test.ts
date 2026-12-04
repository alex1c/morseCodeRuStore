/**
 * Phase R1.1 integration regressions for preload-first interstitial + opportunity.
 */

import {
	cancelAdOpportunity,
	createAdOpportunity,
	injectReadyInterstitialForTests,
	isInterstitialNavigationLockedForTests,
	isInterstitialReady,
	isInterstitialShowUnsafe,
	isPlaybackProtected,
	acquirePlaybackProtection,
	preloadInterstitialAd,
	presentReadyInterstitial,
	resetAdOpportunityForTests,
	resetInterstitialNavigationLockForTests,
	resetInterstitialStoreForTests,
	resetPlaybackProtectionForTests,
	runAfterInterstitial,
	tryShowInterstitial,
	createAdsSessionState,
	markInterstitialShown,
	ADS_ELIGIBILITY_REASONS,
} from '@/src/ads'
import { setAppVariantForTests } from '@/src/config/app-identity'
import type { InterstitialAdLike } from '@/src/ads/interstitialLifecycle'
import {
	applyOptionalSdkPermissionsSync,
	resetOptionalSdkSyncForTests,
} from '@/src/privacy/optional-sdk-sync'

function makeReadyAd (options: {
	failShow?: boolean
	autoDismissMs?: number | null
	autoFailMs?: number | null
} = {}): InterstitialAdLike {
	const ad: InterstitialAdLike = {
		show: async () => {
			if (options.failShow) {
				throw new Error('show rejected')
			}
			queueMicrotask(() => {
				ad.onAdShown?.()
				ad.onAdImpression?.()
			})
			if (options.autoDismissMs != null) {
				setTimeout(() => {
					ad.onAdDismissed?.()
				}, options.autoDismissMs)
			}
			if (options.autoFailMs != null) {
				setTimeout(() => {
					ad.onAdFailedToShow?.(new Error('failed_to_show'))
				}, options.autoFailMs)
			}
		},
	}
	return ad
}

function eligibleState () {
	return createAdsSessionState({
		now: 1_000_000,
		isFirstLaunchSession: false,
	})
}

describe('R1.1 interstitial lifecycle', () => {
	beforeEach(() => {
		jest.useFakeTimers()
		resetInterstitialStoreForTests()
		resetAdOpportunityForTests()
		resetInterstitialNavigationLockForTests()
		resetPlaybackProtectionForTests()
		resetOptionalSdkSyncForTests()
		applyOptionalSdkPermissionsSync({
			adsAllowed: true,
			analyticsAllowed: true,
			yandexUserConsent: false,
		})
		setAppVariantForTests('development')
	})

	afterEach(() => {
		jest.useRealTimers()
		setAppVariantForTests(null)
		resetPlaybackProtectionForTests()
		resetOptionalSdkSyncForTests()
	})

	test('not-ready ad continues navigation immediately (no network wait)', async () => {
		const state = {
			...eligibleState(),
			meaningfulSessionCount: 5,
		}
		let navigations = 0
		const started = Date.now()
		await runAfterInterstitial(
			async () => {
				const { result } = await tryShowInterstitial(
					state,
					'result_home',
					{ sdkReady: true, kickPreloadOnMiss: false },
				)
				return result.shown
			},
			'result_home',
			() => {
				navigations += 1
			},
		)
		expect(navigations).toBe(1)
		expect(Date.now() - started).toBeLessThan(50)
		expect(isInterstitialNavigationLockedForTests()).toBe(false)
	})

	test('ready ad shows then continues after dismiss', async () => {
		const ad = makeReadyAd({ autoDismissMs: 20 })
		injectReadyInterstitialForTests(ad)
		expect(isInterstitialReady()).toBe(true)

		const opportunity = createAdOpportunity({
			trigger: 'result_next_lesson',
			routeKey: 'result-1',
		})
		const presentPromise = presentReadyInterstitial({
			isOpportunityLive: () => !opportunity.cancelled,
			trigger: 'result_next_lesson',
			terminalTimeoutMs: 5_000,
		})
		await jest.advanceTimersByTimeAsync(25)
		const present = await presentPromise
		expect(present.kind).toBe('shown')
		if (present.kind === 'shown') {
			expect(present.dismissed).toBe(true)
			expect(present.missingTerminal).toBe(false)
		}
	})

	test('show rejection does not block continuation', async () => {
		const ad = makeReadyAd({ failShow: true })
		injectReadyInterstitialForTests(ad)
		let navigations = 0
		await runAfterInterstitial(
			async () => {
				const result = await presentReadyInterstitial({
					isOpportunityLive: () => true,
					terminalTimeoutMs: 1_000,
				})
				return {
					shown: result.kind === 'shown',
					missingTerminal:
						result.kind === 'shown'
							? result.missingTerminal
							: false,
				}
			},
			'result_home',
			() => {
				navigations += 1
			},
		)
		expect(navigations).toBe(1)
		expect(isInterstitialNavigationLockedForTests()).toBe(false)
	})

	test('missing terminal callback does not continue under open ad', async () => {
		const ad = makeReadyAd({ autoDismissMs: null })
		injectReadyInterstitialForTests(ad)
		let navigations = 0
		const run = runAfterInterstitial(
			async () => {
				const result = await presentReadyInterstitial({
					isOpportunityLive: () => true,
					terminalTimeoutMs: 100,
				})
				return {
					shown: result.kind === 'shown',
					missingTerminal:
						result.kind === 'shown'
							? result.missingTerminal
							: false,
				}
			},
			'result_next_lesson',
			() => {
				navigations += 1
			},
		)
		await jest.advanceTimersByTimeAsync(150)
		await run
		expect(navigations).toBe(0)
		expect(isInterstitialShowUnsafe()).toBe(true)
		expect(isInterstitialNavigationLockedForTests()).toBe(false)
	})

	test('duplicate dismiss does not double-navigate', async () => {
		const ad = makeReadyAd({ autoDismissMs: 10 })
		injectReadyInterstitialForTests(ad)
		let navigations = 0
		const run = runAfterInterstitial(
			async () => {
				const result = await presentReadyInterstitial({
					isOpportunityLive: () => true,
					terminalTimeoutMs: 5_000,
				})
				// Simulate duplicate native dismiss.
				ad.onAdDismissed?.()
				ad.onAdDismissed?.()
				return {
					shown: result.kind === 'shown',
					missingTerminal: false,
				}
			},
			'result_home',
			() => {
				navigations += 1
			},
		)
		await jest.advanceTimersByTimeAsync(20)
		await run
		expect(navigations).toBe(1)
	})

	test('double tap: second action navigations stay 0 while lock held', async () => {
		let navigations = 0
		let release!: () => void
		const gate = new Promise<void>((resolve) => {
			release = resolve
		})
		const first = runAfterInterstitial(
			async () => {
				await gate
				return { shown: false }
			},
			'result_home',
			() => {
				navigations += 1
			},
		)
		const second = runAfterInterstitial(
			async () => ({ shown: false }),
			'result_retry',
			() => {
				navigations += 1
			},
		)
		release()
		await Promise.all([first, second])
		expect(navigations).toBe(1)
	})

	test('stale opportunity is rejected before show and keeps ready ad', async () => {
		const ad = makeReadyAd({ autoDismissMs: 10 })
		injectReadyInterstitialForTests(ad)
		const opportunity = createAdOpportunity({
			trigger: 'result_home',
			routeKey: 'translator-1',
		})
		cancelAdOpportunity(opportunity, 'route_blur')
		const result = await presentReadyInterstitial({
			isOpportunityLive: () => false,
			trigger: 'result_home',
		})
		expect(result.kind).toBe('rejected')
		if (result.kind === 'rejected') {
			expect(result.reason).toBe('STALE_OPPORTUNITY')
		}
		expect(isInterstitialReady()).toBe(true)
	})

	test('playback protection blocks eligibility synchronously', async () => {
		const release = acquirePlaybackProtection()
		expect(isPlaybackProtected()).toBe(true)
		const state = {
			...eligibleState(),
			meaningfulSessionCount: 5,
			isAudioActive: false,
		}
		const { result } = await tryShowInterstitial(state, 'result_home', {
			sdkReady: true,
			kickPreloadOnMiss: false,
		})
		expect(result.shown).toBe(false)
		if (!result.shown) {
			expect(result.reason).toBe(ADS_ELIGIBILITY_REASONS.AUDIO_ACTIVE)
		}
		release()
		expect(isPlaybackProtected()).toBe(false)
	})

	test('session cap accounts after markInterstitialShown', () => {
		let state = {
			...eligibleState(),
			meaningfulSessionCount: 5,
		}
		state = markInterstitialShown(state, 100)
		state = markInterstitialShown(state, 200)
		state = markInterstitialShown(state, 300)
		expect(state.interstitialCountThisSession).toBe(3)
	})

	test('preload helper is callable without throwing when SDK missing', () => {
		expect(() => preloadInterstitialAd()).not.toThrow()
	})
})
