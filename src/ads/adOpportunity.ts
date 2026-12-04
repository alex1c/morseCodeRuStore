/**
 * Route-bound advertising opportunity — cancelled on blur/unmount/back/teardown.
 * Returning to the same route name creates a new opportunity instance.
 */

import type { InterstitialTrigger } from './adsSessionPolicy'

export type AdOpportunity = {
	/** Ephemeral technical id — not a user identifier. */
	id: string
	trigger: InterstitialTrigger
	/** React Navigation route key (unique per screen instance). */
	routeKey: string
	generation: number
	createdAt: number
	cancelled: boolean
	cancelReason: string | null
}

let opportunitySeq = 0
let activeOpportunity: AdOpportunity | null = null

export function resetAdOpportunityForTests (): void {
	opportunitySeq = 0
	activeOpportunity = null
}

export function getActiveAdOpportunity (): AdOpportunity | null {
	return activeOpportunity
}

export function createAdOpportunity (input: {
	trigger: InterstitialTrigger
	routeKey: string
	generation?: number
	now?: number
}): AdOpportunity {
	const next: AdOpportunity = {
		id: `ad-op-${++opportunitySeq}`,
		trigger: input.trigger,
		routeKey: input.routeKey,
		generation: input.generation ?? opportunitySeq,
		createdAt: input.now ?? Date.now(),
		cancelled: false,
		cancelReason: null,
	}
	activeOpportunity = next
	return next
}

export function cancelAdOpportunity (
	opportunity: AdOpportunity | null,
	reason: string,
): void {
	if (!opportunity || opportunity.cancelled) {
		return
	}
	opportunity.cancelled = true
	opportunity.cancelReason = reason
	if (activeOpportunity?.id === opportunity.id) {
		activeOpportunity = null
	}
}

export function cancelActiveAdOpportunity (reason: string): void {
	cancelAdOpportunity(activeOpportunity, reason)
}

/** Sync liveness check immediately before native show. */
export function isAdOpportunityLive (
	opportunity: AdOpportunity,
	options: {
		routeKey?: string | null
		generation?: number
	} = {},
): boolean {
	if (opportunity.cancelled) {
		return false
	}
	if (activeOpportunity?.id !== opportunity.id) {
		return false
	}
	if (
		options.routeKey != null &&
		options.routeKey !== opportunity.routeKey
	) {
		return false
	}
	if (
		options.generation != null &&
		options.generation !== opportunity.generation
	) {
		return false
	}
	return true
}
