/**
 * Multi-store configuration for RuStore and Google Play.
 *
 * APP_STORE is resolved at build time and embedded into Expo extra.storeId.
 * Callers must consume this module instead of scattering store literals.
 *
 * Package ID, signing, and persisted user data stay shared across stores.
 * Google Play uses its own production ads and AppMetrica identifiers.
 * Do not copy RuStore units into Play. Final Play AAB stays blocked until
 * legal consent and signing are agreed.
 */

export type StoreId = 'rustore' | 'googleplay'

/** Published Android application id. QA uses ANDROID_QA_PACKAGE_ID separately. */
export const ANDROID_PACKAGE_ID = 'com.calculatorplatform.morsecodetrainer'
export const ANDROID_QA_PACKAGE_ID =
	'com.calculatorplatform.morsecodetrainer.qa'

/** Canonical published privacy page used by the current RuStore UI. */
export const PUBLISHED_PRIVACY_POLICY_URL =
	'https://forest-music.ru/privacy/morse-trainer' as const

export const DEVELOPER_WEBSITE_URL = 'https://forest-music.ru' as const
export const SUPPORT_EMAIL = 'rustore-alex1c@yandex.ru' as const

/**
 * Canonical listing URL templates. Neither storefront is marked live here
 * because this phase does not verify the public catalog pages.
 */
export const RUSTORE_APP_URL_TEMPLATE =
	`https://www.rustore.ru/catalog/app/${ANDROID_PACKAGE_ID}` as const
export const GOOGLE_PLAY_APP_URL_TEMPLATE =
	`https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE_ID}` as const

export type StoreConfig = {
	storeId: StoreId
	storeName: string
	/**
	 * Default launcher / fallback product name.
	 * RuStore stays Морзе-тренер. Google Play uses the English default;
	 * the in-app label then follows the active UI locale.
	 */
	appDisplayName: string
	developerUrl: string
	/**
	 * Public listing URL for this store, or null when no verified URL is recorded.
	 * Templates stay on the exported constants until a live page is confirmed.
	 */
	appUrl: string | null
	appUrlVerifiedLive: boolean
	/** Developer catalog URL. Null until a real store-specific catalog id exists. */
	otherAppsUrl: string | null
	supportEmail: string
	privacyPolicyUrl: string
	/** Ads channel stays on. Store-specific production units are required. */
	optionalAdsEnabled: boolean
	optionalAnalyticsEnabled: boolean
}

const SHARED_IDENTITY = {
	developerUrl: DEVELOPER_WEBSITE_URL,
	supportEmail: SUPPORT_EMAIL,
	privacyPolicyUrl: PUBLISHED_PRIVACY_POLICY_URL,
	optionalAdsEnabled: true,
	optionalAnalyticsEnabled: true,
	otherAppsUrl: null,
	appUrlVerifiedLive: false,
} as const

const RUSTORE_CONFIG: StoreConfig = {
	storeId: 'rustore',
	storeName: 'RuStore',
	appDisplayName: 'Морзе-тренер',
	...SHARED_IDENTITY,
	// Listing URL is not verified in this repository yet.
	appUrl: null,
}

const GOOGLEPLAY_CONFIG: StoreConfig = {
	storeId: 'googleplay',
	storeName: 'Google Play',
	appDisplayName: 'Morse Trainer',
	...SHARED_IDENTITY,
	// Play listing is not published from this phase.
	appUrl: null,
}

export type ResolveStoreIdOptions = {
	/** Production and QA builds must name the store explicitly. */
	requireExplicit?: boolean
	/** Documented development default when APP_STORE is unset. */
	developmentDefault?: StoreId
}

/**
 * Resolves APP_STORE into a StoreId.
 * Invalid values always throw. Missing values throw when requireExplicit is set.
 */
export function resolveStoreId (
	raw: string | undefined,
	options: ResolveStoreIdOptions = {},
): StoreId {
	const requireExplicit = options.requireExplicit === true
	const developmentDefault = options.developmentDefault ?? 'rustore'
	const trimmed = raw?.trim().toLowerCase()

	if (trimmed === 'rustore' || trimmed === 'googleplay') {
		return trimmed
	}

	if (requireExplicit) {
		throw new Error(
			`APP_STORE must be "rustore" or "googleplay" for production (got: ${JSON.stringify(raw ?? '')})`,
		)
	}

	if (trimmed === undefined || trimmed === '') {
		return developmentDefault
	}

	throw new Error(
		`Invalid APP_STORE value: ${JSON.stringify(raw)}. Expected "rustore" or "googleplay".`,
	)
}

/** Returns the full store config for a StoreId. */
export function getStoreConfig (storeId: StoreId): StoreConfig {
	return storeId === 'googleplay' ? GOOGLEPLAY_CONFIG : RUSTORE_CONFIG
}

/** Resolves store config from an env-like APP_STORE value. */
export function resolveStoreConfig (
	raw: string | undefined,
	options?: ResolveStoreIdOptions,
): StoreConfig {
	return getStoreConfig(resolveStoreId(raw, options))
}
