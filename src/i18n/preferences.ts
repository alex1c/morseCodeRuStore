/**
 * Persist the UI language separately from lesson progress and alphabet choice.
 * A missing value means the user has not chosen a language yet.
 */

import AsyncStorage from '@react-native-async-storage/async-storage'

import { getActiveStoreId } from '@/src/config/active-store'
import type { StoreId } from '@/src/config/store'

import {
	normalizeLocalePreference,
	type LocalePreference,
} from './locale'

export const UI_PREFERENCES_STORAGE_KEY = '@morse/ui-preferences-v1'

export type UiPreferences = {
	locale: LocalePreference
}

/**
 * RuStore starts in Russian. Google Play follows the device language and
 * falls back to English through the `system` preference.
 */
export function defaultLocalePreferenceForStore (
	storeId: StoreId = getActiveStoreId(),
): LocalePreference {
	return storeId === 'googleplay' ? 'system' : 'ru'
}

export function defaultUiPreferences (
	storeId?: StoreId,
): UiPreferences {
	return { locale: defaultLocalePreferenceForStore(storeId) }
}

export function normalizeUiPreferences (
	raw: unknown,
	fallback: LocalePreference = defaultLocalePreferenceForStore(),
): UiPreferences {
	if (!raw || typeof raw !== 'object') {
		return { locale: fallback }
	}
	const obj = raw as Record<string, unknown>
	return {
		locale: normalizeLocalePreference(
			typeof obj.locale === 'string' ? obj.locale : undefined,
			fallback,
		),
	}
}

export async function readUiPreferences (): Promise<UiPreferences> {
	const fallback = defaultLocalePreferenceForStore()
	try {
		const body = await AsyncStorage.getItem(UI_PREFERENCES_STORAGE_KEY)
		if (!body) {
			return { locale: fallback }
		}
		return normalizeUiPreferences(JSON.parse(body), fallback)
	} catch {
		return { locale: fallback }
	}
}

export async function writeUiPreferences (
	prefs: UiPreferences,
): Promise<void> {
	const normalized = normalizeUiPreferences(prefs)
	await AsyncStorage.setItem(
		UI_PREFERENCES_STORAGE_KEY,
		JSON.stringify(normalized),
	)
}
