/**
 * Preload-first interstitial store.
 * User transitions never wait on network load — only show a ready creative
 * or skip immediately and kick background preload.
 */

import { trackAnalyticsEvent, ANALYTICS_EVENTS } from '@/src/analytics'
import { getActiveStoreId } from '@/src/config/active-store'
import { resolveInterstitialUnitId } from '@/src/config/ads'
import { getOptionalSdkPermissions } from '@/src/privacy/optional-sdk-sync'

import { normalizeAdErrorBucket, latencyBucketMs } from './errorBuckets'
import {
	presentInterstitialWithLifecycle,
	type InterstitialAdLike,
} from './interstitialLifecycle'
import { loadYandexAds } from './yandexAdsNative'
import { ADS_ELIGIBILITY_REASONS } from './eligibilityReasons'

export type InterstitialStorePhase =
	| 'idle'
	| 'loading'
	| 'ready'
	| 'showing'
	| 'retry_wait'
	| 'unsafe'
	| 'disposed'

type StoreListener = (phase: InterstitialStorePhase) => void

let phase: InterstitialStorePhase = 'idle'
let readyAd: InterstitialAdLike | null = null
let loadGeneration = 0
let disposed = false
let retryTimer: ReturnType<typeof setTimeout> | null = null
const listeners = new Set<StoreListener>()

/** After show accepted but no terminal callback — block further shows. */
let unsafeFullscreen = false

function setPhase (next: InterstitialStorePhase): void {
	phase = next
	for (const listener of listeners) {
		listener(next)
	}
}

export function getInterstitialStorePhase (): InterstitialStorePhase {
	return phase
}

export function isInterstitialReady (): boolean {
	return phase === 'ready' && readyAd != null && !unsafeFullscreen
}

export function isInterstitialShowUnsafe (): boolean {
	return unsafeFullscreen || phase === 'unsafe'
}

export function subscribeInterstitialStore (
	listener: StoreListener,
): () => void {
	listeners.add(listener)
	listener(phase)
	return () => {
		listeners.delete(listener)
	}
}

function clearRetryTimer (): void {
	if (retryTimer != null) {
		clearTimeout(retryTimer)
		retryTimer = null
	}
}

/**
 * Background preload. Safe to call repeatedly — single-flight.
 * Never awaited on the user navigation path.
 */
export function preloadInterstitialAd (options: {
	force?: boolean
} = {}): void {
	if (disposed || unsafeFullscreen) {
		return
	}
	if (!getOptionalSdkPermissions().adsAllowed) {
		return
	}
	if (phase === 'loading' || phase === 'ready' || phase === 'showing') {
		if (!options.force) {
			return
		}
	}
	if (phase === 'retry_wait' && !options.force) {
		return
	}

	const unitId = resolveInterstitialUnitId()
	const store = getActiveStoreId()
	if (!unitId) {
		trackAnalyticsEvent(ANALYTICS_EVENTS.AD_NO_FILL, {
			store,
			format: 'interstitial',
			outcome: ADS_ELIGIBILITY_REASONS.ADS_DISABLED,
			reason: ADS_ELIGIBILITY_REASONS.ADS_DISABLED,
		})
		return
	}

	const sdk = loadYandexAds()
	if (!sdk) {
		trackAnalyticsEvent(ANALYTICS_EVENTS.AD_ERROR, {
			store,
			format: 'interstitial',
			outcome: 'sdk_unavailable',
			reason: ADS_ELIGIBILITY_REASONS.SDK_NOT_READY,
			error_bucket: 'sdk_missing',
		})
		return
	}

	clearRetryTimer()
	const generation = ++loadGeneration
	readyAd = null
	setPhase('loading')
	const started = Date.now()

	trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_REQUESTED, {
		store,
		format: 'interstitial',
		outcome: 'preload_requested',
		result: 'preload_requested',
	})
	trackAnalyticsEvent(ANALYTICS_EVENTS.AD_REQUEST, {
		store,
		format: 'interstitial',
		outcome: 'preload_requested',
	})

	void (async () => {
		try {
			const loader = await sdk.InterstitialAdLoader.create()
			const ad = await loader.loadAd({ adUnitId: unitId })
			if (disposed || generation !== loadGeneration) {
				return
			}
			readyAd = ad
			setPhase('ready')
			trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_LOADED, {
				store,
				format: 'interstitial',
				outcome: 'preload_loaded',
				result: 'ready',
				latency_bucket: latencyBucketMs(started),
			})
			trackAnalyticsEvent(ANALYTICS_EVENTS.AD_LOADED, {
				store,
				format: 'interstitial',
				outcome: 'preload_loaded',
				latency_bucket: latencyBucketMs(started),
			})
		} catch (error) {
			if (disposed || generation !== loadGeneration) {
				return
			}
			readyAd = null
			const bucket = normalizeAdErrorBucket(error)
			trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_FAILED, {
				store,
				format: 'interstitial',
				outcome: 'preload_failed',
				error_bucket: bucket,
				reason: ADS_ELIGIBILITY_REASONS.LOAD_FAILED,
			})
			if (bucket === 'no_fill') {
				trackAnalyticsEvent(ANALYTICS_EVENTS.AD_NO_FILL, {
					store,
					format: 'interstitial',
					outcome: 'no_fill',
				})
			}
			setPhase('retry_wait')
			retryTimer = setTimeout(() => {
				retryTimer = null
				if (!disposed && !unsafeFullscreen) {
					preloadInterstitialAd({ force: true })
				}
			}, 30_000)
		}
	})()
}

export type PresentReadyResult =
	| {
			kind: 'shown'
			impressed: boolean
			dismissed: boolean
			missingTerminal: boolean
			/** Policy may count this as a fullscreen attempt even without impression. */
			countTowardSessionCap: boolean
	  }
	| { kind: 'rejected'; reason: string }

