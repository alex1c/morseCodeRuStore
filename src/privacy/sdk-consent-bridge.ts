/**
 * Applies purpose consent to Yandex Mobile Ads privacy APIs.
 * Undecided / pending / null is treated as false (never as permission).
 * Location consent is always forced false (ZERO LOCATION).
 */

import { loadYandexAds } from '@/src/ads/yandexAdsNative'

let lastAppliedAdsConsent: boolean | null = null
let lastAppliedLocationConsent: boolean | null = null

export function resetSdkConsentBridgeForTests (): void {
	lastAppliedAdsConsent = null
	lastAppliedLocationConsent = null
}

export type PurposeDecision = 'granted' | 'denied' | null

export function resolveYandexUserConsentFlag (
	ads: PurposeDecision,
): boolean {
	return ads === 'granted'
}

/**
 * Pushes GDPR-style userConsent into Yandex Mobile Ads.
 * @param force When true, re-call the native setter even if unchanged.
 */
export function applyYandexUserConsent (
	ads: PurposeDecision,
	options?: { force?: boolean },
): void {
	const enabled = resolveYandexUserConsentFlag(ads)
	if (!options?.force && lastAppliedAdsConsent === enabled) {
		return
	}
	try {
		const sdk = loadYandexAds()
		if (!sdk) {
			return
		}
		sdk.MobileAds.setUserConsent(enabled)
		lastAppliedAdsConsent = enabled
	} catch {
		/* Native module may be unavailable */
	}
}

/** Always deny location for ForestMusic zero-location policy. */
export function applyYandexLocationConsentDenied (
	options?: { force?: boolean },
): void {
	if (!options?.force && lastAppliedLocationConsent === false) {
		return
	}
	try {
		const sdk = loadYandexAds()
		if (!sdk) {
			return
		}
		sdk.MobileAds.setLocationConsent(false)
		lastAppliedLocationConsent = false
	} catch {
		/* Native module may be unavailable */
	}
}
