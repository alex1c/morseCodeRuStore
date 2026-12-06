/**
 * Best-effort device language tag without adding expo-localization.
 * Pattern reused from Shift Calendar / bloodPressureDiaryRuStore.
 */

import {
	mapSystemLanguageTag,
	resolveAppLocale,
	type AppLocale,
	type LocalePreference,
} from './locale'

export function getDeviceLanguageTag (): string | undefined {
	try {
		// eslint-disable-next-line @typescript-eslint/no-require-imports
		const rn = require('react-native') as typeof import('react-native')
		const { NativeModules, Platform } = rn
		if (Platform.OS === 'android') {
			const locale =
				NativeModules.I18nManager?.localeIdentifier ??
				NativeModules.I18nManager?.locale
			if (typeof locale === 'string' && locale.length > 0) {
				return locale.replace('_', '-')
			}
		}
		if (typeof Intl !== 'undefined') {
			return Intl.DateTimeFormat().resolvedOptions().locale
		}
		return undefined
	} catch {
		return undefined
	}
}

export function resolveLocaleFromPreference (
	preference: LocalePreference,
): AppLocale {
	return resolveAppLocale(preference, getDeviceLanguageTag())
}

export { mapSystemLanguageTag, resolveAppLocale }
