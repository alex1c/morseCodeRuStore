/**
 * Resolve the active store once from embedded Expo extra / APP_STORE env.
 *
 * Production and QA binaries must carry an explicit storeId. Development may
 * fall back to RuStore so local work stays compatible with the current app.
 */

import Constants from 'expo-constants'

import {
	getStoreConfig,
	resolveStoreId,
	type StoreConfig,
	type StoreId,
} from './store'

let testOverride: StoreId | null = null

/** Test-only override so Jest can pin a store without Expo Constants. */
export function setActiveStoreIdForTests (storeId: StoreId | null): void {
	testOverride = storeId
}

function readEmbeddedExtra ():
	| { storeId?: string; appVariant?: string }
	| undefined {
	return Constants.expoConfig?.extra as
		| { storeId?: string; appVariant?: string }
		| undefined
}

/**
 * True when the runtime must fail closed without an explicit store.
 * Covers production, QA, and any non-dev bundle.
 */
export function requiresExplicitStoreId (
	appVariant: string | undefined = readEmbeddedExtra()?.appVariant,
	isDev: boolean = typeof __DEV__ === 'boolean' ? __DEV__ : true,
): boolean {
	if (appVariant === 'production' || appVariant === 'qa') {
		return true
	}
	if (
		typeof process !== 'undefined' &&
		(process.env.APP_VARIANT === 'production' ||
			process.env.APP_VARIANT === 'qa')
	) {
		return true
	}
	return isDev === false
}

/** Resolves the active store for the running JS bundle. */
export function getActiveStoreId (): StoreId {
	if (testOverride) {
		return testOverride
	}
	const extra = readEmbeddedExtra()
	const fromEnv =
		typeof process !== 'undefined' ? process.env.APP_STORE : undefined
	// Embedded extra wins so a later env leak cannot retarget a built binary.
	return resolveStoreId(extra?.storeId ?? fromEnv, {
		requireExplicit: requiresExplicitStoreId(extra?.appVariant),
		developmentDefault: 'rustore',
	})
}

export function getActiveStoreConfig (): StoreConfig {
	if (testOverride) {
		return getStoreConfig(testOverride)
	}
	return getStoreConfig(getActiveStoreId())
}

export function areStoreAdsChannelEnabled (): boolean {
	return getActiveStoreConfig().optionalAdsEnabled
}
