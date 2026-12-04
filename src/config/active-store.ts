/**
 * Resolve active store once from embedded Expo extra / APP_STORE env.
 */

import Constants from 'expo-constants'

import { getStoreConfig, type StoreId, type StoreConfig } from './store'

function normalizeStoreId (raw: string | undefined | null): StoreId | null {
	const trimmed = raw?.trim().toLowerCase()
	if (trimmed === 'rustore' || trimmed === 'googleplay') {
		return trimmed
	}
	return null
}

/**
 * Active store for the running binary.
 * Precedence: Expo extra.storeId → APP_STORE → rustore default.
 */
export function getActiveStoreId (): StoreId {
	const extra = Constants.expoConfig?.extra as
		| { storeId?: string }
		| undefined
	const fromExtra = normalizeStoreId(extra?.storeId)
	if (fromExtra) {
		return fromExtra
	}
	const fromEnv = normalizeStoreId(
		typeof process !== 'undefined' ? process.env.APP_STORE : undefined,
	)
	if (fromEnv) {
		return fromEnv
	}
	return 'rustore'
}

export function getActiveStoreConfig (): StoreConfig {
	return getStoreConfig(getActiveStoreId())
}

export function areStoreAdsChannelEnabled (): boolean {
	return getActiveStoreConfig().optionalAdsEnabled
}
