/**
 * R11-04 — loadGeneration must not reuse after reopen.
 */

import {
	__setYandexAdsModuleForTests,
	disposeInterstitialStore,
	getInterstitialLoadGenerationForTests,
	getInterstitialStorePhase,
	isInterstitialReady,
	preloadInterstitialAd,
	reopenInterstitialStore,
	resetInterstitialStoreForTests,
	resetYandexAdsModuleCache,
} from '@/src/ads'
import {
	applyOptionalSdkPermissionsSync,
	resetOptionalSdkSyncForTests,
} from '@/src/privacy/optional-sdk-sync'

describe('R11-04 generation collision', () => {
	beforeEach(() => {
		jest.useFakeTimers()
		resetInterstitialStoreForTests()
		resetOptionalSdkSyncForTests()
		applyOptionalSdkPermissionsSync({
			adsAllowed: true,
			analyticsAllowed: false,
			yandexUserConsent: false,
		})
		resetYandexAdsModuleCache()
	})
	afterEach(() => {
		jest.useRealTimers()
		resetYandexAdsModuleCache()
		resetOptionalSdkSyncForTests()
	})

	test('STALE_LOAD_AFTER_REMOUNT: old load A completion must not ready after reopen+load B', async () => {
		let resolveA!: (v: unknown) => void
		let createCount = 0
		__setYandexAdsModuleForTests({
			MobileAds: {} as never,
			BannerView: (() => null) as never,
			BannerAdSize: { stickySize: async () => null },
			InterstitialAdLoader: {
				create: () => {
					createCount += 1
					if (createCount === 1) {
						return new Promise((resolve) => {
							resolveA = resolve as (v: unknown) => void
						})
					}
					return Promise.resolve({
						loadAd: async () => ({
							show: async () => undefined,
							id: 'B',
						}),
					})
				},
			},
		})

		preloadInterstitialAd({ force: true })
		const genAfterA = getInterstitialLoadGenerationForTests()
		expect(genAfterA).toBeGreaterThan(0)

		disposeInterstitialStore()
		reopenInterstitialStore()
		const genAfterReopen = getInterstitialLoadGenerationForTests()
		expect(genAfterReopen).toBeGreaterThanOrEqual(genAfterA)

		preloadInterstitialAd({ force: true })
		await Promise.resolve()
		await Promise.resolve()
		expect(isInterstitialReady()).toBe(true)
		const genB = getInterstitialLoadGenerationForTests()

		// Complete stale load A
		resolveA({
			loadAd: async () => ({
				show: async () => undefined,
				id: 'A-stale',
			}),
		})
		await Promise.resolve()
		await Promise.resolve()
		expect(getInterstitialLoadGenerationForTests()).toBe(genB)
		expect(getInterstitialStorePhase()).toBe('ready')
	})
})
