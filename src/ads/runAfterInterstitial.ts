/**
 * Exactly-once continuation after an optional interstitial attempt.
 *
 * User transitions never wait on network preload. The short navigation lock
 * covers only the show opportunity window (eligibility + optional present),
 * never a background load. Missing fullscreen terminal callback does NOT
 * continue into the next lesson under a potentially open ad.
 */

import { useCallback } from 'react'
import { useFocusEffect, useRoute } from '@react-navigation/native'

import {
	cancelAdOpportunity,
	cancelActiveAdOpportunity,
	createAdOpportunity,
	type AdOpportunity,
} from './adOpportunity'
import type { InterstitialTrigger } from './adsSessionPolicy'
import { useAds } from './AdsProvider'

let navigationLock = false

export function resetInterstitialNavigationLockForTests (): void {
	navigationLock = false
}

export function isInterstitialNavigationLockedForTests (): boolean {
	return navigationLock
}

export type RunAfterInterstitialOptions = {
	routeKey?: string
	opportunity?: AdOpportunity
}

export type InterstitialRequestFn = (
	trigger: InterstitialTrigger,
	options?: {
		opportunity?: AdOpportunity | null
		routeKey?: string | null
	},
) => Promise<
	| boolean
	| { shown: boolean; missingTerminal?: boolean }
>

function normalizeRequestResult (
	raw: boolean | { shown: boolean; missingTerminal?: boolean },
): { shown: boolean; missingTerminal?: boolean } {
	if (typeof raw === 'boolean') {
		return { shown: raw }
	}
	return raw
}

/**
 * Request interstitial then run `continueWith` exactly once when safe.
 * Safe against double taps, ad failures, and missing terminal callbacks.
 */
export async function runAfterInterstitial (
	requestInterstitial: InterstitialRequestFn,
	trigger: InterstitialTrigger,
	continueWith: () => void,
	options: RunAfterInterstitialOptions = {},
): Promise<void> {
	if (navigationLock) {
		return
	}
	navigationLock = true

	const opportunity =
		options.opportunity ??
		createAdOpportunity({
			trigger,
			routeKey: options.routeKey ?? `anon-${Date.now()}`,
		})

	let continued = false
	const continueOnce = () => {
		if (continued) {
			return
		}
		continued = true
		continueWith()
	}

	try {
		let outcome: { shown: boolean; missingTerminal?: boolean } = {
			shown: false,
		}
		try {
			const raw = await requestInterstitial(trigger, {
				opportunity,
				routeKey: opportunity.routeKey,
			})
			outcome = normalizeRequestResult(raw)
		} catch {
			// Ads must never throw into product navigation.
		}

		// If fullscreen may still be open, do not start the next lesson.
		if (outcome.missingTerminal) {
			cancelAdOpportunity(opportunity, 'missing_terminal')
			return
		}

		cancelAdOpportunity(opportunity, 'completed')
		continueOnce()
	} finally {
		navigationLock = false
	}
}

/**
 * Hook helper — binds AdsProvider.requestInterstitial with route-bound
 * opportunity cancellation on blur/unmount.
 */
export function useRunAfterInterstitial () {
	const { requestInterstitial } = useAds()
	const route = useRoute()
	const routeKey = route.key

	useFocusEffect(
		useCallback(() => {
			return () => {
				cancelActiveAdOpportunity('route_blur')
			}
		}, []),
	)

	return (
		trigger: InterstitialTrigger,
		continueWith: () => void,
	): void => {
		const opportunity = createAdOpportunity({
			trigger,
			routeKey,
		})
		void runAfterInterstitial(
			requestInterstitial,
			trigger,
			continueWith,
			{ opportunity, routeKey },
		)
	}
}
