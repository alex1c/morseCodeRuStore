import {
	clearAllStorageForTests,
	getLearningProgress,
	resetStorageMigrationFlagForTests,
	saveLearningProgress,
} from '@/src/storage'
import {
	clearLessonResume,
	getLessonResume,
	parseLessonResume,
	saveLessonResume,
} from '@/src/features/learning/resume'
import { saveLessonResultAndProgress } from '@/src/features/learning/progress'
import { DEFAULT_LEARNING_PROGRESS } from '@/src/types'

describe('unfinished lesson resume storage', () => {
	beforeEach(async () => {
		resetStorageMigrationFlagForTests()
		await clearAllStorageForTests()
	})

	test('saves and restores answered questions from learning progress', async () => {
		await saveLessonResume({
			lessonId: 'ru-lesson-1',
			courseId: 'ru-main',
			stage: 'quiz',
			introIndex: 1,
			questionIndex: 2,
			startedAtMs: 1000,
			results: [
				{
					questionId: 'recognition-1',
					expectedSymbolId: 'ru-a',
					selectedSymbolId: 'ru-t',
					correct: false,
				},
				{
					questionId: 'recognition-2',
					expectedSymbolId: 'ru-t',
					selectedSymbolId: 'ru-t',
					correct: true,
				},
			],
		})

		const resume = await getLessonResume()
		expect(resume?.lessonId).toBe('ru-lesson-1')
		expect(resume?.questionIndex).toBe(2)
		expect(resume?.results).toHaveLength(2)
		expect(resume?.results[0]?.correct).toBe(false)

		const progress = await getLearningProgress()
		expect(progress.currentLessonId).toBe('ru-lesson-1')
		expect(progress.completedLessonIds).toEqual([])
	})

	test('invalid snapshots are ignored and completion clears resume', async () => {
		expect(parseLessonResume({ lessonId: 1 })).toBeNull()
		await saveLearningProgress({
			...DEFAULT_LEARNING_PROGRESS,
			lessonResume: {
				lessonId: 'ru-lesson-1',
				courseId: 'ru-main',
				stage: 'quiz',
				introIndex: 0,
				questionIndex: 1,
				startedAtMs: 1,
				results: [],
			},
		})
		await saveLessonResultAndProgress({
			lessonId: 'ru-lesson-1',
			courseId: 'ru-main',
			correct: 7,
			total: 8,
			accuracyPercent: 88,
			passed: true,
			weakSymbolIds: [],
		})
		expect(await getLessonResume()).toBeNull()
		const progress = await getLearningProgress()
		expect(progress.completedLessonIds).toContain('ru-lesson-1')
		expect(progress.currentLessonId).toBe('ru-lesson-2')
	})

	test('clearLessonResume removes only the unfinished snapshot', async () => {
		await saveLessonResume({
			lessonId: 'ru-lesson-1',
			courseId: 'ru-main',
			stage: 'intro',
			introIndex: 0,
			questionIndex: 0,
			startedAtMs: 5,
			results: [],
		})
		await clearLessonResume()
		expect(await getLessonResume()).toBeNull()
		expect((await getLearningProgress()).unlockedLessonIds).toEqual(['ru-lesson-1'])
	})
})
