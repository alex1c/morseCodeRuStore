/**
 * Preload-first interstitial store (Phase R1.2).
 *
 * User transitions never wait on network load.
 * Fullscreen ownership is process-level — provider remount does NOT clear unsafe.
 * Load/show generations are monotonic and never reuse after reopen.
 */

import { trackAnalyticsEvent, ANALYTICS_EVENTS } from '@/src/analytics'
import { getActiveStoreId } from '@/src/config/active-store'
import { resolveInterstitialUnitId } from '@/src/config/ads'
import { getOptionalSdkPermissions } from '@/src/privacy/optional-sdk-sync'

import { normalizeAdErrorBucket, latencyBucketMs } from './errorBuckets'
import type { InterstitialAdLike } from './interstitialLifecycle'
import { loadYandexAds, type YandexAdsBridge } from './yandexAdsNative'
import { ADS_ELIGIBILITY_REASONS } from './eligibilityReasons'

/** Total budget for InterstitialAdLoader.create + loadAd. */
export const INTERSTITIAL_PRELOAD_TIMEOUT_MS = 30_000
/** Retry delay after preload failure/timeout. */
export const INTERSTITIAL_PRELOAD_RETRY_MS = 30_000
/** Wait for dismiss/failed-to-show after show() accepted. */
export const INTERSTITIAL_TERMINAL_TIMEOUT_MS = 120_000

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
/** Monotonic — never reset to 0 on reopen (R11-04). */
let loadGeneration = 0
/** Monotonic show instance id for terminal ownership (R11-01). */
let showGeneration = 0
let activeShowGeneration = 0
let disposed = false
let retryTimer: ReturnType<typeof setTimeout> | null = null
let preloadWatchdog: ReturnType<typeof setTimeout> | null = null
type Loader = Awaited<ReturnType<YandexAdsBridge['InterstitialAdLoader']['create']>>
let cachedLoader: Loader | null = null
let creatingLoader: Promise<Loader> | null = null
let loaderEpoch = 0
let appActive = true
let runtimeReady = false
// Cancellation in RN 8.7.0 may leave the JS Promise pending. Keep a hard bound.
const unresolvedLoads = new Set<symbol>()
const cancelledLoads = new Set<symbol>()
const MAX_UNRESOLVED_LOADS = 2

function cancelNativeLoad (): void {
	const needsCancellation = [...unresolvedLoads].some(id => !cancelledLoads.has(id))
	if (!cachedLoader || !needsCancellation) return
	for (const id of unresolvedLoads) cancelledLoads.add(id)
	try { void cachedLoader?.cancelLoading?.().catch(() => undefined) } catch { /* best effort */ }
}
function resumeAfterSettlement (): void {
	if (!disposed && appActive && !activeShowGeneration && !unsafeFullscreen &&
		phase === 'retry_wait' && retryTimer == null) preloadInterstitialAd({ force: true })
}
function getLoader (sdk: YandexAdsBridge): Promise<Loader> {
	if (cachedLoader) return Promise.resolve(cachedLoader)
	if (creatingLoader) return creatingLoader
	const epoch = loaderEpoch
	creatingLoader = sdk.InterstitialAdLoader.create().then(loader => {
		if (epoch === loaderEpoch) {
			cachedLoader = loader
			creatingLoader = null
			queueMicrotask(resumeAfterSettlement)
		} else {
			try { void loader.cancelLoading?.().catch(() => undefined) } catch { /* stale test/runtime */ }
		}
		return loader
	}, error => {
		if (epoch === loaderEpoch) creatingLoader = null
		throw error
	})
	return creatingLoader
}
const listeners = new Set<StoreListener>()

/**
 * Process-level fullscreen uncertainty. Independent of React provider lifecycle.
 * Cleared only by a terminal callback for the matching show generation,
 * or by test reset — never by remount/consent/foreground alone.
 */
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

export function getInterstitialLoadGenerationForTests (): number {
	return loadGeneration
}

export function isInterstitialReady (): boolean {
	return phase === 'ready' && readyAd != null && !unsafeFullscreen
}

