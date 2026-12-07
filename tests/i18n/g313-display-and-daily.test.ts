/**
 * G3.1.3 targeted localization checks: Play display name and Daily mix source.
 */

import { getStoreConfig } from '@/src/config/store'
import { setActiveStoreIdForTests } from '@/src/config/active-store'
import { APP_DISPLAY_NAME } from '@/src/constants/app'
import { buildDailyPlan, mixSummaryKey } from '@/src/domain/daily'
import {
	APP_LOCALES,
	catalogs,
	displayedAppName,
	localizedDailyMixSummary,
} from '@/src/i18n'
import {
	clearAllStorageForTests,
	getLearningProgress,
	resetStorageMigrationFlagForTests,
	saveLearningProgress,
} from '@/src/storage'
import { DEFAULT_LEARNING_PROGRESS } from '@/src/types'
import {
	readUiPreferences,
	writeUiPreferences,
} from '@/src/i18n/preferences'

describe('G3.1.3 Play display name', () => {
	afterEach(() => {
		setActiveStoreIdForTests(null)
	})

	it('keeps the RuStore product name and localizes Google Play names', () => {
		expect(getStoreConfig('rustore').appDisplayName).toBe('Морзе-тренер')
		expect(APP_DISPLAY_NAME).toBe('Морзе-тренер')
		expect(getStoreConfig('googleplay').appDisplayName).toBe('Morse Trainer')

		setActiveStoreIdForTests('rustore')
		expect(displayedAppName('en')).toBe('Морзе-тренер')
		expect(displayedAppName('de')).toBe('Морзе-тренер')

		setActiveStoreIdForTests('googleplay')
		expect(displayedAppName('en')).toBe('Morse Trainer')
		expect(displayedAppName('ru')).toBe('Морзе-тренер')
		expect(displayedAppName('de')).toBe('Morse-Trainer')
		for (const locale of APP_LOCALES) {
			expect(catalogs[locale]['app.displayName'].trim().length).toBeGreaterThan(0)
			expect(displayedAppName(locale)).toBe(catalogs[locale]['app.displayName'])
		}
	})
})

describe('G3.1.3 Daily mix source', () => {
	it('stores a locale-independent mix key instead of a Russian label', () => {
		const plan = buildDailyPlan({
			dateKey: '2026-12-07',
			alphabet: 'LATIN',
			knownSymbolIds: ['latin-e', 'latin-t'],
			statsMap: {},
		})
		expect(plan.mixSummary).toBe(mixSummaryKey(plan.level))
		expect(plan.mixSummary).toBe('daily.mixBeginner')
		expect(plan.mixSummary).not.toMatch(/[А-Яа-яЁё]/)
	})

	it('localizes mix from level even when a saved plan still has Russian copy', () => {
		const legacy = {
			level: 'beginner' as const,
			mixSummary: 'Символы + короткие группы',
		}
		expect(localizedDailyMixSummary(legacy, 'en')).toBe(
			'Characters + short groups',
		)
		expect(localizedDailyMixSummary(legacy, 'de')).toBe(
			'Zeichen + kurze Gruppen',
		)
		expect(localizedDailyMixSummary({ level: 'beginner' }, 'en')).not.toMatch(
			/[А-Яа-яЁё]/,
		)
	})
})

describe('G3.1.3 language switch with saved progress', () => {
	beforeEach(async () => {
		resetStorageMigrationFlagForTests()
		await clearAllStorageForTests()
	})

	it('keeps lesson progress when the interface language changes', async () => {
		await saveLearningProgress({
			...DEFAULT_LEARNING_PROGRESS,
			currentCourseId: 'latin-main',
			currentLessonId: 'latin-lesson-2',
			completedLessonIds: ['latin-lesson-1'],
			knownSymbolIds: ['latin-e', 'latin-t'],
		})
		await writeUiPreferences({ locale: 'en' })
		await writeUiPreferences({ locale: 'de' })

		const progress = await getLearningProgress()
		const ui = await readUiPreferences()
		expect(ui.locale).toBe('de')
		expect(progress.completedLessonIds).toEqual(['latin-lesson-1'])
		expect(progress.currentLessonId).toBe('latin-lesson-2')
		expect(progress.knownSymbolIds).toEqual(['latin-e', 'latin-t'])
	})
})
