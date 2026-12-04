/**
 * Exactly-once continuation after an optional interstitial attempt.
 * Navigation / next action never waits on ad readiness and never double-fires.
 */

import type { InterstitialTrigger } from './adsSessionPolicy'
import { useAds } from './AdsProvider'

let navigationLock = false

export function resetInterstitialNavigationLockForTests (): void {
	navigationLock = false
}

/**
 * Request interstitial then run `continueWith` exactly once.
 * Safe against double taps and ad failures.
 */
export async function runAfterInterstitial (
	requestInterstitial: (trigger: InterstitialTrigger) => Promise<boolean>,
	trigger: InterstitialTrigger,
	continueWith: () => void,
): Promise<void> {
	if (navigationLock) {
		return
	}
	navigationLock = true
	try {
		try {
			await requestInterstitial(trigger)
		} catch {
			// Ads must never block product navigation.
		}
		continueWith()
	} finally {
		navigationLock = false
	}
}

/**
 * Hook helper — binds AdsProvider.requestInterstitial.
 */
export function useRunAfterInterstitial () {
	const { requestInterstitial } = useAds()
	return (
		trigger: InterstitialTrigger,
		continueWith: () => void,
	): void => {
		void runAfterInterstitial(requestInterstitial, trigger, continueWith)
	}
}
