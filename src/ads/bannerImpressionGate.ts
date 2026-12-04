/**
 * Banner impression dedupe scoped to one loaded creative.
 *
 * SDK sticky banners may refresh: each onAdLoaded opens a new impression
 * window; duplicate onAdImpression for the same load is ignored; stale
 * request generations never emit.
 */

export type BannerImpressionGate = {
	/** Call from onAdLoaded for the active requestKey. */
	onLoaded: (requestKey: number) => void
	/**
	 * Call from onAdImpression. Returns true when a new analytics event
	 * should be emitted.
	 */
	onImpression: (requestKey: number) => boolean
	reset: () => void
}

export function createBannerImpressionGate (): BannerImpressionGate {
	let activeRequestKey: number | null = null
	let impressedForActiveLoad = false

	return {
		onLoaded (requestKey) {
			activeRequestKey = requestKey
			impressedForActiveLoad = false
		},

		onImpression (requestKey) {
			if (activeRequestKey == null || requestKey !== activeRequestKey) {
				return false
			}
			if (impressedForActiveLoad) {
				return false
			}
			impressedForActiveLoad = true
			return true
		},

		reset () {
			activeRequestKey = null
			impressedForActiveLoad = false
		},
	}
}
