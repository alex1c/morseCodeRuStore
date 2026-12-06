/**
 * I18n provider — persisted language preference and immediate UI switch.
 * Language changes never rewrite the studied alphabet or lesson progress.
 */

import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
	type ReactNode,
} from 'react'

import { resolveLocaleFromPreference } from './device-locale'
import {
	defaultUiPreferences,
	readUiPreferences,
	writeUiPreferences,
	type UiPreferences,
} from './preferences'
import {
	LOCALE_NATIVE_NAMES,
	type AppLocale,
	type LocalePreference,
} from './locale'
import { translate, type TranslateParams } from './translate'
import type { MessageKey } from './dictionaries'

type I18nContextValue = {
	preference: LocalePreference
	locale: AppLocale
	t: (key: MessageKey, params?: TranslateParams) => string
	setLocalePreference: (next: LocalePreference) => Promise<void>
	nativeName: (pref: LocalePreference) => string
	reloadPreferences: () => Promise<void>
}

const I18nContext = createContext<I18nContextValue | null>(null)

export function I18nProvider ({ children }: { children: ReactNode }) {
	const [prefs, setPrefs] = useState<UiPreferences>(() =>
		defaultUiPreferences(),
	)
	const [locale, setLocale] = useState<AppLocale>(() =>
		resolveLocaleFromPreference(defaultUiPreferences().locale),
	)

	useEffect(() => {
		let cancelled = false
		void (async () => {
			const stored = await readUiPreferences()
			if (cancelled) {
				return
			}
			setPrefs(stored)
			setLocale(resolveLocaleFromPreference(stored.locale))
		})()
		return () => {
			cancelled = true
		}
	}, [])

	const setLocalePreference = useCallback(async (next: LocalePreference) => {
		const stored = { locale: next }
		await writeUiPreferences(stored)
		setPrefs(stored)
		setLocale(resolveLocaleFromPreference(next))
	}, [])

	const reloadPreferences = useCallback(async () => {
		const stored = await readUiPreferences()
		setPrefs(stored)
		setLocale(resolveLocaleFromPreference(stored.locale))
	}, [])

	const t = useCallback(
		(key: MessageKey, params?: TranslateParams) =>
			translate(locale, key, params),
		[locale],
	)

	const value = useMemo(
		() => ({
			preference: prefs.locale,
			locale,
			t,
			setLocalePreference,
			nativeName: (pref: LocalePreference) => {
				if (pref === 'system') {
					return t('language.system')
				}
				return LOCALE_NATIVE_NAMES[pref]
			},
			reloadPreferences,
		}),
		[prefs.locale, locale, t, setLocalePreference, reloadPreferences],
	)

	return (
		<I18nContext.Provider value={value}>{children}</I18nContext.Provider>
	)
}

export function useI18n (): I18nContextValue {
	const ctx = useContext(I18nContext)
	if (!ctx) {
		throw new Error('useI18n must be used within I18nProvider')
	}
	return ctx
}

/** Safe fallback for screens rendered before the provider mounts. */
export function useOptionalI18n (): I18nContextValue {
	const ctx = useContext(I18nContext)
	if (ctx) {
		return ctx
	}
	const preference = defaultUiPreferences().locale
	const locale = resolveLocaleFromPreference(preference)
	return {
		preference,
		locale,
		t: (key, params) => translate(locale, key, params),
		setLocalePreference: async () => undefined,
		nativeName: (pref) => LOCALE_NATIVE_NAMES[pref],
		reloadPreferences: async () => undefined,
	}
}
