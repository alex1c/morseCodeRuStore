import type { AppLocale } from '../locale'
import { de } from './de'
import { en } from './en'
import { es } from './es'
import { fr } from './fr'
import { id } from './id'
import { it } from './it'
import { pl } from './pl'
import { ptBR } from './pt-BR'
import { ru, type MessageCatalog, type MessageKey } from './ru'
import { tr } from './tr'

export type { MessageCatalog, MessageKey }

export const catalogs: Record<AppLocale, MessageCatalog> = {
	ru,
	en,
	de,
	es,
	fr,
	'pt-BR': ptBR,
	it,
	pl,
	tr,
	id,
}

/**
 * Every locale must contain the same non-empty keys as the Russian baseline.
 */
export function assertCatalogCompleteness (): {
	ok: boolean
	missing: Partial<Record<AppLocale, MessageKey[]>>
} {
	const baseline = Object.keys(ru) as MessageKey[]
	const missing: Partial<Record<AppLocale, MessageKey[]>> = {}
	for (const locale of Object.keys(catalogs) as AppLocale[]) {
		const catalog = catalogs[locale]
		const absent = baseline.filter((key) => !(key in catalog) || !catalog[key])
		if (absent.length > 0) {
			missing[locale] = absent
		}
	}
	return { ok: Object.keys(missing).length === 0, missing }
}
