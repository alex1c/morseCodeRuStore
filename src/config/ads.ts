/**
 * Central monetization + analytics identifiers.
 *
 * RuStore production IDs are preserved from 1.0.0 / 1.1.0.
 * Google Play production IDs are the owner-supplied cabinet units.
 * Never reuse RuStore units, demo IDs, reserve units, or the QA key.
 * Final Play production AAB stays blocked until legal consent and signing
 * are agreed.
 */

import {
	isProductionAppIdentity,
	isQaAppIdentity,
	resolveAuthoritativeAppVariant,
} from './app-identity'
import { areStoreAdsChannelEnabled, getActiveStoreId } from './active-store'
import type { StoreId } from './store'
import { MIN_MEANINGFUL_SESSIONS_FOR_INTERSTITIAL } from '@/src/ads/adsMonetizationParams'

export { MIN_MEANINGFUL_SESSIONS_FOR_INTERSTITIAL }

/** Official Yandex demo ad units — safe for __DEV__ / QA. */
export const YANDEX_DEMO_AD_UNITS = {
	banner: 'demo-banner-yandex',
	interstitial: 'demo-interstitial-yandex',
	rewarded: 'demo-rewarded-yandex',
} as const

export const YANDEX_DEMO_AD_ID_MARKERS = [
	'demo-banner-yandex',
	'demo-interstitial-yandex',
	'demo-rewarded-yandex',
	'R-M-DEMO',
] as const

/**
 * Production РСЯ units for the RuStore Morse Trainer app (cabinet 20020170).
 * Reserve banners -2/-3 and rewarded -5 exist in the cabinet but stay unwired.
 */
export const PRODUCTION_AD_UNITS = {
	banner: 'R-M-20020170-1',
	interstitial: 'R-M-20020170-4',
} as const

/** Documented unused RuStore cabinet units — never resolve at runtime. */
export const PRODUCTION_UNUSED_AD_UNITS = {
	bannerReserve2: 'R-M-20020170-2',
	bannerReserve3: 'R-M-20020170-3',
	rewarded: 'R-M-20020170-5',
} as const

/**
 * Google Play production units for Morse Trainer (cabinet 20020170).
 * Runtime must not fall back to RuStore, reserve, or demo units.
 */
export const GOOGLEPLAY_PRODUCTION_AD_UNITS: {
	banner: string | null
	interstitial: string | null
} = {
	banner: 'R-M-20020170-6',
	interstitial: 'R-M-20020170-7',
}

/**
 * RuStore AppMetrica API key — public SDK identifier, not a secret password.
 * Do not log this value in production paths.
 */
export const APPMETRICA_PRODUCTION_API_KEY =
	'11f43b9e-488c-48a7-83a1-3f210ae5e826'

/**
 * Google Play AppMetrica API key — public SDK identifier, not a secret.
 * Must stay distinct from the RuStore AppMetrica key and the QA UUID.
 */
export const GOOGLEPLAY_APPMETRICA_PRODUCTION_API_KEY: string | null =
	'038ce816-faec-4d9f-aa2f-d7c68645cf9c'

const QA_APPMETRICA_API_KEY = '00000000-0000-0000-0000-000000000000'

/** Final Play AAB stays closed until legal consent and signing are agreed. */
export const GOOGLE_PLAY_FINAL_PRODUCTION_BUILD_ALLOWED = false

export const FORBIDDEN_PRODUCTION_IDENTIFIERS = [
	...YANDEX_DEMO_AD_ID_MARKERS,
	PRODUCTION_UNUSED_AD_UNITS.bannerReserve2,
	PRODUCTION_UNUSED_AD_UNITS.bannerReserve3,
	PRODUCTION_UNUSED_AD_UNITS.rewarded,
	QA_APPMETRICA_API_KEY,
] as const

/** Calm + result/setup screens that may show a sticky bottom banner. */
export type BannerPlacement =
	| 'home'
	| 'course'
	| 'stats'
	| 'translator'
	| 'reference'
	| 'learning'
	| 'settings'
	| 'errors'
	| 'symbol_detail'
	| 'receive_setup'
	| 'transmit_setup'
	| 'lesson_result'
	| 'receive_result'
	| 'transmit_result'
	| 'daily_result'

/** True when release/production ad identifiers should be selected. */
export function isMonetizationProductionBuild (): boolean {
	const variant = resolveAuthoritativeAppVariant()
	if (isProductionAppIdentity(variant)) {
		return true
	}
	if (isQaAppIdentity(variant)) {
		return false
	}
	// Development / Jest: never hit production units.
	return false
}

/** Internal QA / demo ads path (never production IDs). */
export function isAdsTestMode (): boolean {
	return !isMonetizationProductionBuild()
}

export function isInternalQaBuild (): boolean {
	return isQaAppIdentity()
}

function isConfiguredProductionId (value: string | null): value is string {
	return typeof value === 'string' && value.trim().length > 0
}

/**
 * True only when every Google Play production ad and analytics id is present
 * and none of those ids reuse the RuStore production map.
 */
export function isForbiddenProductionIdentifier (
	value: string | null | undefined,
): boolean {
	if (!value) {
		return true
	}
	return FORBIDDEN_PRODUCTION_IDENTIFIERS.some(
		(item) => value === item || value.includes(item),
	)
}

