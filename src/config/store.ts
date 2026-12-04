/**
 * Multi-store configuration skeleton for RuStore and future Google Play.
 * Phase R1: RuStore is the only production channel; Google Play IDs stay unset.
 */

export type StoreId = 'rustore' | 'googleplay'

export const ANDROID_PACKAGE_ID = 'com.calculatorplatform.morsecodetrainer'
export const ANDROID_QA_PACKAGE_ID =
	'com.calculatorplatform.morsecodetrainer.qa'

export const PUBLISHED_PRIVACY_POLICY_URL =
	'https://forest-music.ru/privacy/morse-trainer' as const

export type StoreConfig = {
	storeId: StoreId
	storeName: string
	appDisplayName: string
	supportEmail: string
	privacyPolicyUrl: string
	/** Optional ads SDK channel for this store build. */
	optionalAdsEnabled: boolean
	optionalAnalyticsEnabled: boolean
}

const RUSTORE_CONFIG: StoreConfig = {
	storeId: 'rustore',
	storeName: 'RuStore',
	appDisplayName: 'Морзе-тренер',
	supportEmail: 'rustore-alex1c@yandex.ru',
	privacyPolicyUrl: PUBLISHED_PRIVACY_POLICY_URL,
	optionalAdsEnabled: true,
	optionalAnalyticsEnabled: true,
}

/**
 * Google Play channel placeholder — ads units must NOT reuse RuStore IDs.
 * Production Google Play ads stay disabled until a dedicated phase.
 */
const GOOGLEPLAY_CONFIG: StoreConfig = {
	storeId: 'googleplay',
	storeName: 'Google Play',
	appDisplayName: 'Morse Trainer',
	supportEmail: 'rustore-alex1c@yandex.ru',
	privacyPolicyUrl: PUBLISHED_PRIVACY_POLICY_URL,
	optionalAdsEnabled: false,
	optionalAnalyticsEnabled: true,
}

export function getStoreConfig (storeId: StoreId): StoreConfig {
	return storeId === 'googleplay' ? GOOGLEPLAY_CONFIG : RUSTORE_CONFIG
}
