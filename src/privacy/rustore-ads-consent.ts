/**
 * Persisted consent for Yandex ads + AppMetrica.
 * - Analytics, ads availability, and personalization stay independent.
 * - RuStore ads availability remains the store channel flag.
 * - Google Play waits for a first-run decision before SDK init.
 * - Personalization refusal is not a global ads kill switch.
 * - setUserConsent(false) is an honest SDK signal, not a legal grant.
 */

import AsyncStorage from '@react-native-async-storage/async-storage'

import { ADS_CONSENT_STORAGE_KEY } from '@/src/ads/adsStorageKeys'
import { getActiveStoreConfig, getActiveStoreId } from '@/src/config/active-store'
import {
	CONSENT_POLICY_VERSION,
	type PurposeDecision,
} from './consent-types'
import {
	applyOptionalSdkPermissionsSync,
	type OptionalSdkPermissions,
} from './optional-sdk-sync'
import {
	canServeAdsUnderRegionalPolicy,
	resolveRegionalAdsPolicy,
	resolveYandexUserConsentForPolicy,
} from './regional-ads-policy'

export type RustoreAdsConsentState = {
	schemaVersion: 1
	policyVersion: number
	/** User saw monetization / personalization notice at least once. */
	monetizationNoticeSeen: boolean
	/** Personalization for MobileAds.setUserConsent. */
	yandexUserConsent: boolean
	/** Explicit personalization decision. Null means not yet answered. */
	personalizationDecision: PurposeDecision | null
	/** Analytics purpose — independent of ads personalization. */
	analyticsAllowed: boolean
	analyticsDecision: PurposeDecision | null
}

const DEFAULT_STATE: RustoreAdsConsentState = {
	schemaVersion: 1,
	policyVersion: CONSENT_POLICY_VERSION,
	monetizationNoticeSeen: false,
	yandexUserConsent: false,
	personalizationDecision: null,
	// Existing RuStore installs keep analytics on until the user turns it off.
	analyticsAllowed: true,
	analyticsDecision: null,
}

function decisionFromBoolean (
	value: boolean | undefined,
): PurposeDecision | null {
	if (value === true) {
		return 'granted'
	}
	if (value === false) {
		return 'denied'
	}
	return null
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
		const personalizationDecision =
			parsed.personalizationDecision === 'granted' ||
			parsed.personalizationDecision === 'denied'
				? parsed.personalizationDecision
				: parsed.monetizationNoticeSeen
					? decisionFromBoolean(parsed.yandexUserConsent)
					: null
		const analyticsDecision =
			parsed.analyticsDecision === 'granted' ||
			parsed.analyticsDecision === 'denied'
				? parsed.analyticsDecision
				: parsed.analyticsAllowed === undefined
					? null
					: decisionFromBoolean(parsed.analyticsAllowed)
		return {
			schemaVersion: 1,
			policyVersion:
				typeof parsed.policyVersion === 'number'
					? parsed.policyVersion
					: CONSENT_POLICY_VERSION,
			monetizationNoticeSeen: Boolean(parsed.monetizationNoticeSeen),
			yandexUserConsent: Boolean(parsed.yandexUserConsent),
			personalizationDecision,
			analyticsAllowed:
				parsed.analyticsAllowed === undefined
					? true
					: Boolean(parsed.analyticsAllowed),
			analyticsDecision,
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

function currentPolicy () {
	return resolveRegionalAdsPolicy({ storeId: getActiveStoreId() })
}

/**
 * Map persisted consent + store channel into optional SDK permissions.
 * adsAllowed is availability, never inferred from personalization alone.
 */
export function permissionsFromConsent (
	consent: RustoreAdsConsentState,
): OptionalSdkPermissions {
	const store = getActiveStoreConfig()
	const policy = currentPolicy()
	const adsDecisionReady = canServeAdsUnderRegionalPolicy(policy, {
		noticeSeen: consent.monetizationNoticeSeen,
		personalization: consent.personalizationDecision,
	})
	return {
		adsAllowed: store.optionalAdsEnabled && adsDecisionReady,
		analyticsAllowed:
			store.optionalAnalyticsEnabled && consent.analyticsAllowed,
		yandexUserConsent: resolveYandexUserConsentForPolicy(
			policy,
			consent.personalizationDecision,
			consent.monetizationNoticeSeen,
		),
	}
}

/** Load disk consent and publish to the sync bus (cold start). */
export async function bootstrapRustoreAdsConsent (): Promise<RustoreAdsConsentState> {
	const consent = await readRustoreAdsConsent()
	applyOptionalSdkPermissionsSync(permissionsFromConsent(consent))
	return consent
}

function withResolvedConsent (
	current: RustoreAdsConsentState,
	patch: Partial<RustoreAdsConsentState>,
): RustoreAdsConsentState {
	const next: RustoreAdsConsentState = {
		...current,
		...patch,
		schemaVersion: 1,
		policyVersion: CONSENT_POLICY_VERSION,
	}
	const policy = currentPolicy()
	next.yandexUserConsent = resolveYandexUserConsentForPolicy(
		policy,
		next.personalizationDecision,
		next.monetizationNoticeSeen,
	)
	return next
}

/**
 * Acknowledge monetization notice and optionally grant personalization.
 * Does not disable advertising when personalization is denied.
 */
export async function acknowledgeMonetizationNotice (options: {
	yandexUserConsent: boolean
	analyticsAllowed?: boolean
}): Promise<RustoreAdsConsentState> {
	const current = await readRustoreAdsConsent()
	const next = withResolvedConsent(current, {
		monetizationNoticeSeen: true,
		personalizationDecision: options.yandexUserConsent
			? 'granted'
			: 'denied',
		analyticsAllowed:
			options.analyticsAllowed ?? current.analyticsAllowed,
		analyticsDecision:
			options.analyticsAllowed == null
				? current.analyticsDecision
				: options.analyticsAllowed
					? 'granted'
					: 'denied',
	})
	await writeRustoreAdsConsent(next)
	applyOptionalSdkPermissionsSync(permissionsFromConsent(next))
	return next
}

/** Update personalization only — never flips adsAllowed off. */
export async function setPersonalizationConsent (
	granted: boolean,
): Promise<RustoreAdsConsentState> {
	const current = await readRustoreAdsConsent()
	const next = withResolvedConsent(current, {
		monetizationNoticeSeen: true,
		personalizationDecision: granted ? 'granted' : 'denied',
	})
	await writeRustoreAdsConsent(next)
	applyOptionalSdkPermissionsSync(permissionsFromConsent(next))
	return next
}

export async function setAnalyticsAllowed (
	allowed: boolean,
): Promise<RustoreAdsConsentState> {
	const current = await readRustoreAdsConsent()
	const next = withResolvedConsent(current, {
		analyticsAllowed: allowed,
		analyticsDecision: allowed ? 'granted' : 'denied',
	})
	await writeRustoreAdsConsent(next)
	applyOptionalSdkPermissionsSync(permissionsFromConsent(next))
	return next
}

export function isPlayConsentPending (
	consent: RustoreAdsConsentState,
): boolean {
	if (getActiveStoreId() !== 'googleplay') {
		return false
	}
	const policy = currentPolicy()
	return !canServeAdsUnderRegionalPolicy(policy, {
		noticeSeen: consent.monetizationNoticeSeen,
		personalization: consent.personalizationDecision,
	})
}
