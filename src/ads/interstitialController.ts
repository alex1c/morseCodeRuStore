/**
 * Interstitial opportunity controller — policy first, ready-ad present second.
 * Never loads from the network on the user navigation path.
 */

import { getSessionHistory } from '@/src/storage'
import type { SessionSource } from '@/src/domain/session-history'
import { trackAnalyticsEvent, ANALYTICS_EVENTS } from '@/src/analytics'
import { getActiveStoreId } from '@/src/config/active-store'
import { getOptionalSdkPermissions } from '@/src/privacy/optional-sdk-sync'

import {
	type AdOpportunity,
	isAdOpportunityLive,
} from './adOpportunity'
import {
	consumeLaunchOpportunity,
	evaluateInterstitialEligibility,
	markInterstitialShown,
	setMeaningfulSessionCount,
	type AdsSessionState,
	type InterstitialTrigger,
} from './adsSessionPolicy'
import { ADS_ELIGIBILITY_REASONS } from './eligibilityReasons'
import {
	isInterstitialReady,
	isInterstitialShowUnsafe,
	preloadInterstitialAd,
	presentReadyInterstitial,
} from './interstitialReadyStore'
import { isPlaybackProtected } from './playbackProtection'

const MEANINGFUL_SOURCES: SessionSource[] = [
	'lesson',
	'receive',
	'transmit',
	'daily',
	'quick',
]

export type ShowInterstitialResult =
	| { shown: true; missingTerminal?: boolean }
	| { shown: false; reason: string }

export function mergeInterstitialOutcome (
	current: AdsSessionState,
	outcome: Pick<
		AdsSessionState,
		| 'interstitialCountThisSession'
		| 'lastInterstitialAt'
		| 'pendingLaunchOpportunity'
	>,
): AdsSessionState {
	return {
		...current,
		interstitialCountThisSession: outcome.interstitialCountThisSession,
		lastInterstitialAt: outcome.lastInterstitialAt,
		pendingLaunchOpportunity: outcome.pendingLaunchOpportunity,
	}
}

export function countMeaningfulSessions (
	sources: { source: SessionSource }[],
): number {
	return sources.filter((s) => MEANINGFUL_SOURCES.includes(s.source)).length
}

async function loadMeaningfulSessionCount (): Promise<number> {
	try {
		const history = await getSessionHistory()
		return countMeaningfulSessions(history.sessions)
	} catch {
		return 0
	}
}

function withAudioProtection (state: AdsSessionState): AdsSessionState {
	if (state.isAudioActive || isPlaybackProtected()) {
		return { ...state, isAudioActive: true }
	}
	return state
}

/**
 * Attempt to present a ready interstitial when policy allows.
 * Never awaits network load. Not-ready → immediate skip + background preload.
 */
