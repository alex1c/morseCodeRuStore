import type { AppLocale } from './locale'
import { catalogs, type MessageKey } from './dictionaries'

export type TranslateParams = Record<string, string | number>

/**
 * Looks up a message and substitutes `{param}` placeholders.
 * Fallback chain: locale catalog → English → Russian → raw key.
 */
export function translate (
	locale: AppLocale,
	key: MessageKey,
	params?: TranslateParams,
): string {
	const catalog = catalogs[locale] ?? catalogs.en
	let text = catalog[key] ?? catalogs.en[key] ?? catalogs.ru[key] ?? key
	if (params) {
		for (const [name, value] of Object.entries(params)) {
			text = text.split(`{${name}}`).join(String(value))
		}
	}
	return text
}

export function createTranslator (locale: AppLocale) {
	return (key: MessageKey, params?: TranslateParams) =>
		translate(locale, key, params)
}