export function googlePlayProductionIdentityConfigured (): boolean {
	const banner = GOOGLEPLAY_PRODUCTION_AD_UNITS.banner
	const interstitial = GOOGLEPLAY_PRODUCTION_AD_UNITS.interstitial
	const appMetrica = GOOGLEPLAY_APPMETRICA_PRODUCTION_API_KEY
	return (
		banner === 'R-M-20020170-6' &&
		interstitial === 'R-M-20020170-7' &&
		appMetrica === '038ce816-faec-4d9f-aa2f-d7c68645cf9c' &&
		!isForbiddenProductionIdentifier(banner) &&
		!isForbiddenProductionIdentifier(interstitial) &&
		!isForbiddenProductionIdentifier(appMetrica) &&
		String(banner) !== PRODUCTION_AD_UNITS.banner &&
		String(interstitial) !== PRODUCTION_AD_UNITS.interstitial &&
		String(appMetrica) !== APPMETRICA_PRODUCTION_API_KEY
	)
}

/** Names the Play production parameters that still block a store build. */
export function missingGooglePlayProductionParameters (): string[] {
	const missing: string[] = []
	if (!isConfiguredProductionId(GOOGLEPLAY_PRODUCTION_AD_UNITS.banner)) {
		missing.push('GOOGLEPLAY_PRODUCTION_AD_UNITS.banner')
	}
	if (!isConfiguredProductionId(GOOGLEPLAY_PRODUCTION_AD_UNITS.interstitial)) {
		missing.push('GOOGLEPLAY_PRODUCTION_AD_UNITS.interstitial')
	}
	if (!isConfiguredProductionId(GOOGLEPLAY_APPMETRICA_PRODUCTION_API_KEY)) {
		missing.push('GOOGLEPLAY_APPMETRICA_PRODUCTION_API_KEY')
	}
	return missing
}

function resolveStoreIdForAds (storeId?: StoreId): StoreId {
	return storeId ?? getActiveStoreId()
}

function resolveProductionBannerForStore (storeId: StoreId): string | null {
	if (storeId === 'googleplay') {
		// Unset Play units stay null. Do not reuse RuStore R-M-20020170-1.
		return GOOGLEPLAY_PRODUCTION_AD_UNITS.banner
	}
	return PRODUCTION_AD_UNITS.banner
}

function resolveProductionInterstitialForStore (
	storeId: StoreId,
): string | null {
	if (storeId === 'googleplay') {
		return GOOGLEPLAY_PRODUCTION_AD_UNITS.interstitial
	}
	return PRODUCTION_AD_UNITS.interstitial
}

/**
 * Resolves banner ad unit id for the current identity and store.
 * Placement remains analytics segmentation; both stores use one sticky unit.
 */
export function getBannerAdUnitId (
	production = isMonetizationProductionBuild(),
	storeId?: StoreId,
): string | null {
	if (!areStoreAdsChannelEnabled()) {
		return null
	}
	if (!production) {
		return YANDEX_DEMO_AD_UNITS.banner
	}
	return resolveProductionBannerForStore(resolveStoreIdForAds(storeId))
}

/** Resolves interstitial ad unit id for the current identity and store. */
export function getInterstitialAdUnitId (
	production = isMonetizationProductionBuild(),
	storeId?: StoreId,
): string | null {
	if (!areStoreAdsChannelEnabled()) {
		return null
	}
	if (!production) {
		return YANDEX_DEMO_AD_UNITS.interstitial
	}
	return resolveProductionInterstitialForStore(resolveStoreIdForAds(storeId))
}

/** Rewarded stays configured in the RuStore cabinet but is never requested. */
export function getRewardedAdUnitId (): string | null {
	return null
}

/**
 * Resolves AppMetrica API key.
 * Dev / QA use a zero UUID so smoke tests never hit production analytics.
 * Google Play production returns the dedicated Play AppMetrica key.
 */
export function getAppMetricaApiKey (
	production = isMonetizationProductionBuild(),
	storeId?: StoreId,
): string {
	if (!production) {
		return QA_APPMETRICA_API_KEY
	}
	const store = resolveStoreIdForAds(storeId)
	if (store === 'googleplay') {
		return GOOGLEPLAY_APPMETRICA_PRODUCTION_API_KEY ?? ''
	}
	return APPMETRICA_PRODUCTION_API_KEY
}

/** Snapshot for release audits / tests. Defaults to the RuStore production map. */
export function getProductionMonetizationSnapshot (
	storeId: StoreId = 'rustore',
): {
	banner: string | null
	interstitial: string | null
	appMetricaConfigured: boolean
	rewardedConfigured: boolean
	reserveUsed: boolean
} {
	if (storeId === 'googleplay') {
		return {
			banner: GOOGLEPLAY_PRODUCTION_AD_UNITS.banner,
			interstitial: GOOGLEPLAY_PRODUCTION_AD_UNITS.interstitial,
			appMetricaConfigured: Boolean(
				GOOGLEPLAY_APPMETRICA_PRODUCTION_API_KEY,
			),
			rewardedConfigured: false,
			reserveUsed: false,
		}
	}
	return {
		banner: PRODUCTION_AD_UNITS.banner,
		interstitial: PRODUCTION_AD_UNITS.interstitial,
		appMetricaConfigured: Boolean(APPMETRICA_PRODUCTION_API_KEY),
		rewardedConfigured: false,
		reserveUsed: false,
	}
}

/** Alias helpers matching calendar naming for adapted modules. */
export function resolveBannerUnitId (
	_placement: BannerPlacement,
	production = isMonetizationProductionBuild(),
): string | null {
	return getBannerAdUnitId(production)
}

export function resolveInterstitialUnitId (
	production = isMonetizationProductionBuild(),
): string | null {
	return getInterstitialAdUnitId(production)
}
