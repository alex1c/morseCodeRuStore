/**
 * Wait for real Yandex InterstitialAd lifecycle events.
 *
 * `show()` only invokes the native present call — it does NOT mean the ad was
 * impressed or dismissed. Use onAdShown / onAdImpression / onAdDismissed /
 * onAdFailedToShow (yandex-mobile-ads 8.7.0 InterstitialAd).
 */

export type InterstitialLifecycleHandlers = {
	onShown?: () => void
	onImpression?: () => void
	onDismissed?: () => void
	onFailedToShow?: (error: unknown) => void
}

export type InterstitialAdLike = {
	show: () => Promise<void>
	onAdShown?: (() => void) | null
	onAdImpression?: ((impressionData?: unknown) => void) | null
	onAdDismissed?: (() => void) | null
	onAdFailedToShow?: ((error?: unknown) => void) | null
}

export type InterstitialLifecycleOutcome =
	| { kind: 'dismissed'; shown: true; impressed: boolean }
	| { kind: 'failed_to_show'; shown: false; error: unknown }

/**
 * Attach lifecycle listeners, call show(), resolve on dismiss or failed-to-show.
 * Dedupes repeated native callbacks for the same presentation.
 */
export async function presentInterstitialWithLifecycle (
	ad: InterstitialAdLike,
	handlers: InterstitialLifecycleHandlers = {},
): Promise<InterstitialLifecycleOutcome> {
	let settled = false
	let wasShown = false
	let wasImpressed = false

	return new Promise<InterstitialLifecycleOutcome>((resolve, reject) => {
		const finish = (outcome: InterstitialLifecycleOutcome) => {
			if (settled) {
				return
			}
			settled = true
			resolve(outcome)
		}

		ad.onAdShown = () => {
			if (settled || wasShown) {
				return
			}
			wasShown = true
			handlers.onShown?.()
		}

		ad.onAdImpression = () => {
			if (settled || wasImpressed) {
				return
			}
			wasImpressed = true
			handlers.onImpression?.()
		}

		ad.onAdDismissed = () => {
			if (settled) {
				return
			}
			handlers.onDismissed?.()
			finish({
				kind: 'dismissed',
				shown: true,
				impressed: wasImpressed || wasShown,
			})
		}

		ad.onAdFailedToShow = (error?: unknown) => {
			if (settled) {
				return
			}
			handlers.onFailedToShow?.(error)
			finish({
				kind: 'failed_to_show',
				shown: false,
				error: error ?? new Error('interstitial_failed_to_show'),
			})
		}

		void ad.show().then(
			() => {
				// show() resolving only means the present call was accepted.
			},
			(error: unknown) => {
				if (settled) {
					return
				}
				settled = true
				reject(error)
			},
		)
	})
}

/**
 * Attach listeners without calling show — for tests that drive callbacks manually
 * after an external show() attempt.
 */
export function attachInterstitialLifecycle (
	ad: InterstitialAdLike,
	handlers: InterstitialLifecycleHandlers = {},
): {
	promise: Promise<InterstitialLifecycleOutcome>
	markSettledFromOutside: () => void
} {
	let settled = false
	let wasShown = false
	let wasImpressed = false
	let resolveFn!: (outcome: InterstitialLifecycleOutcome) => void

	const promise = new Promise<InterstitialLifecycleOutcome>((resolve) => {
		resolveFn = resolve
	})

	const finish = (outcome: InterstitialLifecycleOutcome) => {
		if (settled) {
			return
		}
		settled = true
		resolveFn(outcome)
	}

	ad.onAdShown = () => {
		if (settled || wasShown) {
			return
		}
		wasShown = true
		handlers.onShown?.()
	}
	ad.onAdImpression = () => {
		if (settled || wasImpressed) {
			return
		}
		wasImpressed = true
		handlers.onImpression?.()
	}
	ad.onAdDismissed = () => {
		if (settled) {
			return
		}
		handlers.onDismissed?.()
		finish({
			kind: 'dismissed',
			shown: true,
			impressed: wasImpressed || wasShown,
		})
	}
	ad.onAdFailedToShow = (error?: unknown) => {
		if (settled) {
			return
		}
		handlers.onFailedToShow?.(error)
		finish({
			kind: 'failed_to_show',
			shown: false,
			error: error ?? new Error('interstitial_failed_to_show'),
		})
	}

	return {
		promise,
		markSettledFromOutside: () => {
			settled = true
		},
	}
}
