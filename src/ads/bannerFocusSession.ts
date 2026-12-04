/**
 * Focus-session policy for sticky banner loads (R1.2).
 *
 * - Blur unmounts native BannerView → next focus must reload when allowed.
 * - Failure does NOT get a free blur→focus retry (retry budget owns that).
 * - Timed retries go through prepareTimedRetry only.
 */

export type BannerFocusPlan = {
	/** True only on a real focus entry that should (re)start a load. */
	shouldStartLoad: boolean
	/** Monotonic request id for remounting the native BannerView. */
	requestKey: number
	/** True when this focus entry cleared a prior failure for retry. */
	retriedAfterBlur: boolean
}

export type BannerFocusSession = {
	onFocus: () => BannerFocusPlan
	onBlur: () => void
	/** Mark that native view was released (blur unmount). */
	markNativeReleased: () => void
	markLoadStarted: () => boolean
	markLoadSucceeded: () => void
	markLoadFailed: () => void
	prepareTimedRetry: () => BannerFocusPlan | null
	dispose: () => void
	canStartLoad: () => boolean
	getRequestKey: () => number
	getLoadStartCount: () => number
	isDisposed: () => boolean
	isFocused: () => boolean
	hasFailed: () => boolean
}

export function createBannerFocusSession (previousFailure = false): BannerFocusSession {
	let focused = false
	let failed = previousFailure
	let disposed = false
	let requestKey = 0
	let loadStartCount = 0
	let loadStartedThisFocus = false
	/**
	 * True when a load is needed because native view is absent or never loaded.
	 * After success + blur (native released), this becomes true again.
	 */
	let needsLoad = true

	return {
		onFocus (): BannerFocusPlan {
			if (disposed) {
				return {
					shouldStartLoad: false,
					requestKey,
					retriedAfterBlur: false,
				}
			}

			if (focused) {
				return {
					shouldStartLoad: false,
					requestKey,
					retriedAfterBlur: false,
				}
			}

			focused = true

			// Failed state: do not free-retry on focus — budgeted timer owns retries.
			if (failed) {
				return {
					shouldStartLoad: false,
					requestKey,
					retriedAfterBlur: false,
				}
			}

			const shouldStartLoad = needsLoad && !loadStartedThisFocus
			return {
				shouldStartLoad,
				requestKey,
				retriedAfterBlur: false,
			}
		},

		onBlur (): void {
			if (disposed) {
				return
			}
			focused = false
			loadStartedThisFocus = false
		},

		markNativeReleased (): void {
			if (disposed) {
				return
			}
			// Native BannerView gone — must reload on next eligible focus.
			if (!failed) {
				needsLoad = true
			}
		},

		markLoadStarted (): boolean {
			if (
				disposed ||
				!focused ||
				failed ||
				loadStartedThisFocus ||
				!needsLoad
			) {
				return false
			}
			loadStartedThisFocus = true
			loadStartCount += 1
			return true
		},

		markLoadSucceeded (): void {
			if (disposed) {
				return
			}
			failed = false
			needsLoad = false
		},

		markLoadFailed (): void {
			if (disposed) {
				return
			}
			failed = true
			needsLoad = false
		},

		prepareTimedRetry (): BannerFocusPlan | null {
			if (disposed || !focused) {
				return null
			}
			failed = false
			needsLoad = true
			loadStartedThisFocus = false
			requestKey += 1
			return {
				shouldStartLoad: true,
				requestKey,
				retriedAfterBlur: false,
			}
		},

		dispose (): void {
			disposed = true
			focused = false
		},

		canStartLoad (): boolean {
			return (
				!disposed &&
				focused &&
				!failed &&
				!loadStartedThisFocus &&
				needsLoad
			)
		},

		getRequestKey: () => requestKey,
		getLoadStartCount: () => loadStartCount,
		isDisposed: () => disposed,
		isFocused: () => focused,
		hasFailed: () => failed,
	}
}
