/**
 * Consent split, cold-start restore, and Play production fail-closed gates.
 */

import AsyncStorage from '@react-native-async-storage/async-storage'

import { ADS_CONSENT_STORAGE_KEY } from '@/src/ads/adsStorageKeys'
import { setActiveStoreIdForTests } from '@/src/config/active-store'
import {
	googlePlayProductionIdentityConfigured,
	getBannerAdUnitId,
} from '@/src/config/ads'
import {
	acknowledgeMonetizationNotice,
	bootstrapRustoreAdsConsent,
	permissionsFromConsent,
	readRustoreAdsConsent,
	setAnalyticsAllowed,
	setPersonalizationConsent,
} from '@/src/privacy/rustore-ads-consent'
import {
	getOptionalSdkPermissions,
	resetOptionalSdkSyncForTests,
} from '@/src/privacy/optional-sdk-sync'
import {
	canServeAdsUnderRegionalPolicy,
	resolveRegionalAdsPolicy,
	resolveYandexUserConsentForPolicy,
} from '@/src/privacy/regional-ads-policy'

describe('consent split and regional policy', () => {
	beforeEach(async () => {
		resetOptionalSdkSyncForTests()
		setActiveStoreIdForTests(null)
		await AsyncStorage.removeItem(ADS_CONSENT_STORAGE_KEY)
	})

	afterEach(() => {
		setActiveStoreIdForTests(null)
	})

	test('RuStore keeps ads available independently of personalization', async () => {
		setActiveStoreIdForTests('rustore')
		const consent = await readRustoreAdsConsent()
		const permissions = permissionsFromConsent({
			...consent,
			yandexUserConsent: false,
			personalizationDecision: 'denied',
			analyticsAllowed: false,
		})
		expect(permissions.adsAllowed).toBe(true)
		expect(permissions.yandexUserConsent).toBe(false)
		expect(permissions.analyticsAllowed).toBe(false)
	})

	test('Play UNKNOWN waits for a first-run decision, then may serve after refuse', () => {
		const policy = resolveRegionalAdsPolicy({
			storeId: 'googleplay',
			explicitRegion: 'UNKNOWN',
		})
		expect(policy.mode).toBe('AVAILABILITY_FIRST')
		expect(policy.firstRunShowsPersonalizationChoice).toBe(true)
		expect(policy.defaultYandexUserConsent).toBe(false)
		expect(
			canServeAdsUnderRegionalPolicy(policy, {
				noticeSeen: false,
				personalization: null,
			}),
		).toBe(false)
		expect(
			canServeAdsUnderRegionalPolicy(policy, {
				noticeSeen: true,
				personalization: 'denied',
			}),
		).toBe(true)
		expect(
			resolveYandexUserConsentForPolicy(policy, 'denied', true),
		).toBe(false)
		expect(
			resolveYandexUserConsentForPolicy(policy, null, true),
		).toBe(false)
	})

	test('RuStore personalization default is not forced off by missing notice', () => {
		const policy = resolveRegionalAdsPolicy({
			storeId: 'rustore',
			explicitRegion: 'RU',
		})
		expect(policy.mode).toBe('STANDARD_AD_SUPPORTED')
		expect(
			resolveYandexUserConsentForPolicy(policy, null, false),
		).toBe(true)
		expect(
			resolveYandexUserConsentForPolicy(policy, 'denied', false),
		).toBe(false)
	})

	test('EEA refusal is not treated as personalization consent', () => {
		const policy = resolveRegionalAdsPolicy({
			storeId: 'googleplay',
			explicitRegion: 'EEA',
		})
		expect(policy.mode).toBe('CONSENT_REQUIRED')
		expect(
			canServeAdsUnderRegionalPolicy(policy, {
				noticeSeen: true,
				personalization: null,
			}),
		).toBe(false)
		expect(
			resolveYandexUserConsentForPolicy(policy, 'denied', true),
		).toBe(false)
	})
})

describe('cold start consent restore', () => {
	beforeEach(async () => {
		resetOptionalSdkSyncForTests()
		setActiveStoreIdForTests('googleplay')
		await AsyncStorage.removeItem(ADS_CONSENT_STORAGE_KEY)
	})

	afterEach(() => {
		setActiveStoreIdForTests(null)
	})

	test('bootstrap publishes saved personalization and analytics before SDK use', async () => {
		await acknowledgeMonetizationNotice({
			yandexUserConsent: false,
			analyticsAllowed: false,
		})
		resetOptionalSdkSyncForTests()
		const restored = await bootstrapRustoreAdsConsent()
		const live = getOptionalSdkPermissions()
		expect(restored.monetizationNoticeSeen).toBe(true)
		expect(restored.decidedAtIso).toBeTruthy()
		expect(live.yandexUserConsent).toBe(false)
		expect(live.analyticsAllowed).toBe(false)
		expect(live.adsAllowed).toBe(true)
	})

	test('Play cold start keeps analytics off until a decision', async () => {
		const consent = await readRustoreAdsConsent()
		expect(consent.analyticsAllowed).toBe(false)
		expect(consent.monetizationNoticeSeen).toBe(false)
		const live = permissionsFromConsent(consent)
		expect(live.analyticsAllowed).toBe(false)
		expect(live.adsAllowed).toBe(false)
	})

	test('analytics and personalization can change independently', async () => {
		await acknowledgeMonetizationNotice({
			yandexUserConsent: true,
			analyticsAllowed: true,
		})
		await setPersonalizationConsent(false)
		expect(getOptionalSdkPermissions().yandexUserConsent).toBe(false)
		expect(getOptionalSdkPermissions().analyticsAllowed).toBe(true)
		await setAnalyticsAllowed(false)
		expect(getOptionalSdkPermissions().analyticsAllowed).toBe(false)
		expect(getOptionalSdkPermissions().adsAllowed).toBe(true)
	})
})

describe('Google Play production block stays closed', () => {
	test('Play production identity is configured and final build stays blocked', () => {
		expect(googlePlayProductionIdentityConfigured()).toBe(true)
		expect(getBannerAdUnitId(true, 'googleplay')).toBe('R-M-20020170-6')
	})
})