export function isInterstitialShowUnsafe (): boolean {
	return activeShowGeneration !== 0 || unsafeFullscreen || phase === 'unsafe'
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

function clearPreloadWatchdog (): void {
	if (preloadWatchdog != null) {
		clearTimeout(preloadWatchdog)
		preloadWatchdog = null
	}
}

function schedulePreloadRetry (reason: string): void {
	clearRetryTimer()
	setPhase('retry_wait')
	trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_FAILED, {
		store: getActiveStoreId(),
		format: 'interstitial',
		outcome: 'preload_retry_scheduled',
		reason,
		error_bucket: reason === 'preload_timeout' ? 'timeout' : 'sdk_error',
	})
	if (!appActive || disposed || unresolvedLoads.size >= MAX_UNRESOLVED_LOADS) return
	retryTimer = setTimeout(() => {
		retryTimer = null
		if (!disposed && appActive && !unsafeFullscreen && !activeShowGeneration) {
			preloadInterstitialAd({ force: true })
		}
	}, INTERSTITIAL_PRELOAD_RETRY_MS)
}

/**
 * Clear unsafe only when the matching show instance delivers a terminal event.
 * Does not auto-continue any cancelled user opportunity.
 */
function recoverFromUnsafeTerminal (
	showGen: number,
	outcome: 'dismissed' | 'failed_to_show',
): void {
	if (showGen !== activeShowGeneration) {
		return
	}
	if (!unsafeFullscreen && phase !== 'unsafe') {
		return
	}
	unsafeFullscreen = false
	activeShowGeneration = 0
	trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_DISMISSED, {
		store: getActiveStoreId(),
		format: 'interstitial',
		outcome: outcome === 'dismissed' ? 'late_recover' : 'late_fail_recover',
		result: `show-${showGen}`,
	})
	if (!disposed) {
		setPhase('idle')
		preloadInterstitialAd({ force: true })
	}
}

/**
 * Background preload. Safe to call repeatedly — single-flight.
 * Never awaited on the user navigation path.
 */
export function preloadInterstitialAd (options: {
	force?: boolean
} = {}): void {
	if (disposed || !runtimeReady || !appActive || unsafeFullscreen || activeShowGeneration !== 0) {
		return
	}
	if (!getOptionalSdkPermissions().adsAllowed) {
		return
	}
	if (phase === 'loading' || phase === 'ready' || phase === 'showing') return
	if (phase === 'retry_wait' && !options.force) {
		return
	}
	if (phase === 'unsafe') {
		return
	}

	if (unresolvedLoads.size >= MAX_UNRESOLVED_LOADS || creatingLoader) {
		setPhase('retry_wait')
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
	clearPreloadWatchdog()
	const generation = ++loadGeneration
	readyAd = null
	setPhase('loading')
	const started = Date.now()

	trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_REQUESTED, {
		store,
		format: 'interstitial',
		outcome: 'preload_requested',
		result: `load-${generation}`,
	})
	trackAnalyticsEvent(ANALYTICS_EVENTS.AD_REQUEST, {
		store,
		format: 'interstitial',
		outcome: 'preload_requested',
	})

	let timedOut = false
	preloadWatchdog = setTimeout(() => {
		preloadWatchdog = null
		if (disposed || generation !== loadGeneration) {
			return
		}
		timedOut = true
		// Invalidate this load operation — late success/failure ignored.
		loadGeneration += 1
		cancelNativeLoad()
		readyAd = null
		trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_FAILED, {
			store,
			format: 'interstitial',
			outcome: 'preload_timeout',
			error_bucket: 'timeout',
			reason: ADS_ELIGIBILITY_REASONS.LOAD_FAILED,
			result: `load-${generation}`,
		})
		if (!unsafeFullscreen) {
			schedulePreloadRetry('preload_timeout')
		}
	}, INTERSTITIAL_PRELOAD_TIMEOUT_MS)

	void (async () => {
		try {
			const loader = await getLoader(sdk)
			if (timedOut || disposed || generation !== loadGeneration) {
				return
			}
			const pending = Symbol('native-load')
			unresolvedLoads.add(pending)
			let ad: InterstitialAdLike
			try {
				ad = await loader.loadAd({ adUnitId: unitId })
			} finally {
				unresolvedLoads.delete(pending)
				cancelledLoads.delete(pending)
				queueMicrotask(resumeAfterSettlement)
			}
			if (timedOut || disposed || generation !== loadGeneration) {
				return
			}
			clearPreloadWatchdog()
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
			if (timedOut || disposed || generation !== loadGeneration) {
				return
			}
			clearPreloadWatchdog()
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
			schedulePreloadRetry('preload_failed')
		}
	})()
}

/**
 * Discriminated present result — continuation safety is explicit (R11-01).
 */
export type PresentReadyResult =
	| {
			kind: 'not_shown'
			reason: string
			continuation: 'safe' | 'unsafe'
	  }
	| {
			kind: 'completed'
			impressed: boolean
			continuation: 'safe'
			countTowardSessionCap: boolean
	  }
	| {
			kind: 'fullscreen_unknown'
			continuation: 'unsafe'
			countTowardSessionCap: boolean
	  }

