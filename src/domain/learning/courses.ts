import {
	getSymbolById,
	listDigits,
	listLatinLetters,
	listPunctuation,
	listRussianLetters,
} from '@/src/domain/morse'
import type { Course, CourseId, Lesson } from './types'

function makeLesson (
	id: string,
	courseId: CourseId,
	group: Lesson['group'],
	title: string,
	newSymbolIds: string[],
	reviewSymbolIds: string[],
	questionCount?: Lesson['questionCount'],
): Lesson {
	return {
		id,
		courseId,
		group,
		title,
		description: 'Короткий урок: знакомство, узнавание, закрепление и мини-проверка.',
		newSymbolIds,
		reviewSymbolIds,
		questionCount: questionCount ?? {
			recognition: 4,
			review: 4,
			miniCheck: 12,
		},
	}
}

/** First-lesson quiz stays short so a beginner can finish in 1–2 minutes. */
const STARTER_QUESTION_COUNT: Lesson['questionCount'] = {
	recognition: 4,
	review: 2,
	miniCheck: 2,
}

const RU_CORE = [
	'ru-a', 'ru-t', 'ru-n', 'ru-o', 'ru-i', 'ru-s',
	'ru-r', 'ru-v', 'ru-k', 'ru-m', 'ru-d', 'ru-u',
]

