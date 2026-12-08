/**
 * Unified interstitial session policy (ForestMusic-safe UX).
 * Morse triggers differ from calendar; cooldown / cap / launch semantics match.
 */

import {
	isProductionAppIdentity,
	isQaAppIdentity,
	resolveAuthoritativeAppVariant,
} from '@/src/config/app-identity'

import {
	INTERSTITIAL_GLOBAL_COOLDOWN_MS,
	INTERSTITIAL_MAX_PER_SESSION,
	MIN_MEANINGFUL_SESSIONS_FOR_INTERSTITIAL,
} from './adsMonetizationParams'
import {
	ADS_ELIGIBILITY_REASONS,
	type AdsEligibilityReason,
} from './eligibilityReasons'
import { isPlaybackProtected } from './playbackProtection'

export {
	INTERSTITIAL_GLOBAL_COOLDOWN_MS,
	INTERSTITIAL_MAX_PER_SESSION,
} from './adsMonetizationParams'

/** Morse-native interstitial triggers (not calendar share-return). */
export type InterstitialTrigger =
	| 'result_home'
	| 'result_next_lesson'
	| 'result_retry'
	| 'result_mode_switch'
	| 'daily_result_continue'
	| 'launch_threshold'

export type AdsSessionState = {
	startedAt: number
	interactionCount: number
	interstitialCountThisSession: number
	lastInterstitialAt: number | null
	isFirstLaunchSession: boolean
	protectedDepth: number
	isOnboardingActive: boolean
	isAppActive: boolean
	isKeyboardVisible: boolean
	pendingLaunchOpportunity: boolean
	/** Morse: active lesson / receive / transmit session. */
	isTrainingActive: boolean
	/** Morse: audio / vibration / torch Morse output playing. */
	isAudioActive: boolean
	/**
	 * Completed meaningful sessions observed for first-training protection.
	 * Updated by controller from session history before eligibility.
	 */
	meaningfulSessionCount: number
}

export type InterstitialDecision =
	| { allowed: true }
	| { allowed: false; reason: AdsEligibilityReason }

export function getInterstitialGlobalCooldownMs (): number {
	const variant = resolveAuthoritativeAppVariant()
	if (isProductionAppIdentity(variant)) {
		return INTERSTITIAL_GLOBAL_COOLDOWN_MS
	}
	if (isQaAppIdentity(variant)) {
		const forced = Number(process.env.EXPO_PUBLIC_QA_INTERSTITIAL_COOLDOWN_MS)
		if (
			Number.isFinite(forced) &&
			forced >= 0 &&
			forced <= INTERSTITIAL_GLOBAL_COOLDOWN_MS
		) {
			return Math.floor(forced)
		}
	}
	return INTERSTITIAL_GLOBAL_COOLDOWN_MS
}

const PRIMARY_TRIGGERS: ReadonlySet<InterstitialTrigger> = new Set([
	'result_home',
	'result_next_lesson',
	'result_retry',
	'result_mode_switch',
	'daily_result_continue',
	'launch_threshold',
])

export function createAdsSessionState (
	options: {
		now?: number
		isFirstLaunchSession?: boolean
	} = {},
): AdsSessionState {
	return {
		startedAt: options.now ?? Date.now(),
		interactionCount: 0,
		interstitialCountThisSession: 0,
		lastInterstitialAt: null,
		isFirstLaunchSession: options.isFirstLaunchSession ?? false,
		protectedDepth: 0,
		isOnboardingActive: false,
		isAppActive: true,
		isKeyboardVisible: false,
		pendingLaunchOpportunity: false,
		isTrainingActive: false,
		isAudioActive: false,
		meaningfulSessionCount: 0,
	}
}

export function recordAdsInteraction (
	state: AdsSessionState,
	amount: number = 1,
): AdsSessionState {
	return {
		...state,
		interactionCount: state.interactionCount + amount,
	}
}

export function markInterstitialShown (
	state: AdsSessionState,
	now: number = Date.now(),
): AdsSessionState {
	return {
		...state,
		interstitialCountThisSession: state.interstitialCountThisSession + 1,
		lastInterstitialAt: now,
		pendingLaunchOpportunity: false,
	}
}

export function consumeLaunchOpportunity (
	state: AdsSessionState,
): AdsSessionState {
	return {
		...state,
		pendingLaunchOpportunity: false,
	}
}

export function setPendingLaunchOpportunity (
	state: AdsSessionState,
	pending: boolean,
): AdsSessionState {
	return {
		...state,
		pendingLaunchOpportunity: pending,
	}
}

export function enterProtectedFlow (state: AdsSessionState): AdsSessionState {
	return {
		...state,
		protectedDepth: state.protectedDepth + 1,
	}
}