export async function tryShowInterstitial (
	state: AdsSessionState,
	trigger: InterstitialTrigger,
	options: {
		now?: number
		/** Test-only: inject present without native SDK. */
		showNative?: (unitId: string) => Promise<void>
		onAfterLoad?: () => void | Promise<void>
		shouldAbort?: () => boolean
		getCurrentState?: () => AdsSessionState
		showInProgress?: boolean
		sdkReady?: boolean
		opportunity?: AdOpportunity | null
		routeKey?: string | null
		correlationId?: string
		/** When false, do not start background preload on miss. */
		kickPreloadOnMiss?: boolean
	} = {},
): Promise<{ result: ShowInterstitialResult; state: AdsSessionState }> {
	const now = options.now ?? Date.now()
	const store = getActiveStoreId()
	const permissions = getOptionalSdkPermissions()
	const kickPreload = options.kickPreloadOnMiss !== false

	const meaningful = await loadMeaningfulSessionCount()
	let working = withAudioProtection(
		setMeaningfulSessionCount(state, meaningful),
	)

	trackAnalyticsEvent(ANALYTICS_EVENTS.AD_OPPORTUNITY, {
		store,
		format: 'interstitial',
		trigger,
		outcome: 'evaluated',
		result: options.correlationId,
	})

	const finishSkip = (
		reason: string,
		liveState: AdsSessionState,
	): { result: ShowInterstitialResult; state: AdsSessionState } => {
		trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_SKIPPED, {
			store,
			format: 'interstitial',
			trigger,
			outcome: reason,
			reason,
			result: options.correlationId,
		})
		if (kickPreload && reason === ADS_ELIGIBILITY_REASONS.AD_NOT_READY) {
			preloadInterstitialAd()
		}
		const next =
			trigger === 'launch_threshold'
				? mergeInterstitialOutcome(
					liveState,
					consumeLaunchOpportunity(liveState),
				)
				: liveState
		return {
			result: { shown: false, reason },
			state: setMeaningfulSessionCount(next, meaningful),
		}
	}

	if (isInterstitialShowUnsafe()) {
		return finishSkip(
			ADS_ELIGIBILITY_REASONS.SHOW_IN_PROGRESS,
			options.getCurrentState?.() ?? working,
		)
	}

	const decision = evaluateInterstitialEligibility(working, trigger, now, {
		adsAllowed: permissions.adsAllowed,
		sdkReady: options.sdkReady,
		showInProgress: options.showInProgress,
	})
	if (!decision.allowed) {
		return finishSkip(
			decision.reason,
			options.getCurrentState?.() ?? working,
		)
	}

	if (options.shouldAbort?.()) {
		return finishSkip(
			ADS_ELIGIBILITY_REASONS.CONSENT_PENDING,
			options.getCurrentState?.() ?? working,
		)
	}

	if (
		options.opportunity &&
		!isAdOpportunityLive(options.opportunity, {
			routeKey: options.routeKey,
		})
	) {
		return finishSkip(
			'STALE_OPPORTUNITY',
			options.getCurrentState?.() ?? working,
		)
	}

	// Test seam: injected showNative never loads — used by pure policy tests.
	if (options.showNative) {
		await options.onAfterLoad?.()
		const livePre = withAudioProtection(
			options.getCurrentState?.() ?? working,
		)
		const recheck = evaluateInterstitialEligibility(
			setMeaningfulSessionCount(livePre, meaningful),
			trigger,
			Date.now(),
			{
				adsAllowed: getOptionalSdkPermissions().adsAllowed,
				sdkReady: options.sdkReady,
				showInProgress: options.showInProgress,
			},
		)
		if (!recheck.allowed) {
			return finishSkip(recheck.reason, livePre)
		}
		if (
			options.opportunity &&
			!isAdOpportunityLive(options.opportunity, {
				routeKey: options.routeKey,
			})
		) {
			return finishSkip('STALE_OPPORTUNITY', livePre)
		}
		await options.showNative('test-unit')
		const live = options.getCurrentState?.() ?? working
		return {
			result: { shown: true },
			state: markInterstitialShown(live, Date.now()),
		}
	}

	if (!isInterstitialReady()) {
		return finishSkip(
			ADS_ELIGIBILITY_REASONS.AD_NOT_READY,
			options.getCurrentState?.() ?? working,
		)
	}

	const present = await presentReadyInterstitial({
		isOpportunityLive: () => {
			if (options.shouldAbort?.()) {
				return false
			}
			if (!options.opportunity) {
				return true
			}
			return isAdOpportunityLive(options.opportunity, {
				routeKey: options.routeKey,
			})
		},
		correlationId: options.correlationId,
		trigger,
	})

	const live = options.getCurrentState?.() ?? working

	if (present.kind === 'rejected') {
		if (present.reason === ADS_ELIGIBILITY_REASONS.AD_NOT_READY) {
			preloadInterstitialAd()
		}
		return finishSkip(present.reason, live)
	}

	// Conservative session-cap accounting for accepted fullscreen attempts,
	// including missing-terminal (impression may never arrive).
	if (present.countTowardSessionCap) {
		return {
			result: {
				shown: true,
				missingTerminal: present.missingTerminal,
			},
			state: markInterstitialShown(live, Date.now()),
		}
	}

	return finishSkip(ADS_ELIGIBILITY_REASONS.LOAD_FAILED, live)
}