const RU_LESSONS: Lesson[] = [
	makeLesson(
		'ru-lesson-1',
		'ru-main',
		'Начало',
		'Урок 1: А и Т',
		['ru-a', 'ru-t'],
		['ru-n', 'ru-o'],
		STARTER_QUESTION_COUNT,
	),
	makeLesson('ru-lesson-2', 'ru-main', 'Начало', 'Урок 2: Н и О', ['ru-n', 'ru-o'], ['ru-a', 'ru-t']),
	makeLesson('ru-lesson-3', 'ru-main', 'Начало', 'Урок 3: И и С', ['ru-i', 'ru-s'], ['ru-a', 'ru-t', 'ru-n', 'ru-o']),
	makeLesson('ru-lesson-4', 'ru-main', 'Основные буквы', 'Урок 4: Р и В', ['ru-r', 'ru-v'], ['ru-a', 'ru-t', 'ru-n', 'ru-o', 'ru-i', 'ru-s']),
	makeLesson('ru-lesson-5', 'ru-main', 'Основные буквы', 'Урок 5: К и М', ['ru-k', 'ru-m'], ['ru-a', 'ru-t', 'ru-n', 'ru-o', 'ru-i', 'ru-s', 'ru-r', 'ru-v']),
	makeLesson('ru-lesson-6', 'ru-main', 'Продолжение', 'Урок 6: Д и У', ['ru-d', 'ru-u'], ['ru-a', 'ru-t', 'ru-n', 'ru-o', 'ru-i', 'ru-s', 'ru-r', 'ru-v', 'ru-k', 'ru-m']),
	makeLesson(
		'ru-lesson-7',
		'ru-main',
		'Группы и слова',
		'Урок 7: Е и Л — пары и группы',
		['ru-e', 'ru-l'],
		RU_CORE,
	),
	makeLesson(
		'ru-lesson-8',
		'ru-main',
		'Группы и слова',
		'Урок 8: П и Б — короткие слова',
		['ru-p', 'ru-b'],
		[...RU_CORE, 'ru-e', 'ru-l'],
	),
	// Remaining Russian letters follow the existing 16-letter starter path.
	makeLesson(
		'ru-lesson-9',
		'ru-main',
		'Продолжение',
		'Урок 9: Г и Ж',
		['ru-g', 'ru-zh'],
		[...RU_CORE, 'ru-e', 'ru-l', 'ru-p', 'ru-b'],
	),
	makeLesson(
		'ru-lesson-10',
		'ru-main',
		'Продолжение',
		'Урок 10: З и Й',
		['ru-z', 'ru-j'],
		[...RU_CORE, 'ru-e', 'ru-l', 'ru-p', 'ru-b', 'ru-g', 'ru-zh'],
	),
	makeLesson(
		'ru-lesson-11',
		'ru-main',
		'Продолжение',
		'Урок 11: Ф и Х',
		['ru-f', 'ru-h'],
		[...RU_CORE, 'ru-e', 'ru-l', 'ru-p', 'ru-b', 'ru-g', 'ru-zh', 'ru-z', 'ru-j'],
	),
	makeLesson(
		'ru-lesson-12',
		'ru-main',
		'Продолжение',
		'Урок 12: Ц и Ч',
		['ru-c', 'ru-ch'],
		[
			...RU_CORE, 'ru-e', 'ru-l', 'ru-p', 'ru-b',
			'ru-g', 'ru-zh', 'ru-z', 'ru-j', 'ru-f', 'ru-h',
		],
	),
	makeLesson(
		'ru-lesson-13',
		'ru-main',
		'Продолжение',
		'Урок 13: Ш и Щ',
		['ru-sh', 'ru-shh'],
		[
			...RU_CORE, 'ru-e', 'ru-l', 'ru-p', 'ru-b',
			'ru-g', 'ru-zh', 'ru-z', 'ru-j', 'ru-f', 'ru-h', 'ru-c', 'ru-ch',
		],
	),
	makeLesson(
		'ru-lesson-14',
		'ru-main',
		'Продолжение',
		'Урок 14: Ъ и Ы',
		['ru-hard', 'ru-y'],
		[
			...RU_CORE, 'ru-e', 'ru-l', 'ru-p', 'ru-b',
			'ru-g', 'ru-zh', 'ru-z', 'ru-j', 'ru-f', 'ru-h',
			'ru-c', 'ru-ch', 'ru-sh', 'ru-shh',
		],
	),
	makeLesson(
		'ru-lesson-15',
		'ru-main',
		'Продолжение',
		'Урок 15: Ь и Э',
		['ru-soft', 'ru-e2'],
		[
			...RU_CORE, 'ru-e', 'ru-l', 'ru-p', 'ru-b',
			'ru-g', 'ru-zh', 'ru-z', 'ru-j', 'ru-f', 'ru-h',
			'ru-c', 'ru-ch', 'ru-sh', 'ru-shh', 'ru-hard', 'ru-y',
		],
	),
	makeLesson(
		'ru-lesson-16',
		'ru-main',
		'Продолжение',
		'Урок 16: Ю, Я и Ё',
		['ru-yu', 'ru-ya', 'ru-yo'],
		[
			...RU_CORE, 'ru-e', 'ru-l', 'ru-p', 'ru-b',
			'ru-g', 'ru-zh', 'ru-z', 'ru-j', 'ru-f', 'ru-h',
			'ru-c', 'ru-ch', 'ru-sh', 'ru-shh', 'ru-hard', 'ru-y',
			'ru-soft', 'ru-e2',
		],
	),
	makeLesson(
		'ru-lesson-digits-1',
		'ru-main',
		'Цифры',
		'Урок: цифры 0–4',
		['digit-0', 'digit-1', 'digit-2', 'digit-3', 'digit-4'],
		[],
	),
	makeLesson(
		'ru-lesson-digits-2',
		'ru-main',
		'Цифры',
		'Урок: цифры 5–9',
		['digit-5', 'digit-6', 'digit-7', 'digit-8', 'digit-9'],
		['digit-0', 'digit-1', 'digit-2', 'digit-3', 'digit-4'],
	),
	// ITU punctuation is taught after digits so letter progress stays sequential.
	makeLesson(
		'ru-lesson-punct-1',
		'ru-main',
		'Знаки',
		'Урок: точка, запятая, вопрос',
		['punct-period', 'punct-comma', 'punct-question'],
		['digit-0', 'digit-1', 'digit-2', 'digit-3'],
	),
	makeLesson(
		'ru-lesson-punct-2',
		'ru-main',
		'Знаки',
		'Урок: дробь, равенство, плюс',
		['punct-slash', 'punct-equals', 'punct-plus'],
		['punct-period', 'punct-comma', 'punct-question'],
	),
	makeLesson(
		'ru-lesson-punct-3',
		'ru-main',
		'Знаки',
		'Урок: минус и скобки',
		['punct-minus', 'punct-lparen', 'punct-rparen'],
		['punct-slash', 'punct-equals', 'punct-plus'],
	),
	makeLesson(
		'ru-lesson-punct-4',
		'ru-main',
		'Знаки',
		'Урок: двоеточие и кавычки',
		['punct-colon', 'punct-apostrophe', 'punct-quote'],
		['punct-minus', 'punct-lparen', 'punct-rparen'],
	),
]

const LATIN_CORE = [
	'latin-e', 'latin-t', 'latin-a', 'latin-n', 'latin-o', 'latin-i',
	'latin-s', 'latin-r', 'latin-k', 'latin-m', 'latin-d', 'latin-u',
]

