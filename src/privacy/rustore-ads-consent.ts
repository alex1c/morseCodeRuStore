/**
 * RuStore Phase R1 consent foundation.
 * - No global ads kill switch (adsAllowed stays true when channel enabled).
 * - Personalization (yandexUserConsent) is independent and persisted.
 * - Analytics allowed independently of personalization.
 * Google Play regional adaptation is deferred.
 */

import AsyncStorage from '@react-native-async-storage/async-storage'

import { ADS_CONSENT_STORAGE_KEY } from '@/src/ads/adsStorageKeys'
import { getActiveStoreConfig } from '@/src/config/active-store'
import {
	applyOptionalSdkPermissionsSync,
	type OptionalSdkPermissions,
} from './optional-sdk-sync'

export type RustoreAdsConsentState = {
	schemaVersion: 1
	/** User saw monetization / personalization notice at least once. */
	monetizationNoticeSeen: boolean
	/** Personalization for MobileAds.setUserConsent. */
	yandexUserConsent: boolean
	/** Analytics purpose — independent of ads personalization. */
	analyticsAllowed: boolean
}

const DEFAULT_STATE: RustoreAdsConsentState = {
	schemaVersion: 1,
	monetizationNoticeSeen: false,
	// RuStore STANDARD: personalization may start false until notice ack;
	// ads availability is NOT gated by this flag.
	yandexUserConsent: false,
	analyticsAllowed: true,
}

export async function readRustoreAdsConsent (): Promise<RustoreAdsConsentState> {
	try {
		const raw = await AsyncStorage.getItem(ADS_CONSENT_STORAGE_KEY)
		if (!raw) {
			return { ...DEFAULT_STATE }
		}
		const parsed = JSON.parse(raw) as Partial<RustoreAdsConsentState>
		if (parsed.schemaVersion !== 1) {
			return { ...DEFAULT_STATE }
		}
		return {
			schemaVersion: 1,
			monetizationNoticeSeen: Boolean(parsed.monetizationNoticeSeen),
			yandexUserConsent: Boolean(parsed.yandexUserConsent),
			analyticsAllowed:
				parsed.analyticsAllowed === undefined
					? true
					: Boolean(parsed.analyticsAllowed),
		}
	} catch {
		return { ...DEFAULT_STATE }
	}
}

export async function writeRustoreAdsConsent (
	state: RustoreAdsConsentState,
): Promise<void> {
	await AsyncStorage.setItem(ADS_CONSENT_STORAGE_KEY, JSON.stringify(state))
}

/**
 * Map persisted consent + store channel into optional SDK permissions.
 * RuStore: adsAllowed follows store channel only (no user ads kill switch).
 */
export function permissionsFromConsent (
	consent: RustoreAdsConsentState,
): OptionalSdkPermissions {
	const store = getActiveStoreConfig()
	return {
		adsAllowed: store.optionalAdsEnabled,
		analyticsAllowed:
			store.optionalAnalyticsEnabled && consent.analyticsAllowed,
		yandexUserConsent: consent.yandexUserConsent,
	}
}

/** Load disk consent and publish to the sync bus (cold start). */
export async function bootstrapRustoreAdsConsent (): Promise<RustoreAdsConsentState> {
	const consent = await readRustoreAdsConsent()
	applyOptionalSdkPermissionsSync(permissionsFromConsent(consent))
	return consent
}

/**
 * Acknowledge monetization notice and optionally grant personalization.
 * Does not disable advertising when personalization is denied.
 */
export async function acknowledgeMonetizationNotice (options: {
	yandexUserConsent: boolean
}): Promise<RustoreAdsConsentState> {
	const current = await readRustoreAdsConsent()
	const next: RustoreAdsConsentState = {
		...current,
		monetizationNoticeSeen: true,
		yandexUserConsent: options.yandexUserConsent,
	}
	await writeRustoreAdsConsent(next)
	applyOptionalSdkPermissionsSync(permissionsFromConsent(next))
	return next
}

/** Update personalization only — never flips adsAllowed off. */
export async function setPersonalizationConsent (
	granted: boolean,
): Promise<RustoreAdsConsentState> {
	const current = await readRustoreAdsConsent()
	const next: RustoreAdsConsentState = {
		...current,
		monetizationNoticeSeen: true,
		yandexUserConsent: granted,
	}
	await writeRustoreAdsConsent(next)
	applyOptionalSdkPermissionsSync(permissionsFromConsent(next))
	return next
}

export async function setAnalyticsAllowed (
	allowed: boolean,
): Promise<RustoreAdsConsentState> {
	const current = await readRustoreAdsConsent()
	const next: RustoreAdsConsentState = {
		...current,
		analyticsAllowed: allowed,
	}
	await writeRustoreAdsConsent(next)
	applyOptionalSdkPermissionsSync(permissionsFromConsent(next))
	return next
}
