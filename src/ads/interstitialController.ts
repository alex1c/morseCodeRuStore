/**
 * Interstitial load/show controller — policy first, native second.
 * Failures never throw to product UI. Navigation continues regardless.
 */

import { getSessionHistory } from '@/src/storage'
import type { SessionSource } from '@/src/domain/session-history'
import { trackAnalyticsEvent, ANALYTICS_EVENTS } from '@/src/analytics'
import { getActiveStoreId } from '@/src/config/active-store'
import { resolveInterstitialUnitId } from '@/src/config/ads'
import { getOptionalSdkPermissions } from '@/src/privacy/optional-sdk-sync'

import {
	consumeLaunchOpportunity,
	evaluateInterstitialEligibility,
	markInterstitialShown,
	setMeaningfulSessionCount,
	type AdsSessionState,
	type InterstitialTrigger,
} from './adsSessionPolicy'
import { ADS_ELIGIBILITY_REASONS } from './eligibilityReasons'
import { normalizeAdErrorBucket, latencyBucketMs } from './errorBuckets'
import { presentInterstitialWithLifecycle } from './interstitialLifecycle'
import { loadYandexAds } from './yandexAdsNative'

const MEANINGFUL_SOURCES: SessionSource[] = [
	'lesson',
	'receive',
	'transmit',
	'daily',
	'quick',
]

export type ShowInterstitialResult =
	| { shown: true }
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

/**
 * Attempt to show one interstitial when policy allows.
 * Caller must merge returned state carefully with live session.
 */
