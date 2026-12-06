/**
 * AsyncStorage key map for Morse trainer persistence.
 * Prefix keeps ForestMusic apps from colliding on shared devices/tests.
 */

export const STORAGE_KEYS = {
	meta: '@morse/meta',
	preferences: '@morse/preferences',
	progress: '@morse/progress',
	symbolStats: '@morse/symbolStats',
	receiveSettings: '@morse/receiveSettings',
	transmitSettings: '@morse/transmitSettings',
	transmitStats: '@morse/transmitStats',
	sessionHistory: '@morse/sessionHistory',
	daily: '@morse/daily',
	toolSettings: '@morse/toolSettings',
} as const

/**
 * Koch progress lives on a separate key so existing backup snapshots
 * and schema version 7 stay compatible. Reset still clears this key.
 */
export const KOCH_PROGRESS_STORAGE_KEY = '@morse/kochProgress'

/** Current local storage schema version. */
export const STORAGE_SCHEMA_VERSION = 7 as const
