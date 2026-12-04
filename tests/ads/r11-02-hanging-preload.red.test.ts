/**
 * R11-02 — hanging preload timeout + recovery.
 */

import {
	__setYandexAdsModuleForTests,
	getInterstitialStorePhase,
	INTERSTITIAL_PRELOAD_TIMEOUT_MS,
	preloadInterstitialAd,
	resetInterstitialStoreForTests,
	resetYandexAdsModuleCache,
} from '@/src/ads'
import {
	applyOptionalSdkPermissionsSync,
	resetOptionalSdkSyncForTests,
} from '@/src/privacy/optional-sdk-sync'

describe('R11-02 hanging preload', () => {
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

	test('HANGING_PRELOAD: create() never resolves exits loading into retry_wait', async () => {
		__setYandexAdsModuleForTests({
			MobileAds: {} as never,
			BannerView: (() => null) as never,
			BannerAdSize: { stickySize: async () => null },
			InterstitialAdLoader: {
				create: () => new Promise(() => undefined),
			},
		})
		preloadInterstitialAd({ force: true })
		expect(getInterstitialStorePhase()).toBe('loading')

		await jest.advanceTimersByTimeAsync(INTERSTITIAL_PRELOAD_TIMEOUT_MS + 1)
		expect(getInterstitialStorePhase()).toBe('retry_wait')
	})

	test('late success after timeout does not become ready', async () => {
		let resolveCreate!: (value: unknown) => void
		__setYandexAdsModuleForTests({
			MobileAds: {} as never,
			BannerView: (() => null) as never,
			BannerAdSize: { stickySize: async () => null },
			InterstitialAdLoader: {
				create: () =>
					new Promise((resolve) => {
						resolveCreate = resolve as (value: unknown) => void
					}),
			},
		})
		preloadInterstitialAd({ force: true })
		await jest.advanceTimersByTimeAsync(INTERSTITIAL_PRELOAD_TIMEOUT_MS + 1)
		expect(getInterstitialStorePhase()).toBe('retry_wait')

		resolveCreate({
			loadAd: async () => ({
				show: async () => undefined,
			}),
		})
		await Promise.resolve()
		await Promise.resolve()
		expect(getInterstitialStorePhase()).not.toBe('ready')
	})
})