/**
 * Present the currently ready ad. Never loads.
 * Lifecycle listeners survive terminal-timeout so late dismiss recovers unsafe.
 */
export async function presentReadyInterstitial (options: {
	isOpportunityLive: () => boolean
	finalEligibility?: () =>
		| { allowed: true }
		| { allowed: false; reason: string }
	correlationId?: string
	trigger?: string
	terminalTimeoutMs?: number
}): Promise<PresentReadyResult> {
	const store = getActiveStoreId()
	const trigger = options.trigger
	const correlation = options.correlationId
	const terminalTimeoutMs =
		options.terminalTimeoutMs ?? INTERSTITIAL_TERMINAL_TIMEOUT_MS

	if (activeShowGeneration !== 0 || unsafeFullscreen || phase === 'unsafe') {
		return {
			kind: 'not_shown',
			reason: 'FULLSCREEN_UNSAFE',
			continuation: 'unsafe',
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
			kind: 'not_shown',
			reason: ADS_ELIGIBILITY_REASONS.AD_NOT_READY,
			continuation: 'safe',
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
		return {
			kind: 'not_shown',
			reason: 'STALE_OPPORTUNITY',
			continuation: 'safe',
		}
	}

	if (options.finalEligibility) {
		const live = options.finalEligibility()
		if (!live.allowed) {
			trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_SKIPPED, {
				store,
				format: 'interstitial',
				trigger,
				outcome: live.reason,
				reason: live.reason,
				result: correlation,
			})
			return {
				kind: 'not_shown',
				reason: live.reason,
				continuation: 'safe',
			}
		}
	}

	const ad = readyAd
	readyAd = null
	const showGen = ++showGeneration
	activeShowGeneration = showGen
	setPhase('showing')

	trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_SHOWN, {
		store,
		format: 'interstitial',
		trigger,
		outcome: 'show_attempted',
		result: correlation ?? `show-${showGen}`,
	})

	let wasShown = false
	let wasImpressed = false
	let awaiterSettled = false
	let resolveAwaiter!: (result: PresentReadyResult) => void
	const awaiter = new Promise<PresentReadyResult>((resolve) => {
		resolveAwaiter = resolve
	})

	const settleAwaiter = (result: PresentReadyResult) => {
		if (awaiterSettled) {
			return
		}
		awaiterSettled = true
		resolveAwaiter(result)
	}

	const onTerminal = (
		kind: 'dismissed' | 'failed_to_show',
		error?: unknown,
	) => {
		if (showGen !== activeShowGeneration) {
			return
		}

		if (kind === 'dismissed') {
			trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_DISMISSED, {
				store,
				format: 'interstitial',
				trigger,
				outcome: 'dismissed',
				result: correlation ?? `show-${showGen}`,
			})
		} else {
			trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_FAILED, {
				store,
				format: 'interstitial',
				trigger,
				error_bucket: normalizeAdErrorBucket(error),
				outcome: 'show_failed',
				result: correlation ?? `show-${showGen}`,
			})
		}

		if (unsafeFullscreen || phase === 'unsafe') {
			// Late terminal after timeout — recover store, do not continue UX.
			recoverFromUnsafeTerminal(
				showGen,
				kind === 'dismissed' ? 'dismissed' : 'failed_to_show',
			)
			return
		}

		activeShowGeneration = 0
		if (kind === 'failed_to_show') {
			setPhase('idle')
			preloadInterstitialAd({ force: true })
			settleAwaiter({
				kind: 'not_shown',
				reason: ADS_ELIGIBILITY_REASONS.LOAD_FAILED,
				continuation: 'safe',
			})
			return
		}

		setPhase('idle')
		preloadInterstitialAd({ force: true })
		settleAwaiter({
			kind: 'completed',
			impressed: wasImpressed,
			continuation: 'safe',
			countTowardSessionCap: true,
		})
	}

	ad.onAdShown = () => {
		if (showGen !== activeShowGeneration || wasShown) {
			return
		}
		wasShown = true
		trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_SHOWN, {
			store,
			format: 'interstitial',
			trigger,
			outcome: 'shown',
			result: correlation ?? `show-${showGen}`,
		})
	}
	ad.onAdImpression = () => {
		if (showGen !== activeShowGeneration || wasImpressed) {
			return
		}
		wasImpressed = true
		trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_IMPRESSION, {
			store,
			format: 'interstitial',
			trigger,
			outcome: 'impressed',
			result: correlation ?? `show-${showGen}`,
		})
		trackAnalyticsEvent(ANALYTICS_EVENTS.AD_IMPRESSION, {
			store,
			format: 'interstitial',
			trigger,
			outcome: 'impressed',
			result: correlation ?? `show-${showGen}`,
		})
	}
	ad.onAdDismissed = () => {
		onTerminal('dismissed')
	}
	ad.onAdFailedToShow = (error?: unknown) => {
		onTerminal('failed_to_show', error)
	}

	// Arm before native invocation: Android 8.7.0 may never resolve show().
	const timeoutId = setTimeout(() => {
		if (awaiterSettled) {
			return
		}
		if (showGen !== activeShowGeneration) {
			return
		}
		unsafeFullscreen = true
		setPhase('unsafe')
		trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_FAILED, {
			store,
			format: 'interstitial',
			trigger,
			outcome: 'missing_terminal',
			error_bucket: 'timeout',
			reason: ADS_ELIGIBILITY_REASONS.AD_STALE,
			result: correlation ?? `show-${showGen}`,
		})
		settleAwaiter({
			kind: 'fullscreen_unknown',
			continuation: 'unsafe',
			countTowardSessionCap: true,
		})
	}, terminalTimeoutMs)


	const rejectShow = (error: unknown) => {
		// A terminal event wins over later Promise rejection (including timeout recovery).
		if (showGen !== activeShowGeneration || awaiterSettled) return
		trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_FAILED, {
			store, format: 'interstitial', trigger,
			error_bucket: normalizeAdErrorBucket(error), outcome: 'show_rejected', result: correlation,
		})
		onTerminal('failed_to_show', error)
	}
	try {
		void Promise.resolve(ad.show()).catch(rejectShow)
	} catch (error) {
		rejectShow(error)
	}

	const result = await awaiter
	clearTimeout(timeoutId)
	return result
}

