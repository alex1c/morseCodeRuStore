/**
 * Course titles stay localized without changing lesson ids.
 */

import { COURSES, getLessonById } from '@/src/domain/learning'
import { APP_LOCALES, localizedCourseTitle, localizedLessonTitle } from '@/src/i18n'

describe('localized course copy', () => {
	test('keeps lesson ids while translating titles in every locale', () => {
		const lesson = getLessonById('latin-lesson-2')
		expect(lesson?.id).toBe('latin-lesson-2')
		for (const locale of APP_LOCALES) {
			const title = localizedLessonTitle(lesson!, locale)
			expect(title).toContain('A')
			expect(title).toContain('N')
			if (locale !== 'en') {
				expect(title.startsWith('Lesson ')).toBe(false)
			}
		}
		expect(localizedLessonTitle(lesson!, 'ru')).toBe('Урок 2: A и N')
		expect(localizedLessonTitle(lesson!, 'de')).toBe('Lektion 2: A und N')
	})

	test('localizes the Latin course name on Stats', () => {
		const course = COURSES.find((item) => item.id === 'latin-main')!
		expect(localizedCourseTitle(course, 'en')).toBe('International course')
		expect(localizedCourseTitle(course, 'fr')).not.toBe('International / Latin')
		expect(localizedCourseTitle(course, 'ru')).toBe('Международный курс')
	})
})
