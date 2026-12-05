import {
	buildLessonAnswerFeedback,
	buildLessonResultCopy,
	generateLessonSession,
	getLessonById,
	homeLearningCtaLabel,
	isStarterLesson,
	lessonQuestionTotal,
	nextUnansweredQuestionIndex,
	resumeMatchesLesson,
} from '@/src/domain'

describe('starter lesson flow', () => {
	test('first lessons stay short while later lessons keep the original quiz size', () => {
		const ruFirst = getLessonById('ru-lesson-1')
		const latinFirst = getLessonById('latin-lesson-1')
		const ruSecond = getLessonById('ru-lesson-2')
		expect(ruFirst).toBeDefined()
		expect(latinFirst).toBeDefined()
		expect(ruSecond).toBeDefined()
		expect(isStarterLesson('ru-lesson-1')).toBe(true)
		expect(isStarterLesson('latin-lesson-1')).toBe(true)
		expect(isStarterLesson('ru-lesson-2')).toBe(false)
		expect(lessonQuestionTotal(ruFirst!)).toBeGreaterThanOrEqual(6)
		expect(lessonQuestionTotal(ruFirst!)).toBeLessThanOrEqual(8)
		expect(lessonQuestionTotal(latinFirst!)).toBe(8)
		expect(lessonQuestionTotal(ruSecond!)).toBe(20)
		expect(
			generateLessonSession(ruFirst!, ruFirst!.reviewSymbolIds, 1).questions,
		).toHaveLength(8)
	})

	test('starter mistakes explain the correct letter and Morse rhythm', () => {
		const wrong = buildLessonAnswerFeedback({
			lessonId: 'ru-lesson-1',
			isCorrect: false,
			expectedSymbolId: 'ru-a',
		})
		expect(wrong.title).toContain('А')
		expect(wrong.detail).toContain('точка')
		expect(wrong.detail).toContain('тире')

		const later = buildLessonAnswerFeedback({
			lessonId: 'ru-lesson-2',
			isCorrect: false,
			expectedSymbolId: 'ru-n',
		})
		expect(later.title).toContain('Неверно')
		expect(later.detail).toBeNull()
	})

	test('first lesson result copy is motivating', () => {
		const copy = buildLessonResultCopy({
			lessonId: 'ru-lesson-1',
			passed: true,
			correct: 8,
			total: 8,
		})
		expect(copy.title).toBe('Первый шаг сделан!')
		expect(copy.message.length).toBeGreaterThan(20)
	})

	test('home CTA switches after progress or an unfinished lesson', () => {
		expect(homeLearningCtaLabel({
			completedLessonCount: 0,
			hasLessonResume: false,
		})).toBe('Начать обучение')
		expect(homeLearningCtaLabel({
			completedLessonCount: 0,
			hasLessonResume: true,
		})).toBe('Продолжить обучение')
		expect(homeLearningCtaLabel({
			completedLessonCount: 2,
			hasLessonResume: false,
		})).toBe('Продолжить обучение')
	})

	test('resume helpers keep the current lesson and skip answered questions', () => {
		expect(resumeMatchesLesson({ lessonId: 'ru-lesson-1' }, 'ru-lesson-1')).toBe(true)
		expect(resumeMatchesLesson({ lessonId: 'ru-lesson-1' }, 'ru-lesson-2')).toBe(false)
		expect(nextUnansweredQuestionIndex([
			{
				questionId: 'recognition-1',
				expectedSymbolId: 'ru-a',
				selectedSymbolId: 'ru-a',
				correct: true,
			},
		], 8)).toBe(1)
	})
})