const LATIN_LESSONS: Lesson[] = [
	makeLesson(
		'latin-lesson-1',
		'latin-main',
		'Начало',
		'Lesson 1: E and T',
		['latin-e', 'latin-t'],
		['latin-a', 'latin-n'],
		STARTER_QUESTION_COUNT,
	),
	makeLesson('latin-lesson-2', 'latin-main', 'Начало', 'Lesson 2: A and N', ['latin-a', 'latin-n'], ['latin-e', 'latin-t']),
	makeLesson('latin-lesson-3', 'latin-main', 'Начало', 'Lesson 3: O and I', ['latin-o', 'latin-i'], ['latin-e', 'latin-t', 'latin-a', 'latin-n']),
	makeLesson('latin-lesson-4', 'latin-main', 'Основные буквы', 'Lesson 4: S and R', ['latin-s', 'latin-r'], ['latin-e', 'latin-t', 'latin-a', 'latin-n', 'latin-o', 'latin-i']),
	makeLesson('latin-lesson-5', 'latin-main', 'Основные буквы', 'Lesson 5: K and M', ['latin-k', 'latin-m'], ['latin-e', 'latin-t', 'latin-a', 'latin-n', 'latin-o', 'latin-i', 'latin-s', 'latin-r']),
	makeLesson('latin-lesson-6', 'latin-main', 'Продолжение', 'Lesson 6: D and U', ['latin-d', 'latin-u'], ['latin-e', 'latin-t', 'latin-a', 'latin-n', 'latin-o', 'latin-i', 'latin-s', 'latin-r', 'latin-k', 'latin-m']),
	makeLesson(
		'latin-lesson-7',
		'latin-main',
		'Группы и слова',
		'Lesson 7: L and F — pairs and groups',
		['latin-l', 'latin-f'],
		LATIN_CORE,
	),
	makeLesson(
		'latin-lesson-8',
		'latin-main',
		'Группы и слова',
		'Lesson 8: P and B — short words',
		['latin-p', 'latin-b'],
		[...LATIN_CORE, 'latin-l', 'latin-f'],
	),
	// Remaining Latin letters follow the existing 16-letter starter path.
	makeLesson(
		'latin-lesson-9',
		'latin-main',
		'Продолжение',
		'Lesson 9: C and G',
		['latin-c', 'latin-g'],
		[...LATIN_CORE, 'latin-l', 'latin-f', 'latin-p', 'latin-b'],
	),
	makeLesson(
		'latin-lesson-10',
		'latin-main',
		'Продолжение',
		'Lesson 10: H and J',
		['latin-h', 'latin-j'],
		[...LATIN_CORE, 'latin-l', 'latin-f', 'latin-p', 'latin-b', 'latin-c', 'latin-g'],
	),
	makeLesson(
		'latin-lesson-11',
		'latin-main',
		'Продолжение',
		'Lesson 11: Q and V',
		['latin-q', 'latin-v'],
		[
			...LATIN_CORE, 'latin-l', 'latin-f', 'latin-p', 'latin-b',
			'latin-c', 'latin-g', 'latin-h', 'latin-j',
		],
	),
	makeLesson(
		'latin-lesson-12',
		'latin-main',
		'Продолжение',
		'Lesson 12: W and X',
		['latin-w', 'latin-x'],
		[
			...LATIN_CORE, 'latin-l', 'latin-f', 'latin-p', 'latin-b',
			'latin-c', 'latin-g', 'latin-h', 'latin-j', 'latin-q', 'latin-v',
		],
	),
	makeLesson(
		'latin-lesson-13',
		'latin-main',
		'Продолжение',
		'Lesson 13: Y and Z',
		['latin-y', 'latin-z'],
		[
			...LATIN_CORE, 'latin-l', 'latin-f', 'latin-p', 'latin-b',
			'latin-c', 'latin-g', 'latin-h', 'latin-j',
			'latin-q', 'latin-v', 'latin-w', 'latin-x',
		],
	),
	makeLesson(
		'latin-lesson-digits-1',
		'latin-main',
		'Цифры',
		'Lesson: digits 0–4',
		['digit-0', 'digit-1', 'digit-2', 'digit-3', 'digit-4'],
		[],
	),
	makeLesson(
		'latin-lesson-digits-2',
		'latin-main',
		'Цифры',
		'Lesson: digits 5–9',
		['digit-5', 'digit-6', 'digit-7', 'digit-8', 'digit-9'],
		['digit-0', 'digit-1', 'digit-2', 'digit-3', 'digit-4'],
	),
	// ITU punctuation is taught after digits so letter progress stays sequential.
	makeLesson(
		'latin-lesson-punct-1',
		'latin-main',
		'Знаки',
		'Lesson: period, comma, question',
		['punct-period', 'punct-comma', 'punct-question'],
		['digit-0', 'digit-1', 'digit-2', 'digit-3'],
	),
	makeLesson(
		'latin-lesson-punct-2',
		'latin-main',
		'Знаки',
		'Lesson: slash, equals, plus',
		['punct-slash', 'punct-equals', 'punct-plus'],
		['punct-period', 'punct-comma', 'punct-question'],
	),
	makeLesson(
		'latin-lesson-punct-3',
		'latin-main',
		'Знаки',
		'Lesson: minus and parentheses',
		['punct-minus', 'punct-lparen', 'punct-rparen'],
		['punct-slash', 'punct-equals', 'punct-plus'],
	),
	makeLesson(
		'latin-lesson-punct-4',
		'latin-main',
		'Знаки',
		'Lesson: colon and quotes',
		['punct-colon', 'punct-apostrophe', 'punct-quote'],
		['punct-minus', 'punct-lparen', 'punct-rparen'],
	),
]