export async function tryShowInterstitial (
	state: AdsSessionState,
	trigger: InterstitialTrigger,
	options: {
		now?: number
		showNative?: (unitId: string) => Promise<void>
		onAfterLoad?: () => void | Promise<void>
		shouldAbort?: () => boolean
		getCurrentState?: () => AdsSessionState
		showInProgress?: boolean
		sdkReady?: boolean
	} = {},
): Promise<{ result: ShowInterstitialResult; state: AdsSessionState }> {
	const now = options.now ?? Date.now()
	const store = getActiveStoreId()
	const permissions = getOptionalSdkPermissions()

	const meaningful = await loadMeaningfulSessionCount()
	let working = setMeaningfulSessionCount(state, meaningful)

	trackAnalyticsEvent(ANALYTICS_EVENTS.AD_OPPORTUNITY, {
		store,
		format: 'interstitial',
		trigger,
		outcome: 'evaluated',
	})

	const decision = evaluateInterstitialEligibility(working, trigger, now, {
		adsAllowed: permissions.adsAllowed,
		sdkReady: options.sdkReady,
		showInProgress: options.showInProgress,
	})
	if (!decision.allowed) {
		trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_SKIPPED, {
			store,
			format: 'interstitial',
			trigger,
			outcome: decision.reason,
			reason: decision.reason,
		})
		const live = options.getCurrentState?.() ?? working
		const next =
			trigger === 'launch_threshold'
				? mergeInterstitialOutcome(live, consumeLaunchOpportunity(live))
				: live
		return {
			result: { shown: false, reason: decision.reason },
			state: setMeaningfulSessionCount(next, meaningful),
		}
	}

	if (options.shouldAbort?.()) {
		const live = options.getCurrentState?.() ?? working
		return {
			result: {
				shown: false,
				reason: ADS_ELIGIBILITY_REASONS.CONSENT_PENDING,
			},
			state:
				trigger === 'launch_threshold'
					? mergeInterstitialOutcome(
						live,
						consumeLaunchOpportunity(live),
					)
					: live,
		}
	}

	const unitId = resolveInterstitialUnitId()
	if (!unitId) {
		trackAnalyticsEvent(ANALYTICS_EVENTS.AD_NO_FILL, {
			store,
			format: 'interstitial',
			trigger,
			outcome: ADS_ELIGIBILITY_REASONS.ADS_DISABLED,
			reason: ADS_ELIGIBILITY_REASONS.ADS_DISABLED,
		})
		const live = options.getCurrentState?.() ?? working
		return {
			result: {
				shown: false,
				reason: ADS_ELIGIBILITY_REASONS.ADS_DISABLED,
			},
			state:
				trigger === 'launch_threshold'
					? mergeInterstitialOutcome(
						live,
						consumeLaunchOpportunity(live),
					)
					: live,
		}
	}

	const requestStarted = Date.now()
	trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_REQUESTED, {
		store,
		format: 'interstitial',
		trigger,
		outcome: 'requested',
	})
	trackAnalyticsEvent(ANALYTICS_EVENTS.AD_REQUEST, {
		store,
		format: 'interstitial',
		trigger,
		outcome: 'requested',
	})

	try {
		if (options.showNative) {
			await options.onAfterLoad?.()
			const livePre = options.getCurrentState?.() ?? working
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
				trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_SKIPPED, {
					store,
					format: 'interstitial',
					trigger,
					outcome: recheck.reason,
					reason: recheck.reason,
				})
				return {
					result: { shown: false, reason: recheck.reason },
					state:
						trigger === 'launch_threshold'
							? mergeInterstitialOutcome(
								livePre,
								consumeLaunchOpportunity(livePre),
							)
							: livePre,
				}
			}
			await options.showNative(unitId)
			const live = options.getCurrentState?.() ?? working
			const shownState = markInterstitialShown(live, Date.now())
			trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_IMPRESSION, {
				store,
				format: 'interstitial',
				trigger,
				outcome: 'impressed',
				latency_bucket: latencyBucketMs(requestStarted),
			})
			return {
				result: { shown: true },
				state: shownState,
			}
		}

		const sdk = loadYandexAds()
		if (!sdk) {
			trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_FAILED, {
				store,
				format: 'interstitial',
				trigger,
				error_bucket: 'sdk_missing',
				outcome: ADS_ELIGIBILITY_REASONS.SDK_NOT_READY,
				reason: ADS_ELIGIBILITY_REASONS.SDK_NOT_READY,
			})
			const live = options.getCurrentState?.() ?? working
			return {
				result: {
					shown: false,
					reason: ADS_ELIGIBILITY_REASONS.SDK_NOT_READY,
				},
				state:
					trigger === 'launch_threshold'
						? mergeInterstitialOutcome(
							live,
							consumeLaunchOpportunity(live),
						)
						: live,
			}
		}

		const loader = await sdk.InterstitialAdLoader.create()
		const ad = await loader.loadAd({ adUnitId: unitId })
		trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_LOADED, {
			store,
			format: 'interstitial',
			trigger,
			outcome: 'loaded',
			latency_bucket: latencyBucketMs(requestStarted),
		})
		trackAnalyticsEvent(ANALYTICS_EVENTS.AD_LOADED, {
			store,
			format: 'interstitial',
			trigger,
			outcome: 'loaded',
			latency_bucket: latencyBucketMs(requestStarted),
		})

		await options.onAfterLoad?.()

		const livePreShow = options.getCurrentState?.() ?? working
		const recheck = evaluateInterstitialEligibility(
			setMeaningfulSessionCount(livePreShow, meaningful),
			trigger,
			Date.now(),
			{
				adsAllowed: getOptionalSdkPermissions().adsAllowed,
				sdkReady: options.sdkReady !== false,
				showInProgress: options.showInProgress,
			},
		)
		if (!recheck.allowed || options.shouldAbort?.()) {
			const reason = !recheck.allowed
				? recheck.reason
				: ADS_ELIGIBILITY_REASONS.CONSENT_PENDING
			trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_SKIPPED, {
				store,
				format: 'interstitial',
				trigger,
				outcome: reason,
				reason,
			})
			return {
				result: { shown: false, reason },
				state:
					trigger === 'launch_threshold'
						? mergeInterstitialOutcome(
							livePreShow,
							consumeLaunchOpportunity(livePreShow),
						)
						: livePreShow,
			}
		}

		const outcome = await presentInterstitialWithLifecycle(ad, {
			onShown: () => {
				trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_SHOWN, {
					store,
					format: 'interstitial',
					trigger,
					outcome: 'shown',
				})
			},
			onImpression: () => {
				trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_IMPRESSION, {
					store,
					format: 'interstitial',
					trigger,
					outcome: 'impressed',
				})
				trackAnalyticsEvent(ANALYTICS_EVENTS.AD_IMPRESSION, {
					store,
					format: 'interstitial',
					trigger,
					outcome: 'impressed',
				})
			},
			onDismissed: () => {
				trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_DISMISSED, {
					store,
					format: 'interstitial',
					trigger,
					outcome: 'dismissed',
				})
			},
			onFailedToShow: (error) => {
				trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_FAILED, {
					store,
					format: 'interstitial',
					trigger,
					error_bucket: normalizeAdErrorBucket(error),
					outcome: 'show_failed',
				})
			},
		})

		const live = options.getCurrentState?.() ?? working
		if (outcome.kind === 'dismissed' && outcome.shown) {
			return {
				result: { shown: true },
				state: markInterstitialShown(live, Date.now()),
			}
		}

		return {
			result: {
				shown: false,
				reason: ADS_ELIGIBILITY_REASONS.LOAD_FAILED,
			},
			state:
				trigger === 'launch_threshold'
					? mergeInterstitialOutcome(
						live,
						consumeLaunchOpportunity(live),
					)
					: live,
		}
	} catch (error) {
		const bucket = normalizeAdErrorBucket(error)
		trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_FAILED, {
			store,
			format: 'interstitial',
			trigger,
			error_bucket: bucket,
			outcome: bucket === 'no_fill' ? 'no_fill' : 'load_failed',
			reason: ADS_ELIGIBILITY_REASONS.LOAD_FAILED,
		})
		if (bucket === 'no_fill') {
			trackAnalyticsEvent(ANALYTICS_EVENTS.AD_NO_FILL, {
				store,
				format: 'interstitial',
				trigger,
				outcome: 'no_fill',
			})
		} else {
			trackAnalyticsEvent(ANALYTICS_EVENTS.AD_ERROR, {
				store,
				format: 'interstitial',
				trigger,
				error_bucket: bucket,
				outcome: 'error',
			})
		}
		const live = options.getCurrentState?.() ?? working
		return {
			result: {
				shown: false,
				reason: ADS_ELIGIBILITY_REASONS.LOAD_FAILED,
			},
			state:
				trigger === 'launch_threshold'
					? mergeInterstitialOutcome(
						live,
						consumeLaunchOpportunity(live),
					)
					: live,
		}
	}
}
