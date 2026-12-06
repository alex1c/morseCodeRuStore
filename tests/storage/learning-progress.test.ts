import {
	clearAllStorageForTests,
	ensureStorageMigrated,
	getLearningProgress,
	resetStorageMigrationFlagForTests,
	saveLearningProgress,
	STORAGE_KEYS,
} from '@/src/storage'
import AsyncStorage from '@react-native-async-storage/async-storage'
import {
	chooseCurrentCourse,
	ensureCourseDefaults,
	saveLessonResultAndProgress,
} from '@/src/features/learning/progress'

describe('learning progress persistence', () => {
	beforeEach(async () => {
		resetStorageMigrationFlagForTests()
		await clearAllStorageForTests()
	})

	test('fresh user starts from first lesson', async () => {
		const progress = await getLearningProgress()
		expect(progress.currentCourseId).toBe('ru-main')
		expect(progress.currentLessonId).toBe('ru-lesson-1')
	})

	test('successful completion saves completed and advances lesson', async () => {
		await saveLessonResultAndProgress({
			lessonId: 'ru-lesson-1',
			courseId: 'ru-main',
			correct: 18,
			total: 20,
			accuracyPercent: 90,
			passed: true,
			weakSymbolIds: [],
		})
		const progress = await getLearningProgress()
		expect(progress.completedLessonIds).toContain('ru-lesson-1')
		expect(progress.currentLessonId).toBe('ru-lesson-2')
		expect(progress.bestLessonScorePercentById['ru-lesson-1']).toBe(90)
	})

	test('completed lesson remains completed after app restart simulation', async () => {
		const p = await getLearningProgress()
		await saveLearningProgress({
			...p,
			completedLessonIds: ['ru-lesson-1'],
		})
		resetStorageMigrationFlagForTests()
		const loaded = await getLearningProgress()
		expect(loaded.completedLessonIds).toContain('ru-lesson-1')
	})

	test('course selection is persisted', async () => {
		await chooseCurrentCourse('latin-main')
		const progress = await getLearningProgress()
		expect(progress.currentCourseId).toBe('latin-main')
		expect(progress.currentLessonId).toBe('latin-lesson-1')
	})

	test.each(['ru-main', 'latin-main'] as const)(
		'legacy %s-only progress keeps both first lessons accessible on switching',
		async (courseId) => {
			const prefix = courseId === 'ru-main' ? 'ru' : 'latin'
			const old = {
				...await getLearningProgress(),
				currentCourseId: courseId,
				currentLessonId: `${prefix}-lesson-2`,
				unlockedLessonIds: [`${prefix}-lesson-1`, `${prefix}-lesson-2`],
				completedLessonIds: [`${prefix}-lesson-1`],
				bestLessonScorePercentById: { [`${prefix}-lesson-1`]: 30 },
				knownSymbolIds: [prefix === 'ru' ? 'ru-a' : 'latin-e'],
				lastSessionDate: '2026-12-05',
			}
			await saveLearningProgress(old)
			resetStorageMigrationFlagForTests()
			const loaded = await ensureCourseDefaults('BOTH')
			expect(loaded.unlockedLessonIds).toEqual(expect.arrayContaining([
				'ru-lesson-1', 'latin-lesson-1', `${prefix}-lesson-2`,
			]))
			expect(loaded.currentLessonId).toBe(old.currentLessonId)
			for (const target of ['latin-main', 'ru-main', 'latin-main'] as const) {
				const selected = await chooseCurrentCourse(target)
				expect(selected.unlockedLessonIds).toEqual(loaded.unlockedLessonIds)
				expect(selected.completedLessonIds).toEqual(old.completedLessonIds)
				expect(selected.bestLessonScorePercentById).toEqual(old.bestLessonScorePercentById)
				expect(selected.knownSymbolIds).toEqual(old.knownSymbolIds)
				expect(selected.lastSessionDate).toBe(old.lastSessionDate)
			}
			const other = prefix === 'ru' ? 'latin' : 'ru'
			expect(loaded.unlockedLessonIds).not.toContain(`${other}-lesson-2`)
			expect(loaded.unlockedLessonIds).not.toContain(`${prefix}-lesson-3`)
		},
	)

	test('direct switch on legacy data persists the first lesson unlock', async () => {
		const before = await getLearningProgress()
		const selected = await chooseCurrentCourse('latin-main')
		expect(selected.unlockedLessonIds).toContain('latin-lesson-1')
		expect(selected.unlockedLessonIds).toContain('ru-lesson-1')
		expect(selected.completedLessonIds).toEqual(before.completedLessonIds)
		expect((await getLearningProgress()).unlockedLessonIds).toEqual(selected.unlockedLessonIds)
	})

	test('migration from phase 1 progress adds new fields', async () => {
		await AsyncStorage.setItem(
			STORAGE_KEYS.meta,
			JSON.stringify({ schemaVersion: 1 }),
		)
		await AsyncStorage.setItem(
			STORAGE_KEYS.progress,
			JSON.stringify({
				currentLessonId: 'lesson-1',
				unlockedLessonIds: ['lesson-1'],
				knownSymbolIds: ['ru-a'],
				lastSessionDate: null,
			}),
		)
		resetStorageMigrationFlagForTests()
		await ensureStorageMigrated()
		const progress = await getLearningProgress()
		expect(progress.currentCourseId).toBe('ru-main')
		expect(progress.completedLessonIds).toEqual([])
		expect(progress.bestLessonScorePercentById).toEqual({})
	})
})