export const COURSES: Course[] = [
	{
		id: 'ru-main',
		title: 'Русский курс',
		alphabet: 'RU',
		lessons: RU_LESSONS,
	},
	{
		id: 'latin-main',
		title: 'International / Latin',
		alphabet: 'LATIN',
		lessons: LATIN_LESSONS,
	},
]

export function getCourseById (courseId: CourseId): Course | undefined {
	return COURSES.find((course) => course.id === courseId)
}

/** Count completed lessons that belong to the active course only. */
export function countCompletedCourseLessons (
	courseId: string,
	completedLessonIds: string[],
): number {
	const course = getCourseById(courseId as CourseId)
	if (!course) {
		return 0
	}
	const lessonIds = new Set(course.lessons.map((lesson) => lesson.id))
	return completedLessonIds.filter((id) => lessonIds.has(id)).length
}

export function getLessonById (lessonId: string): Lesson | undefined {
	for (const course of COURSES) {
		const lesson = course.lessons.find((item) => item.id === lessonId)
		if (lesson) {
			return lesson
		}
	}
	return undefined
}

export function listCourseSymbols (courseId: CourseId): string[] {
	const course = getCourseById(courseId)
	if (!course) {
		return []
	}
	const set = new Set<string>()
	for (const lesson of course.lessons) {
		for (const id of lesson.newSymbolIds) {
			set.add(id)
		}
		for (const id of lesson.reviewSymbolIds) {
			set.add(id)
		}
	}
	return [...set]
}

export function getCourseAlphabetSymbols (courseId: CourseId): string[] {
	return courseId === 'ru-main'
		? listRussianLetters().map((symbol) => symbol.id)
		: listLatinLetters().map((symbol) => symbol.id)
}

/**
 * Validate that every lesson references catalog ids from the expected family.
 * Digit and punctuation lessons may mix the course alphabet only in review ids.
 */
export function assertCourseReferencesValid (): string[] {
	const errors: string[] = []
	for (const course of COURSES) {
		for (const lesson of course.lessons) {
			const allowDigits = lesson.group === 'Цифры'
			const allowPunctuation = lesson.group === 'Знаки'
			const seenNew = new Set<string>()
			for (const id of lesson.newSymbolIds) {
				if (seenNew.has(id)) {
					errors.push(`duplicate new symbol ${id} in ${lesson.id}`)
				}
				seenNew.add(id)
				const symbol = getSymbolById(id)
				if (!symbol) {
					errors.push(`unknown symbol ${id} in ${lesson.id}`)
					continue
				}
				if (allowDigits) {
					if (symbol.family !== 'DIGIT') {
						errors.push(
							`digit lesson ${lesson.id} expected DIGIT, got ${symbol.family} (${id})`,
						)
					}
					continue
				}
				if (allowPunctuation) {
					if (symbol.family !== 'PUNCTUATION') {
						errors.push(
							`punctuation lesson ${lesson.id} expected PUNCTUATION, got ${symbol.family} (${id})`,
						)
					}
					continue
				}
				if (course.id === 'ru-main' && symbol.family !== 'RU') {
					errors.push(`mixed alphabet symbol ${id} in ${lesson.id}`)
				}
				if (course.id === 'latin-main' && symbol.family !== 'LATIN') {
					errors.push(`mixed alphabet symbol ${id} in ${lesson.id}`)
				}
			}
		}
	}
	return errors
}

/**
 * Unique symbol ids introduced as new material in a course.
 * Review ids are ignored so coverage reflects taught symbols.
 */
export function listCourseNewSymbolIds (courseId: CourseId): string[] {
	const course = getCourseById(courseId)
	if (!course) {
		return []
	}
	const ids: string[] = []
	const seen = new Set<string>()
	for (const lesson of course.lessons) {
		for (const id of lesson.newSymbolIds) {
			if (!seen.has(id)) {
				seen.add(id)
				ids.push(id)
			}
		}
	}
	return ids
}

/**
 * Required catalog coverage for a complete RuStore course:
 * every enabled letter of the course alphabet, all digits, all punctuation.
 */
export function listRequiredCourseSymbolIds (courseId: CourseId): string[] {
	const letters = courseId === 'ru-main'
		? listRussianLetters()
		: listLatinLetters()
	return [
		...letters.map((symbol) => symbol.id),
		...listDigits().map((symbol) => symbol.id),
		...listPunctuation().map((symbol) => symbol.id),
	]
}