export function exitProtectedFlow (state: AdsSessionState): AdsSessionState {
	return {
		...state,
		protectedDepth: Math.max(0, state.protectedDepth - 1),
	}
}

export function setOnboardingActive (
	state: AdsSessionState,
	active: boolean,
): AdsSessionState {
	return {
		...state,
		isOnboardingActive: active,
	}
}

export function setAppActive (
	state: AdsSessionState,
	active: boolean,
): AdsSessionState {
	return {
		...state,
		isAppActive: active,
	}
}

export function setKeyboardVisible (
	state: AdsSessionState,
	visible: boolean,
): AdsSessionState {
	return {
		...state,
		isKeyboardVisible: visible,
	}
}

export function setTrainingActiveFlag (
	state: AdsSessionState,
	active: boolean,
): AdsSessionState {
	return {
		...state,
		isTrainingActive: active,
	}
}

export function setAudioActiveFlag (
	state: AdsSessionState,
	active: boolean,
): AdsSessionState {
	return {
		...state,
		isAudioActive: active,
	}
}

export function setMeaningfulSessionCount (
	state: AdsSessionState,
	count: number,
): AdsSessionState {
	return {
		...state,
		meaningfulSessionCount: Math.max(0, Math.floor(count)),
	}
}

/**
 * Decide whether an interstitial may show for a primary Morse trigger.
 */
export function evaluateInterstitialEligibility (
	state: AdsSessionState,
	trigger: InterstitialTrigger | string,
	now: number = Date.now(),
	options: {
		adsAllowed?: boolean
		sdkReady?: boolean
		showInProgress?: boolean
	} = {},
): InterstitialDecision {
	if (!PRIMARY_TRIGGERS.has(trigger as InterstitialTrigger)) {
		return {
			allowed: false,
			reason: ADS_ELIGIBILITY_REASONS.UNSUPPORTED_TRIGGER,
		}
	}
	if (options.adsAllowed === false) {
		return { allowed: false, reason: ADS_ELIGIBILITY_REASONS.ADS_DISABLED }
	}
	if (options.sdkReady === false) {
		return { allowed: false, reason: ADS_ELIGIBILITY_REASONS.SDK_NOT_READY }
	}
	if (options.showInProgress === true) {
		return {
			allowed: false,
			reason: ADS_ELIGIBILITY_REASONS.SHOW_IN_PROGRESS,
		}
	}
	if (state.isFirstLaunchSession) {
		return {
			allowed: false,
			reason: ADS_ELIGIBILITY_REASONS.FIRST_LAUNCH_SESSION,
		}
	}
	if (state.isOnboardingActive) {
		return { allowed: false, reason: ADS_ELIGIBILITY_REASONS.ONBOARDING }
	}
	if (state.protectedDepth > 0) {
		return {
			allowed: false,
			reason: ADS_ELIGIBILITY_REASONS.PROTECTED_FLOW,
		}
	}
	if (!state.isAppActive) {
		return {
			allowed: false,
			reason: ADS_ELIGIBILITY_REASONS.APP_BACKGROUND,
		}
	}
	if (state.isKeyboardVisible) {
		return {
			allowed: false,
			reason: ADS_ELIGIBILITY_REASONS.KEYBOARD_VISIBLE,
		}
	}
	if (state.isTrainingActive) {
		return {
			allowed: false,
			reason: ADS_ELIGIBILITY_REASONS.TRAINING_ACTIVE,
		}
	}
	// Sync token protection must win over stale React session flags.
	if (state.isAudioActive || isPlaybackProtected()) {
		return { allowed: false, reason: ADS_ELIGIBILITY_REASONS.AUDIO_ACTIVE }
	}
	if (state.meaningfulSessionCount < MIN_MEANINGFUL_SESSIONS_FOR_INTERSTITIAL) {
		return {
			allowed: false,
			reason: ADS_ELIGIBILITY_REASONS.FIRST_TRAINING_PROTECTED,
		}
	}
	if (state.interstitialCountThisSession >= INTERSTITIAL_MAX_PER_SESSION) {
		return { allowed: false, reason: ADS_ELIGIBILITY_REASONS.SESSION_CAP }
	}
	if (
		state.lastInterstitialAt != null &&
		now - state.lastInterstitialAt < getInterstitialGlobalCooldownMs()
	) {
		return { allowed: false, reason: ADS_ELIGIBILITY_REASONS.COOLDOWN }
	}
	if (trigger === 'launch_threshold' && !state.pendingLaunchOpportunity) {
		return {
			allowed: false,
			reason: ADS_ELIGIBILITY_REASONS.NO_LAUNCH_OPPORTUNITY,
		}
	}
	return { allowed: true }
}
