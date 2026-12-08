/**
 * Session Accuracy label must use the shared i18n key in every locale.
 * Consent copy must stay localized without SDK jargon.
 */

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { APP_LOCALES, catalogs } from '@/src/i18n'

describe('session Accuracy localization', () => {
	test('ReceiveSessionScreen renders result.accuracy instead of hard-coded English', () => {
		const source = readFileSync(
			join(__dirname, '../../src/screens/ReceiveSessionScreen.tsx'),
			'utf8',
		)
		expect(source).toContain("t('result.accuracy')")
		expect(source).not.toMatch(/Accuracy \{accuracy\}%/)
		expect(source).not.toMatch(/>\s*Accuracy\s*\{/)
	})

	test('result.accuracy exists in all 10 locale catalogs', () => {
		for (const locale of APP_LOCALES) {
			const value = catalogs[locale]['result.accuracy']
			expect(value.trim().length).toBeGreaterThan(0)
		}
		expect(catalogs.en['result.accuracy']).toBe('Accuracy')
		expect(catalogs.ru['result.accuracy']).toBe('Точность')
		expect(catalogs.de['result.accuracy']).toBe('Genauigkeit')
	})
})

describe('consent localization', () => {
	test('keeps consent keys in all locales without SDK method jargon', () => {
		for (const locale of APP_LOCALES) {
			const catalog = catalogs[locale]
			expect(catalog['consent.title'].trim().length).toBeGreaterThan(0)
			expect(catalog['consent.notLegalGrant'].trim().length).toBeGreaterThan(0)
			expect(catalog['consent.analyticsHelp'].trim().length).toBeGreaterThan(0)
			expect(catalog['consent.notLegalGrant']).not.toMatch(/setUserConsent/i)
			expect(catalog['consent.analyticsHelp']).not.toMatch(/AppMetrica/i)
		}
	})
})
