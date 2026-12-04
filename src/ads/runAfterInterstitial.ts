/**
 * Exactly-once continuation after an optional interstitial attempt (R1.2).
 *
 * Continuation is allowed only when:
 * - navigation lock acquired for this operation;
 * - opportunity is still live (not cancelled);
 * - present/request result says continuation === 'safe'.
 *
 * Unsafe fullscreen (unknown open ad) never continues product UX.
 */

import { useCallback, useRef } from 'react'
import { useFocusEffect, useRoute } from '@react-navigation/native'

import { trackAnalyticsEvent, ANALYTICS_EVENTS } from '@/src/analytics'
import { getActiveStoreId } from '@/src/config/active-store'

import {
	cancelAdOpportunity,
	createAdOpportunity,
	isAdOpportunityLive,
	type AdOpportunity,
} from './adOpportunity'
import type { InterstitialTrigger } from './adsSessionPolicy'
import { useAds } from './AdsProvider'
import type { PresentReadyResult } from './interstitialReadyStore'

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

export type InterstitialRequestResult =
	| boolean
	| { shown: boolean; missingTerminal?: boolean; continuation?: 'safe' | 'unsafe' }
	| PresentReadyResult

export type InterstitialRequestFn = (
	trigger: InterstitialTrigger,
	options?: {
		opportunity?: AdOpportunity | null
		routeKey?: string | null
	},
) => Promise<InterstitialRequestResult>

function normalizeRequestResult (raw: InterstitialRequestResult): {
	continuation: 'safe' | 'unsafe'
	shown: boolean
} {
	if (typeof raw === 'boolean') {
		return { continuation: 'safe', shown: raw }
	}

	if ('kind' in raw) {
		const present = raw as PresentReadyResult
		if (present.kind === 'fullscreen_unknown') {
			return { continuation: 'unsafe', shown: true }
		}
		if (present.kind === 'completed') {
			return { continuation: 'safe', shown: true }
		}
		return {
			continuation: present.continuation,
			shown: false,
		}
	}

	if (raw.continuation === 'unsafe' || raw.missingTerminal) {
		return { continuation: 'unsafe', shown: Boolean(raw.shown) }
	}

	return {
		continuation: raw.continuation ?? 'safe',
		shown: Boolean(raw.shown),
	}
}

/**
 * Request interstitial then run `continueWith` exactly once when safe.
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
		let outcome: { continuation: 'safe' | 'unsafe'; shown: boolean } = {
			continuation: 'safe',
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

		if (outcome.continuation === 'unsafe') {
			cancelAdOpportunity(opportunity, 'fullscreen_unknown')
			trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_SKIPPED, {
				store: getActiveStoreId(),
				format: 'interstitial',
				trigger,
				outcome: 'continuation_blocked_unsafe',
				reason: 'FULLSCREEN_UNSAFE',
				result: opportunity.id,
			})
			return
		}

		if (
			opportunity.cancelled ||
			!isAdOpportunityLive(opportunity, {
				routeKey: opportunity.routeKey,
			})
		) {
			trackAnalyticsEvent(ANALYTICS_EVENTS.INTERSTITIAL_SKIPPED, {
				store: getActiveStoreId(),
				format: 'interstitial',
				trigger,
				outcome: 'cancelled_continuation',
				reason: opportunity.cancelReason ?? 'STALE_OPPORTUNITY',
				result: opportunity.id,
			})
			return
		}

		cancelAdOpportunity(opportunity, 'completed')
		continueOnce()
	} finally {
		navigationLock = false
	}
}

/**
 * Hook helper — route-scoped opportunity cancellation on blur/unmount.
 */
export function useRunAfterInterstitial () {
	const { requestInterstitial } = useAds()
	const route = useRoute()
	const routeKey = route.key
	const ownedOpportunityRef = useRef<AdOpportunity | null>(null)

	useFocusEffect(
		useCallback(() => {
			return () => {
				const owned = ownedOpportunityRef.current
				if (owned && owned.routeKey === routeKey) {
					cancelAdOpportunity(owned, 'route_blur')
					ownedOpportunityRef.current = null
				}
			}
		}, [routeKey]),
	)

	return (
		trigger: InterstitialTrigger,
		continueWith: () => void,
	): void => {
		if (navigationLock) {
			return
		}
		const opportunity = createAdOpportunity({
			trigger,
			routeKey,
		})
		ownedOpportunityRef.current = opportunity
		void runAfterInterstitial(
			requestInterstitial,
			trigger,
			continueWith,
			{ opportunity, routeKey },
		)
	}
}
