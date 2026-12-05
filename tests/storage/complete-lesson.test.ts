import {
	clearAllStorageForTests,
	getLearningProgress,
	getSessionHistory,
	resetStorageMigrationFlagForTests,
} from '@/src/storage'
import { completeLessonAttempt } from '@/src/features/learning/completeLesson'
import { saveLessonResume } from '@/src/features/learning/resume'

describe('completeLessonAttempt', () => {
	beforeEach(async () => {
		resetStorageMigrationFlagForTests()
		await clearAllStorageForTests()
	})

	test('writes progress and one history record, then skips a second history write', async () => {
		await saveLessonResume({
			lessonId: 'ru-lesson-1',
			courseId: 'ru-main',
			stage: 'quiz',
			introIndex: 1,
			questionIndex: 7,
			startedAtMs: 1000,
			results: [
				{
					questionId: 'recognition-1',
					expectedSymbolId: 'ru-a',
					selectedSymbolId: 'ru-a',
					correct: true,
				},
			],
		})

		const first = await completeLessonAttempt({
			lessonId: 'ru-lesson-1',
			courseId: 'ru-main',
			results: [
				{
					questionId: 'recognition-1',
					expectedSymbolId: 'ru-a',
					selectedSymbolId: 'ru-a',
					correct: true,
				},
			],
			startedAtMs: 1000,
			historyAlreadyWritten: false,
		})
		expect(first.historyWritten).toBe(true)
		expect(first.result.passed).toBe(true)

		const progress = await getLearningProgress()
		expect(progress.completedLessonIds).toContain('ru-lesson-1')
		expect(progress.lessonResume).toBeNull()

		const historyAfterFirst = await getSessionHistory()
		expect(historyAfterFirst.sessions).toHaveLength(1)
		expect(historyAfterFirst.sessions[0]?.lessonId).toBe('ru-lesson-1')

		await completeLessonAttempt({
			lessonId: 'ru-lesson-1',
			courseId: 'ru-main',
			results: first.result.total
				? [
					{
						questionId: 'recognition-1',
						expectedSymbolId: 'ru-a',
						selectedSymbolId: 'ru-a',
						correct: true,
					},
				]
				: [],
			startedAtMs: 1000,
			historyAlreadyWritten: true,
		})
		const historyAfterSecond = await getSessionHistory()
		expect(historyAfterSecond.sessions).toHaveLength(1)
	})
})
