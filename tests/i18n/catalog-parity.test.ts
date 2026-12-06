/**
 * i18n catalog completeness, placeholders, plurals and store defaults.
 */

import {
	APP_LOCALES,
	assertCatalogCompleteness,
	catalogs,
	createTranslator,
	defaultLocalePreferenceForStore,
	mapSystemLanguageTag,
	pluralCategory,
	resolveAppLocale,
	selectPlural,
	translate,
} from '@/src/i18n'
import { ru } from '@/src/i18n/dictionaries/ru'
import { setActiveStoreIdForTests } from '@/src/config/active-store'
import {
	defaultAlphabetForNewUser,
	getLearningProgress,
	getUserPreferences,
	clearAllStorageForTests,
	resetStorageMigrationFlagForTests,
	saveUserPreferences,
	saveLearningProgress,
} from '@/src/storage'
import { DEFAULT_USER_PREFERENCES, DEFAULT_LEARNING_PROGRESS } from '@/src/types'

function placeholders (text: string): string[] {
	return [...text.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((match) => match[1])
}

describe('i18n catalogs', () => {
	it('keeps key parity across all locales', () => {
		const result = assertCatalogCompleteness()
		expect(result.ok).toBe(true)
		expect(result.missing).toEqual({})
	})

	it('exposes every AppLocale catalog with the Russian key count', () => {
		for (const locale of APP_LOCALES) {
			expect(Object.keys(catalogs[locale])).toHaveLength(Object.keys(ru).length)
		}
	})

	it('keeps substitution parameters aligned with the Russian baseline', () => {
		for (const locale of APP_LOCALES) {
			for (const key of Object.keys(ru) as (keyof typeof ru)[]) {
				expect(placeholders(catalogs[locale][key]).sort()).toEqual(
					placeholders(ru[key]).sort(),
				)
			}
		}
	})

	it('falls back through English then Russian', () => {
		expect(translate('de', 'common.cancel').length).toBeGreaterThan(0)
		expect(createTranslator('en')('nav.settings')).toBe('Settings')
		expect(createTranslator('ru')('settings.wpm')).toContain('WPM')
		expect(createTranslator('en')('guide.farnsworth.title')).toContain(
			'Farnsworth',
		)
	})

	it('keeps long German strings non-empty', () => {
		const long = Object.values(catalogs.de).filter((value) => value.length > 80)
		expect(long.length).toBeGreaterThan(0)
		expect(long.every((value) => value.trim().length > 0)).toBe(true)
	})
})

describe('locale resolution', () => {
	it('maps system tags including pt-BR and falls back to English', () => {
		expect(mapSystemLanguageTag('ru-RU')).toBe('ru')
		expect(mapSystemLanguageTag('pt-BR')).toBe('pt-BR')
		expect(mapSystemLanguageTag('de-AT')).toBe('de')
		expect(mapSystemLanguageTag('zh-CN')).toBe('en')
	})

	it('lets an explicit preference win over the device language', () => {
		expect(resolveAppLocale('tr', 'ru-RU')).toBe('tr')
		expect(resolveAppLocale('system', 'id-ID')).toBe('id')
	})
})

describe('plural categories', () => {
	it('keeps Polish 21 out of the singular form', () => {
		expect(pluralCategory('pl', 1)).toBe('one')
		expect(pluralCategory('pl', 21)).not.toBe('one')
		expect(pluralCategory('ru', 21)).toBe('one')
		expect(
			selectPlural('ru', 2, {
				one: 'one',
				few: 'few',
				many: 'many',
				other: 'other',
			}),
		).toBe('few')
	})
})

describe('store-aware defaults', () => {
	afterEach(() => {
		setActiveStoreIdForTests(null)
	})

	it('defaults RuStore to Russian and Google Play to system language', () => {
		expect(defaultLocalePreferenceForStore('rustore')).toBe('ru')
		expect(defaultLocalePreferenceForStore('googleplay')).toBe('system')
	})

	it('keeps interface language independent from a stored alphabet', async () => {
		setActiveStoreIdForTests('googleplay')
		resetStorageMigrationFlagForTests()
		await clearAllStorageForTests()
		await saveUserPreferences({
			...DEFAULT_USER_PREFERENCES,
			selectedAlphabet: 'RU',
			onboardingCompleted: true,
		})
		await saveLearningProgress({
			...DEFAULT_LEARNING_PROGRESS,
			currentCourseId: 'ru-main',
			currentLessonId: 'ru-lesson-1',
		})
		const prefs = await getUserPreferences()
		const progress = await getLearningProgress()
		expect(prefs.selectedAlphabet).toBe('RU')
		expect(progress.currentLessonId).toBe('ru-lesson-1')
		expect(defaultAlphabetForNewUser()).toBe('LATIN')
	})

	it('starts a new Google Play install on the international alphabet', async () => {
		setActiveStoreIdForTests('googleplay')
		resetStorageMigrationFlagForTests()
		await clearAllStorageForTests()
		const prefs = await getUserPreferences()
		const progress = await getLearningProgress()
		expect(prefs.selectedAlphabet).toBe('LATIN')
		expect(progress.currentCourseId).toBe('latin-main')
		expect(progress.currentLessonId).toBe('latin-lesson-1')
	})
})