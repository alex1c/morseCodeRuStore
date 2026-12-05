import {
	assertCourseReferencesValid,
	COURSES,
	generateLessonSession,
	getCourseById,
	getSymbolById,
	listCourseNewSymbolIds,
	listDigits,
	listLatinLetters,
	listPunctuation,
	listRequiredCourseSymbolIds,
	listRussianLetters,
} from '@/src/domain'
import { reconcileUnlockedLessons } from '@/src/features/learning/progress'
import { DEFAULT_LEARNING_PROGRESS } from '@/src/types'

const LEGACY_LESSON_IDS = [
	'ru-lesson-1',
	'ru-lesson-2',
	'ru-lesson-3',
	'ru-lesson-4',
	'ru-lesson-5',
	'ru-lesson-6',
	'ru-lesson-7',
	'ru-lesson-8',
	'ru-lesson-digits-1',
	'ru-lesson-digits-2',
	'latin-lesson-1',
	'latin-lesson-2',
	'latin-lesson-3',
	'latin-lesson-4',
	'latin-lesson-5',
	'latin-lesson-6',
	'latin-lesson-7',
	'latin-lesson-8',
	'latin-lesson-digits-1',
	'latin-lesson-digits-2',
]

describe('learning courses', () => {
	test('course references are valid and no mixed alphabets', () => {
		expect(assertCourseReferencesValid()).toEqual([])
	})

	test('contains Russian and Latin course lessons', () => {
		const ru = COURSES.find((course) => course.id === 'ru-main')
		const latin = COURSES.find((course) => course.id === 'latin-main')
		expect(ru?.lessons.length).toBeGreaterThanOrEqual(5)
		expect(latin?.lessons.length).toBeGreaterThanOrEqual(5)
	})

	test('all lesson symbols exist in catalog and no duplicate new symbols', () => {
		for (const course of COURSES) {
			for (const lesson of course.lessons) {
				const set = new Set<string>()
				for (const symbolId of lesson.newSymbolIds) {
					expect(getSymbolById(symbolId)).toBeDefined()
					expect(set.has(symbolId)).toBe(false)
					set.add(symbolId)
				}
			}
		}
	})

	test('courses teach every catalog letter, digit, and punctuation symbol', () => {
		expect(listRussianLetters()).toHaveLength(33)
		expect(listLatinLetters()).toHaveLength(26)
		expect(listDigits()).toHaveLength(10)
		expect(listPunctuation()).toHaveLength(12)

		for (const courseId of ['ru-main', 'latin-main'] as const) {
			const taught = new Set(listCourseNewSymbolIds(courseId))
			for (const symbolId of listRequiredCourseSymbolIds(courseId)) {
				expect(taught.has(symbolId)).toBe(true)
			}
		}
	})

	test('legacy lesson ids stay in the catalog so stored progress remains valid', () => {
		const catalogIds = new Set(
			COURSES.flatMap((course) => course.lessons.map((lesson) => lesson.id)),
		)
		for (const lessonId of LEGACY_LESSON_IDS) {
			expect(catalogIds.has(lessonId)).toBe(true)
		}
	})

	test('every lesson session can build four-choice questions', () => {
		for (const course of COURSES) {
			for (const lesson of course.lessons) {
				const session = generateLessonSession(lesson, [], 7)
				expect(session.questions.length).toBeGreaterThan(0)
				for (const question of session.questions) {
					expect(new Set(question.optionSymbolIds).size).toBe(4)
					expect(question.optionSymbolIds).toContain(question.symbolId)
				}
			}
		}
	})
})

describe('learning progress compatibility', () => {
	test('stored legacy ids remain and a finished digit course unlocks punctuation', () => {
		const stored = {
			...DEFAULT_LEARNING_PROGRESS,
			currentCourseId: 'ru-main',
			currentLessonId: 'ru-lesson-digits-2',
			unlockedLessonIds: [
				'ru-lesson-1',
				'ru-lesson-8',
				'ru-lesson-digits-1',
				'ru-lesson-digits-2',
			],
			completedLessonIds: [
				'ru-lesson-1',
				'ru-lesson-8',
				'ru-lesson-digits-1',
				'ru-lesson-digits-2',
			],
			knownSymbolIds: ['ru-a', 'digit-9'],
			bestLessonScorePercentById: { 'ru-lesson-digits-2': 100 },
		}

		const reconciled = reconcileUnlockedLessons(stored)

		for (const lessonId of stored.unlockedLessonIds) {
			expect(reconciled.unlockedLessonIds).toContain(lessonId)
		}
		for (const lessonId of stored.completedLessonIds) {
			expect(reconciled.completedLessonIds).toContain(lessonId)
		}
		expect(reconciled.bestLessonScorePercentById['ru-lesson-digits-2']).toBe(100)
		expect(reconciled.knownSymbolIds).toEqual(stored.knownSymbolIds)
		// Completing lesson 8 now opens the inserted letter lesson.
		expect(reconciled.unlockedLessonIds).toContain('ru-lesson-9')
		// The former course end now continues into punctuation.
		expect(reconciled.unlockedLessonIds).toContain('ru-lesson-punct-1')
		expect(reconciled.currentLessonId).toBe('ru-lesson-punct-1')
		expect(getCourseById('ru-main')?.lessons.some(
			(lesson) => lesson.id === reconciled.currentLessonId,
		)).toBe(true)
	})

	test('in-progress users keep their current lesson after course expansion', () => {
		const stored = {
			...DEFAULT_LEARNING_PROGRESS,
			currentLessonId: 'ru-lesson-5',
			unlockedLessonIds: [
				'ru-lesson-1',
				'ru-lesson-2',
				'ru-lesson-3',
				'ru-lesson-4',
				'ru-lesson-5',
			],
			completedLessonIds: [
				'ru-lesson-1',
				'ru-lesson-2',
				'ru-lesson-3',
				'ru-lesson-4',
			],
		}

		const reconciled = reconcileUnlockedLessons(stored)
		expect(reconciled.currentLessonId).toBe('ru-lesson-5')
		expect(reconciled.unlockedLessonIds).toContain('ru-lesson-5')
	})
})
