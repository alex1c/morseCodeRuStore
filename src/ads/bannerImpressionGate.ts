/**
 * Banner impression dedupe scoped to one loaded creative + generation ownership.
 *
 * SDK sticky banners may refresh on the same requestKey: each onAdLoaded for
 * the active key opens a new impression window. Stale callbacks from older
 * request generations are rejected and never mutate gate state.
 */

export type BannerImpressionGate = {
	/**
	 * Call from onAdLoaded for the active requestKey.
	 * Returns false when the callback is stale (older generation).
	 */
	onLoaded: (requestKey: number) => boolean
	/**
	 * Call from onAdFailedToLoad. Returns false for stale generations.
	 */
	onFailed: (requestKey: number) => boolean
	/**
	 * Call from onAdImpression. Returns true when a new analytics event
	 * should be emitted.
	 */
	onImpression: (requestKey: number) => boolean
	/** Invalidate all ownership (unmount / remount / blur dispose). */
	invalidate: (reason?: string) => void
	reset: () => void
	/** Highest requestKey accepted as owner so far. */
	getActiveRequestKey: () => number | null
}

export function createBannerImpressionGate (): BannerImpressionGate {
	let activeRequestKey: number | null = null
	let impressedForActiveLoad = false
	let invalidated = false

	return {
		onLoaded (requestKey) {
			if (invalidated) {
				return false
			}
			// Never accept an older generation after a newer owner exists.
			if (activeRequestKey != null && requestKey < activeRequestKey) {
				return false
			}
			activeRequestKey = requestKey
			impressedForActiveLoad = false
			return true
		},

		onFailed (requestKey) {
			if (invalidated) {
				return false
			}
			if (activeRequestKey != null && requestKey < activeRequestKey) {
				return false
			}
			return activeRequestKey == null || requestKey === activeRequestKey
		},

		onImpression (requestKey) {
			if (invalidated) {
				return false
			}
			if (activeRequestKey == null || requestKey !== activeRequestKey) {
				return false
			}
			if (impressedForActiveLoad) {
				return false
			}
			impressedForActiveLoad = true
			return true
		},

		invalidate () {
			invalidated = true
			activeRequestKey = null
			impressedForActiveLoad = false
		},

		reset () {
			invalidated = false
			activeRequestKey = null
			impressedForActiveLoad = false
		},

		getActiveRequestKey: () => activeRequestKey,
	}
}
