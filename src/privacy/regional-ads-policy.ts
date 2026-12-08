/**
 * First-party regional ads policy for Morse Trainer.
 *
 * Billing / Play Country is intentionally not used in this phase.
 * UNKNOWN is not treated as EEA and is not treated as consent.
 * setUserConsent(false) does not ban ad requests and is not a legal grant.
 */

import type { StoreId } from '@/src/config/store'
import type { PurposeDecision } from './consent-types'

export type PrivacyRegionCode =
	| 'RU'
	| 'EEA_UK_CH'
	| 'US'
	| 'OTHER'
	| 'UNKNOWN'

export type RegionalAdsMode =
	| 'STANDARD_AD_SUPPORTED'
	| 'CONSENT_REQUIRED'
	| 'REGIONAL_OPT_OUT_REQUIRED'
	| 'AVAILABILITY_FIRST'

export type RegionalAdsPolicyDecision = {
	mode: RegionalAdsMode
	region: PrivacyRegionCode
	storeId: StoreId
	/** First-run must record a decision before Play SDK init. */
	adsServingRequiresDecision: boolean
	personalizationRequiresExplicitGrant: boolean
	showPersonalizationControl: boolean
	showAnalyticsToggle: boolean
	firstRunShowsPersonalizationChoice: boolean
	defaultYandexUserConsent: boolean
	serveAdsWhenPersonalizationDenied: boolean
	notes: string
}

export function parsePrivacyRegionCode (
	raw: string | null | undefined,
): PrivacyRegionCode | null {
	if (raw == null) {
		return null
	}
	const normalized = raw.trim().toUpperCase()
	if (normalized === '' || normalized === 'AUTO') {
		return null
	}
	if (normalized === 'RU' || normalized === 'RUSSIA') {
		return 'RU'
	}
	if (
		normalized === 'EEA' ||
		normalized === 'EU' ||
		normalized === 'UK' ||
		normalized === 'CH' ||
		normalized === 'EEA_UK_CH'
	) {
		return 'EEA_UK_CH'
	}
	if (normalized === 'US' || normalized === 'USA') {
		return 'US'
	}
	if (normalized === 'OTHER' || normalized === 'TR') {
		return 'OTHER'
	}
	if (normalized === 'UNKNOWN') {
		return 'UNKNOWN'
	}
	return null
}

/** QA / owner override only. Never inferred from GPS or stored Play Country. */
export function readExplicitPrivacyRegionFromEnv (
	env?: NodeJS.ProcessEnv,
): PrivacyRegionCode | null {
	if (env) {
		return parsePrivacyRegionCode(env.EXPO_PUBLIC_PRIVACY_REGION)
	}
	return parsePrivacyRegionCode(process.env.EXPO_PUBLIC_PRIVACY_REGION)
}

export function resolvePrivacyRegion (input: {
	storeId: StoreId
	explicitRegion?: string | null
}): PrivacyRegionCode {
	const explicit = parsePrivacyRegionCode(input.explicitRegion)
	if (explicit) {
		return explicit
	}
	if (input.storeId === 'rustore') {
		return 'RU'
	}
	// Play Country via Billing is out of scope until separately agreed.
	return 'UNKNOWN'
}

export function resolveRegionalAdsPolicy (input: {
	storeId: StoreId
	explicitRegion?: string | null
}): RegionalAdsPolicyDecision {
	const region = resolvePrivacyRegion({
		storeId: input.storeId,
		explicitRegion:
			input.explicitRegion ?? readExplicitPrivacyRegionFromEnv(),
	})

	if (region === 'RU') {
		return {
			mode: 'STANDARD_AD_SUPPORTED',
			region,
			storeId: input.storeId,
			// Keep the current RuStore ad lifecycle: channel flag only.
			adsServingRequiresDecision: input.storeId === 'googleplay',
			personalizationRequiresExplicitGrant: false,
			showPersonalizationControl: true,
			showAnalyticsToggle: true,
			firstRunShowsPersonalizationChoice: false,
			defaultYandexUserConsent: true,
			serveAdsWhenPersonalizationDenied: true,
			notes: 'STANDARD: monetization notice does not equal personalization.',
		}
	}

	if (region === 'EEA_UK_CH') {
		return {
			mode: 'CONSENT_REQUIRED',
			region,
			storeId: input.storeId,
			adsServingRequiresDecision: true,
			personalizationRequiresExplicitGrant: true,
			showPersonalizationControl: true,
			showAnalyticsToggle: true,
			firstRunShowsPersonalizationChoice: true,
			defaultYandexUserConsent: false,
			serveAdsWhenPersonalizationDenied: true,
			notes:
				'CONSENT_REQUIRED: refuse → setUserConsent(false); ads may still request. ' +
				'setUserConsent(false) is not legal permission by itself.',
		}
	}

	if (region === 'US') {
		return {
			mode: 'REGIONAL_OPT_OUT_REQUIRED',
			region,
			storeId: input.storeId,
			adsServingRequiresDecision: true,
			personalizationRequiresExplicitGrant: false,
			showPersonalizationControl: true,
			showAnalyticsToggle: true,
			firstRunShowsPersonalizationChoice: false,
			defaultYandexUserConsent: true,
			serveAdsWhenPersonalizationDenied: true,
			notes: 'US-style opt-out after notice; withdrawal stays in settings.',
		}
	}

	return {
		mode: 'AVAILABILITY_FIRST',
		region,
		storeId: input.storeId,
		adsServingRequiresDecision: true,
		personalizationRequiresExplicitGrant: true,
		showPersonalizationControl: true,
		showAnalyticsToggle: true,
		// Variant B: Play first-run always offers an explicit personalization opt-in.
		firstRunShowsPersonalizationChoice: true,
		defaultYandexUserConsent: false,
		serveAdsWhenPersonalizationDenied: true,
		notes:
			'AVAILABILITY_FIRST / variant B: UNKNOWN ≠ EEA and UNKNOWN ≠ consent. ' +
			'Personalization stays false until an explicit grant; analytics is independent.',
	}
}

/**
 * Advertising availability after a durable first-run decision.
 * Personalization refusal is not a global ads kill switch.
 */
export function canServeAdsUnderRegionalPolicy (
	decision: RegionalAdsPolicyDecision,
	input: {
		noticeSeen: boolean
		personalization: PurposeDecision | null
	},
): boolean {
	if (!decision.adsServingRequiresDecision) {
		return true
	}
	if (!input.noticeSeen) {
		return false
	}
	if (decision.mode === 'CONSENT_REQUIRED') {
		return input.personalization != null
	}
	return true
}

export function resolveYandexUserConsentForPolicy (
	decision: RegionalAdsPolicyDecision,
	personalization: PurposeDecision | null,
	_noticeSeen: boolean,
): boolean {
	if (personalization === 'granted') {
		return true
	}
	if (personalization === 'denied') {
		// Explicit refusal always wins, including RuStore settings toggles.
		return false
	}
	// STANDARD / opt-out defaults apply without inventing a fake notice gate.
	// Requiring noticeSeen here wrongly forced RuStore personalization off forever.
	if (
		!decision.personalizationRequiresExplicitGrant &&
		decision.defaultYandexUserConsent
	) {
		return true
	}
	return false
}
