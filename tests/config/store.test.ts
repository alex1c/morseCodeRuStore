/**
 * Multi-store identity, links, and fail-closed Google Play production maps.
 */

import {
	requiresExplicitStoreId,
	setActiveStoreIdForTests,
} from '@/src/config/active-store'
import {
	GOOGLEPLAY_APPMETRICA_PRODUCTION_API_KEY,
	GOOGLEPLAY_PRODUCTION_AD_UNITS,
	PRODUCTION_AD_UNITS,
	getAppMetricaApiKey,
	getBannerAdUnitId,
	getInterstitialAdUnitId,
	googlePlayProductionIdentityConfigured,
	missingGooglePlayProductionParameters,
} from '@/src/config/ads'
import {
	ANDROID_PACKAGE_ID,
	GOOGLE_PLAY_APP_URL_TEMPLATE,
	PUBLISHED_PRIVACY_POLICY_URL,
	RUSTORE_APP_URL_TEMPLATE,
	getStoreConfig,
	resolveStoreId,
} from '@/src/config/store'
import {
	APP_DISPLAY_NAME,
	APP_PACKAGE,
	PRIVACY_POLICY_URL,
} from '@/src/constants/app'

describe('store ID resolution', () => {
	afterEach(() => {
		setActiveStoreIdForTests(null)
	})

	test('defaults to rustore in development when APP_STORE is unset', () => {
		expect(
			resolveStoreId(undefined, {
				requireExplicit: false,
				developmentDefault: 'rustore',
			}),
		).toBe('rustore')
	})

	test('requires explicit store for production and QA', () => {
		expect(requiresExplicitStoreId('production', true)).toBe(true)
		expect(requiresExplicitStoreId('qa', true)).toBe(true)
		expect(requiresExplicitStoreId(undefined, false)).toBe(true)
		expect(() =>
			resolveStoreId(undefined, { requireExplicit: true }),
		).toThrow(/APP_STORE must be/)
	})

	test('rejects invalid APP_STORE values', () => {
		expect(() =>
			resolveStoreId('amazon', { requireExplicit: false }),
		).toThrow(/Invalid APP_STORE/)
	})

	test('accepts rustore and googleplay', () => {
		expect(resolveStoreId('rustore', { requireExplicit: true })).toBe(
			'rustore',
		)
		expect(resolveStoreId('googleplay', { requireExplicit: true })).toBe(
			'googleplay',
		)
	})
})

describe('store-specific configuration', () => {
	test('both stores keep the published package, name, and privacy URL', () => {
		const rustore = getStoreConfig('rustore')
		const play = getStoreConfig('googleplay')
		expect(ANDROID_PACKAGE_ID).toBe(
			'com.calculatorplatform.morsecodetrainer',
		)
		expect(APP_PACKAGE).toBe(ANDROID_PACKAGE_ID)
		expect(rustore.appDisplayName).toBe('Морзе-тренер')
		expect(APP_DISPLAY_NAME).toBe('Морзе-тренер')
		expect(play.appDisplayName).toBe('Morse Trainer')
		expect(rustore.privacyPolicyUrl).toBe(PUBLISHED_PRIVACY_POLICY_URL)
		expect(play.privacyPolicyUrl).toBe(PRIVACY_POLICY_URL)
		expect(rustore.appUrl).toBeNull()
		expect(play.appUrl).toBeNull()
		expect(RUSTORE_APP_URL_TEMPLATE).toContain(ANDROID_PACKAGE_ID)
		expect(GOOGLE_PLAY_APP_URL_TEMPLATE).toContain(ANDROID_PACKAGE_ID)
	})

	test('RuStore production ads stay on the approved units', () => {
		setActiveStoreIdForTests('rustore')
		expect(getBannerAdUnitId(true, 'rustore')).toBe(
			PRODUCTION_AD_UNITS.banner,
		)
		expect(getInterstitialAdUnitId(true, 'rustore')).toBe(
			PRODUCTION_AD_UNITS.interstitial,
		)
		expect(getAppMetricaApiKey(true, 'rustore')).toBe(
			'11f43b9e-488c-48a7-83a1-3f210ae5e826',
		)
	})

	test('Google Play production ids are store-specific and not RuStore copies', () => {
		setActiveStoreIdForTests('googleplay')
		expect(GOOGLEPLAY_PRODUCTION_AD_UNITS.banner).toBe('R-M-20020170-6')
		expect(GOOGLEPLAY_PRODUCTION_AD_UNITS.interstitial).toBe(
			'R-M-20020170-7',
		)
		expect(GOOGLEPLAY_APPMETRICA_PRODUCTION_API_KEY).toBe(
			'038ce816-faec-4d9f-aa2f-d7c68645cf9c',
		)
		expect(googlePlayProductionIdentityConfigured()).toBe(true)
		expect(missingGooglePlayProductionParameters()).toEqual([])
		expect(getBannerAdUnitId(true, 'googleplay')).toBe('R-M-20020170-6')
		expect(getInterstitialAdUnitId(true, 'googleplay')).toBe(
			'R-M-20020170-7',
		)
		expect(getAppMetricaApiKey(true, 'googleplay')).toBe(
			'038ce816-faec-4d9f-aa2f-d7c68645cf9c',
		)
		expect(getBannerAdUnitId(true, 'googleplay')).not.toBe(
			PRODUCTION_AD_UNITS.banner,
		)
		expect(getBannerAdUnitId(true, 'googleplay')).not.toBe(
			'R-M-20020170-2',
		)
		expect(getInterstitialAdUnitId(true, 'googleplay')).not.toBe(
			'R-M-20020170-5',
		)
	})

	test('QA path still uses demo ads for either store', () => {
		setActiveStoreIdForTests('googleplay')
		expect(getBannerAdUnitId(false, 'googleplay')).toBe(
			'demo-banner-yandex',
		)
		expect(getInterstitialAdUnitId(false, 'googleplay')).toBe(
			'demo-interstitial-yandex',
		)
		expect(getAppMetricaApiKey(false, 'googleplay')).toBe(
			'00000000-0000-0000-0000-000000000000',
		)
	})
})