/**
 * Present the currently ready ad. Never loads.
 * Uses a single show() via presentInterstitialWithLifecycle.
 */
export async function presentReadyInterstitial (options: {
	isOpportunityLive: () => boolean
	correlationId?: string
	trigger?: string
	terminalTimeoutMs?: number
}): Promise<PresentReadyResult> {
	const store = getActiveStoreId()
	const trigger = options.trigger
	const correlation = options.correlationId
	const terminalTimeoutMs = options.terminalTimeoutMs ?? 120_000

	if (unsafeFullscreen || phase === 'unsafe') {
		return {
			kind: 'rejected',
			reason: ADS_ELIGIBILITY_REASONS.SHOW_IN_PROGRESS,
		}
	}
	if (phase !== 'ready' || !readyAd) {
		trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_SKIPPED, {
			store,
			format: 'interstitial',
			trigger,
			outcome: ADS_ELIGIBILITY_REASONS.AD_NOT_READY,
			reason: ADS_ELIGIBILITY_REASONS.AD_NOT_READY,
			result: correlation,
		})
		return {
			kind: 'rejected',
			reason: ADS_ELIGIBILITY_REASONS.AD_NOT_READY,
		}
	}
	if (!options.isOpportunityLive()) {
		trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_SKIPPED, {
			store,
			format: 'interstitial',
			trigger,
			outcome: 'STALE_OPPORTUNITY',
			reason: 'STALE_OPPORTUNITY',
			result: correlation,
		})
		return { kind: 'rejected', reason: 'STALE_OPPORTUNITY' }
	}

	const ad = readyAd
	readyAd = null
	setPhase('showing')

	trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_SHOWN, {
		store,
		format: 'interstitial',
		trigger,
		outcome: 'show_attempted',
		result: correlation,
	})

	try {
		const raced = await Promise.race([
			presentInterstitialWithLifecycle(ad, {
				onShown: () => {
					trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_SHOWN, {
						store,
						format: 'interstitial',
						trigger,
						outcome: 'shown',
						result: correlation,
					})
				},
				onImpression: () => {
					trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_IMPRESSION, {
						store,
						format: 'interstitial',
						trigger,
						outcome: 'impressed',
						result: correlation,
					})
					trackAnalyticsEvent(ANALYTICS_EVENTS.AD_IMPRESSION, {
						store,
						format: 'interstitial',
						trigger,
						outcome: 'impressed',
						result: correlation,
					})
				},
				onDismissed: () => {
					trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_DISMISSED, {
						store,
						format: 'interstitial',
						trigger,
						outcome: 'dismissed',
						result: correlation,
					})
				},
				onFailedToShow: (error) => {
					trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_FAILED, {
						store,
						format: 'interstitial',
						trigger,
						error_bucket: normalizeAdErrorBucket(error),
						outcome: 'show_failed',
						result: correlation,
					})
				},
			}).then((outcome) => ({ kind: 'lifecycle' as const, outcome })),
			new Promise<{ kind: 'terminal_timeout' }>((resolve) => {
				setTimeout(
					() => resolve({ kind: 'terminal_timeout' }),
					terminalTimeoutMs,
				)
			}),
		])

		if (raced.kind === 'terminal_timeout') {
			unsafeFullscreen = true
			setPhase('unsafe')
			trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_FAILED, {
				store,
				format: 'interstitial',
				trigger,
				outcome: 'missing_terminal',
				error_bucket: 'timeout',
				reason: ADS_ELIGIBILITY_REASONS.AD_STALE,
				result: correlation,
			})
			return {
				kind: 'shown',
				impressed: false,
				dismissed: false,
				missingTerminal: true,
				countTowardSessionCap: true,
			}
		}

		if (raced.outcome.kind === 'failed_to_show') {
			setPhase('idle')
			preloadInterstitialAd({ force: true })
			return {
				kind: 'rejected',
				reason: ADS_ELIGIBILITY_REASONS.LOAD_FAILED,
			}
		}

		setPhase('idle')
		preloadInterstitialAd({ force: true })
		return {
			kind: 'shown',
			impressed: raced.outcome.impressed,
			dismissed: true,
			missingTerminal: false,
			countTowardSessionCap: true,
		}
	} catch (error) {
		trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_FAILED, {
			store,
			format: 'interstitial',
			trigger,
			error_bucket: normalizeAdErrorBucket(error),
			outcome: 'show_rejected',
			result: correlation,
		})
		setPhase('idle')
		preloadInterstitialAd({ force: true })
		return {
			kind: 'rejected',
			reason: ADS_ELIGIBILITY_REASONS.LOAD_FAILED,
		}
	}
}

export function invalidateReadyInterstitial (): void {
	loadGeneration += 1
	readyAd = null
	clearRetryTimer()
	if (phase !== 'showing' && phase !== 'unsafe') {
		setPhase('idle')
	}
}

export function disposeInterstitialStore (): void {
	disposed = true
	loadGeneration += 1
	clearRetryTimer()
	readyAd = null
	setPhase('disposed')
}

/** Re-open after dispose (provider remount / ads re-allowed). */
export function reopenInterstitialStore (): void {
	disposed = false
	unsafeFullscreen = false
	loadGeneration = 0
	clearRetryTimer()
	readyAd = null
	setPhase('idle')
}

export function resetInterstitialStoreForTests (): void {
	reopenInterstitialStore()
	listeners.clear()
}

/** Test helper — inject a ready ad without native SDK. */
export function injectReadyInterstitialForTests (
	ad: InterstitialAdLike,
): void {
	disposed = false
	unsafeFullscreen = false
	readyAd = ad
	setPhase('ready')
}
