/**
 * Locale-aware plural categories.
 * Polish 21 must not be treated as singular.
 */

import type { AppLocale } from './locale'
import { toIntlLocale } from './locale'

export type PluralCategory = 'one' | 'few' | 'many' | 'other'

function mapIntlCategory (raw: string): PluralCategory {
	if (raw === 'one' || raw === 'few' || raw === 'many' || raw === 'other') {
		return raw
	}
	return 'other'
}

function slavicFallback (count: number): PluralCategory {
	const n = Math.abs(Math.trunc(count))
	const mod100 = n % 100
	const mod10 = n % 10
	if (mod100 > 10 && mod100 < 20) {
		return 'many'
	}
	if (mod10 === 1) {
		return 'one'
	}
	if (mod10 >= 2 && mod10 <= 4) {
		return 'few'
	}
	return 'many'
}

export function pluralCategory (
	locale: AppLocale,
	count: number,
): PluralCategory {
	const n = Math.abs(Math.trunc(count))
	try {
		if (typeof Intl !== 'undefined' && typeof Intl.PluralRules === 'function') {
			return mapIntlCategory(
				new Intl.PluralRules(toIntlLocale(locale)).select(n),
			)
		}
	} catch {
		// Fall through to the manual Slavic rules.
	}
	if (locale === 'ru' || locale === 'pl') {
		return slavicFallback(n)
	}
	if (locale === 'fr' || locale === 'pt-BR') {
		return n <= 1 ? 'one' : 'other'
	}
	return n === 1 ? 'one' : 'other'
}

export function selectPlural (
	locale: AppLocale,
	count: number,
	forms: {
		one: string
		few?: string
		many?: string
		other: string
	},
): string {
	const category = pluralCategory(locale, count)
	if (category === 'one') {
		return forms.one
	}
	if (category === 'few') {
		return forms.few ?? forms.other
	}
	if (category === 'many') {
		return forms.many ?? forms.other
	}
	return forms.other
}
