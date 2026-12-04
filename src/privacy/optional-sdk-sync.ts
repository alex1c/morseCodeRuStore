/**
 * Generation-guarded optional SDK permission sync.
 * Reject / withdraw flips gates immediately; bootstrap effects observe flags.
 *
 * `yandexUserConsent` is the authoritative personalization signal for
 * MobileAds.setUserConsent — independent from `adsAllowed` (availability).
 */

export type OptionalSdkPermissions = {
	analyticsAllowed: boolean
	/** Whether advertising requests / SDK init are permitted. */
	adsAllowed: boolean
	/**
	 * Value for Yandex MobileAds.setUserConsent (personalization / GDPR).
	 * Must never be inferred from adsAllowed alone.
	 */
	yandexUserConsent: boolean
}

type Listener = (next: OptionalSdkPermissions) => void

let current: OptionalSdkPermissions = {
	analyticsAllowed: false,
	adsAllowed: false,
	yandexUserConsent: false,
}
let generation = 0
const listeners = new Set<Listener>()

function normalizePermissions (
	next: OptionalSdkPermissions,
): OptionalSdkPermissions {
	return {
		analyticsAllowed: Boolean(next.analyticsAllowed),
		adsAllowed: Boolean(next.adsAllowed),
		yandexUserConsent: Boolean(next.yandexUserConsent),
	}
}

/** Synchronous gate flip — call before any await on deny paths. */
export function applyOptionalSdkPermissionsSync (
	next: OptionalSdkPermissions,
): number {
	generation += 1
	current = normalizePermissions(next)
	for (const listener of listeners) {
		listener(current)
	}
	return generation
}

export function getOptionalSdkPermissions (): OptionalSdkPermissions {
	return { ...current }
}

export function getOptionalSdkSyncGeneration (): number {
	return generation
}

export function subscribeOptionalSdkPermissions (
	listener: Listener,
): () => void {
	listeners.add(listener)
	listener(current)
	return () => {
		listeners.delete(listener)
	}
}

export function resetOptionalSdkSyncForTests (): void {
	current = {
		analyticsAllowed: false,
		adsAllowed: false,
		yandexUserConsent: false,
	}
	generation = 0
	listeners.clear()
}