export function invalidateReadyInterstitial (): void {
	loadGeneration += 1
	cancelNativeLoad()
	clearPreloadWatchdog()
	readyAd = null
	clearRetryTimer()
	if (phase !== 'showing' && phase !== 'unsafe') {
		setPhase('idle')
	}
}

export function disposeInterstitialStore (): void {
	disposed = true
	cancelNativeLoad()
	loadGeneration += 1
	clearPreloadWatchdog()
	clearRetryTimer()
	readyAd = null
	// Keep unsafeFullscreen — fullscreen ownership outlives provider.
	setPhase(unsafeFullscreen ? 'unsafe' : activeShowGeneration !== 0 ? 'showing' : 'disposed')
}

/**
 * Re-open after dispose (provider remount / ads re-allowed).
 * Does NOT clear unsafeFullscreen or reset loadGeneration to 0.
 */
export function reopenInterstitialStore (): void {
	disposed = false
	clearRetryTimer()
	clearPreloadWatchdog()
	readyAd = null
	if (activeShowGeneration !== 0 || unsafeFullscreen) {
		setPhase(unsafeFullscreen ? 'unsafe' : 'showing')
		return
	}
	setPhase('idle')
}

export function resetInterstitialStoreForTests (): void {
	loaderEpoch += 1
	cachedLoader = null
	creatingLoader = null
	unresolvedLoads.clear()
	cancelledLoads.clear()
	appActive = true
	runtimeReady = true
	disposed = false
	unsafeFullscreen = false
	loadGeneration = 0
	showGeneration = 0
	activeShowGeneration = 0
	clearRetryTimer()
	clearPreloadWatchdog()
	readyAd = null
	setPhase('idle')
	listeners.clear()
}

/** Test helper — inject a ready ad without native SDK. */
export function injectReadyInterstitialForTests (
	ad: InterstitialAdLike,
): void {
	disposed = false
	if (!unsafeFullscreen && activeShowGeneration === 0) {
		readyAd = ad
		setPhase('ready')
	}
}

/** Called by AdsProvider; foreground is a recovery signal, never fullscreen closure. */
export function setInterstitialAppActive (active: boolean): void {
	appActive = active
	if (!active) {
		// An existing request may finish; do not manufacture uncancellable orphan
		// Promises on every ordinary background transition. Never start new work.
		clearRetryTimer()
	} else if (!disposed && !activeShowGeneration && !unsafeFullscreen) {
		preloadInterstitialAd({ force: true })
	}
}

/** Foreground cannot bypass the consent-ordered SDK initialization boundary. */
export function setInterstitialRuntimeReady (ready: boolean): void {
	runtimeReady = ready
	if (!ready) clearRetryTimer()
}
