/**
 * Central monetization + analytics identifiers (Phase R1).
 * Production RuStore IDs are preserved from 1.0.0 — never invent replacements.
 * Google Play must use a separate cabinet map later (not wired here).
 */

import {
	isProductionAppIdentity,
	isQaAppIdentity,
	resolveAuthoritativeAppVariant,
} from './app-identity'
import { areStoreAdsChannelEnabled } from './active-store'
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
 * Production РСЯ units for Морзе-тренер (cabinet 20020170).
 * Reserve banners -2/-3 and rewarded -5 exist in the cabinet but stay unwired.
 */
export const PRODUCTION_AD_UNITS = {
	banner: 'R-M-20020170-1',
	interstitial: 'R-M-20020170-4',
} as const

/** Documented unused cabinet units — never resolve at runtime. */
export const PRODUCTION_UNUSED_AD_UNITS = {
	bannerReserve2: 'R-M-20020170-2',
	bannerReserve3: 'R-M-20020170-3',
	rewarded: 'R-M-20020170-5',
} as const

/**
 * AppMetrica API key — public SDK identifier (not a secret password).
 * Do not log this value in production paths.
 */
export const APPMETRICA_PRODUCTION_API_KEY =
	'11f43b9e-488c-48a7-83a1-3f210ae5e826'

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

/**
 * Resolves banner ad unit id for the current identity.
 * Placement is for analytics segmentation — same RuStore sticky unit for R1.
 */
export function getBannerAdUnitId (
	production = isMonetizationProductionBuild(),
): string | null {
	if (!areStoreAdsChannelEnabled()) {
		return null
	}
	if (!production) {
		return YANDEX_DEMO_AD_UNITS.banner
	}
	return PRODUCTION_AD_UNITS.banner
}

/** Resolves interstitial ad unit id for the current identity. */
export function getInterstitialAdUnitId (
	production = isMonetizationProductionBuild(),
): string | null {
	if (!areStoreAdsChannelEnabled()) {
		return null
	}
	if (!production) {
		return YANDEX_DEMO_AD_UNITS.interstitial
	}
	return PRODUCTION_AD_UNITS.interstitial
}

/** Rewarded stays configured in cabinet but never resolved for requests. */
export function getRewardedAdUnitId (): string | null {
	return null
}

/**
 * Resolves AppMetrica API key.
 * Dev / QA use a zero UUID so smoke tests never hit production analytics.
 */
export function getAppMetricaApiKey (
	production = isMonetizationProductionBuild(),
): string {
	if (!production) {
		return '00000000-0000-0000-0000-000000000000'
	}
	return APPMETRICA_PRODUCTION_API_KEY
}

/** Snapshot for release audits / tests. */
export function getProductionMonetizationSnapshot (): {
	banner: string
	interstitial: string
	appMetricaConfigured: boolean
	rewardedConfigured: boolean
	reserveUsed: boolean
} {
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
