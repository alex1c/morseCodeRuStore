/**
 * Display helpers for course, lesson and learning-guide copy.
 * Stable ids stay in domain data; only the visible strings are localized.
 */

import { LEARNING_TOPICS, type LearningTopic } from '@/src/domain/learning-guide'
import type { Course, Lesson } from '@/src/domain/learning'
import { getSymbolById } from '@/src/domain/morse'

import type { DailyMasteryLevel } from '@/src/domain/daily'
import { getActiveStoreId } from '@/src/config/active-store'
import { APP_DISPLAY_NAME } from '@/src/constants/app'
import type { StoreId } from '@/src/config/store'

import type { MessageKey } from './dictionaries'
import { createTranslator } from './translate'
import type { AppLocale } from './locale'

const DAILY_MIX_KEYS: Record<DailyMasteryLevel, MessageKey> = {
	beginner: 'daily.mixBeginner',
	intermediate: 'daily.mixGrowing',
	advanced: 'daily.mixAdvanced',
}

/**
 * Localize Daily mix from mastery level or a persisted key/legacy Russian label.
 * Saved plans must not keep a previous-language string after a locale switch.
 */
export function localizedDailyMixSummary (
	plan: { level?: DailyMasteryLevel; mixSummary?: string } | null | undefined,
	locale: AppLocale,
): string {
	const t = createTranslator(locale)
	if (plan?.level && DAILY_MIX_KEYS[plan.level]) {
		return t(DAILY_MIX_KEYS[plan.level])
	}
	const raw = plan?.mixSummary ?? ''
	if (raw === 'daily.mixBeginner' || raw === 'Символы + короткие группы') {
		return t('daily.mixBeginner')
	}
	if (
		raw === 'daily.mixGrowing' ||
		raw === 'Слабые символы + группы + короткие слова'
	) {
		return t('daily.mixGrowing')
	}
	if (raw === 'daily.mixAdvanced' || raw === 'Группы + слова + цифры + фразы') {
		return t('daily.mixAdvanced')
	}
	return raw || t('home.mixed')
}

/**
 * RuStore keeps the published Russian product name.
 * Google Play follows the active interface language.
 */
export function displayedAppName (
	locale: AppLocale,
	storeId: StoreId = getActiveStoreId(),
): string {
	if (storeId !== 'googleplay') {
		return APP_DISPLAY_NAME
	}
	return createTranslator(locale)('app.displayName')
}

const GROUP_KEYS: Record<Lesson['group'], MessageKey> = {
	Начало: 'group.start',
	'Основные буквы': 'group.core',
	Продолжение: 'group.continue',
	'Группы и слова': 'group.words',
	Цифры: 'group.digits',
	Знаки: 'group.punct',
}

export function localizedCourseTitle (
	course: Course,
	locale: AppLocale,
): string {
	const t = createTranslator(locale)
	return course.id === 'latin-main' ? t('course.latin') : t('course.russian')
}

export function localizedLessonGroup (
	group: Lesson['group'],
	locale: AppLocale,
): string {
	return createTranslator(locale)(GROUP_KEYS[group])
}

const SPECIAL_LESSON_KEYS: Record<string, MessageKey> = {
	'latin-lesson-digits-1': 'course.digitsLow',
	'latin-lesson-digits-2': 'course.digitsHigh',
	'latin-lesson-punct-1': 'course.punctPeriod',
	'latin-lesson-punct-2': 'course.punctSlash',
	'latin-lesson-punct-3': 'course.punctMinus',
	'latin-lesson-punct-4': 'course.punctColon',
	'ru-lesson-digits-1': 'course.digitsLow',
	'ru-lesson-digits-2': 'course.digitsHigh',
	'ru-lesson-punct-1': 'course.punctPeriod',
	'ru-lesson-punct-2': 'course.punctSlash',
	'ru-lesson-punct-3': 'course.punctMinus',
	'ru-lesson-punct-4': 'course.punctColon',
}

function lessonSymbols (lesson: Lesson, andWord: string): string {
	const chars = lesson.newSymbolIds.map(
		(id) => getSymbolById(id)?.character ?? id,
	)
	if (chars.length <= 1) {
		return chars[0] ?? ''
	}
	if (chars.length === 2) {
		return `${chars[0]} ${andWord} ${chars[1]}`
	}
	return `${chars.slice(0, -1).join(', ')} ${andWord} ${chars[chars.length - 1]}`
}

/**
 * Localizes a lesson title from the stable lesson id and new symbols.
 * Stored Russian/English titles stay in domain data and are not rewritten.
 */
export function localizedLessonTitle (
	lesson: Lesson,
	locale: AppLocale,
): string {
	const t = createTranslator(locale)
	const special = SPECIAL_LESSON_KEYS[lesson.id]
	if (special) {
		return t(special)
	}
	const numbered = lesson.id.match(/-lesson-(\d+)$/)
	if (!numbered) {
		return lesson.title
	}
	const base = t('course.lessonNumber', {
		lesson: t('nav.lesson'),
		n: numbered[1],
		symbols: lessonSymbols(lesson, t('course.and')),
	})
	if (lesson.id.endsWith('-lesson-7')) {
		return `${base} — ${t('course.pairsGroups')}`
	}
	if (lesson.id.endsWith('-lesson-8')) {
		return `${base} — ${t('course.shortWords')}`
	}
	return base
}

const TOPIC_KEYS: Record<
	string,
	{ title: MessageKey; paragraphs: MessageKey[]; action?: MessageKey }
> = {
	'what-is-morse': {
		title: 'guide.what.title',
		paragraphs: ['guide.what.p1', 'guide.what.p2', 'guide.what.p3'],
		action: 'guide.what.action',
	},
	'learn-by-ear': {
		title: 'guide.ear.title',
		paragraphs: ['guide.ear.p1', 'guide.ear.p2', 'guide.ear.p3'],
	},
	'visual-alphabet': {
		title: 'guide.visual.title',
		paragraphs: ['guide.visual.p1', 'guide.visual.p2', 'guide.visual.p3'],
	},
	'how-lessons-work': {
		title: 'guide.lessons.title',
		paragraphs: ['guide.lessons.p1', 'guide.lessons.p2', 'guide.lessons.p3'],
		action: 'guide.lessons.action',
	},
	wpm: {
		title: 'guide.wpm.title',
		paragraphs: ['guide.wpm.p1', 'guide.wpm.p2', 'guide.wpm.p3'],
	},
	farnsworth: {
		title: 'guide.farnsworth.title',
		paragraphs: [
			'guide.farnsworth.p1',
			'guide.farnsworth.p2',
			'guide.farnsworth.p3',
		],
	},
	receive: {
		title: 'guide.receive.title',
		paragraphs: ['guide.receive.p1', 'guide.receive.p2', 'guide.receive.p3'],
		action: 'guide.receive.action',
	},
	transmit: {
		title: 'guide.transmit.title',
		paragraphs: [
			'guide.transmit.p1',
			'guide.transmit.p2',
			'guide.transmit.p3',
		],
		action: 'guide.transmit.action',
	},
	'my-errors': {
		title: 'guide.errors.title',
		paragraphs: ['guide.errors.p1', 'guide.errors.p2', 'guide.errors.p3'],
		action: 'guide.errors.action',
	},
	'words-phrases': {
		title: 'guide.words.title',
		paragraphs: ['guide.words.p1', 'guide.words.p2', 'guide.words.p3'],
	},
}

/** Maps stable Russian backup error strings onto the active locale. */
export function localizeBackupError (
	error: string,
	t: (key: MessageKey) => string,
): string {
	if (error === 'Не удалось создать резервную копию.') {
		return t('backup.exportError')
	}
	if (error === 'Обмен файлами недоступен на этом устройстве.') {
		return t('backup.shareUnavailable')
	}
	if (error === 'Не удалось прочитать резервную копию.') {
		return t('backup.readError')
	}
	return error
}

/** Maps stable Russian playback/torch errors onto the active locale. */
export function localizePlaybackError (
	error: string,
	t: (key: MessageKey, params?: Record<string, string | number>) => string,
): string {
	if (error === 'Не удалось воспроизвести сигнал.') {
		return t('play.failed')
	}
	if (error === 'Не удалось воспроизвести сигнал. Попробуйте ещё раз.') {
		return t('play.failedRetry')
	}
	if (error === 'Пустой сигнал.') {
		return t('play.empty')
	}
	if (error === 'Нет данных для воспроизведения.') {
		return t('play.noData')
	}
	if (error === 'Фонарик недоступен на этом устройстве. Нужна камера с вспышкой.') {
		return t('play.flashUnavailable')
	}
	if (
		error ===
		'Доступ к камере запрещён. Разрешите его в настройках системы, чтобы использовать фонарик.'
	) {
		return t('play.cameraDenied')
	}
	if (error === 'Нужен доступ к камере для фонарика Морзе.') {
		return t('play.cameraNeeded')
	}
	if (error === 'Нажмите «Воспроизвести», чтобы включить фонарик.') {
		return t('play.retryAfterCamera')
	}
	if (error === 'Воспроизведение отменено.') {
		return t('play.cancelled')
	}
	if (error === 'Камера не готова. Повторите запуск фонарика.') {
		return t('play.cameraNotReady')
	}
	if (error === 'Символ не найден.') {
		return t('symbol.missing')
	}
	const limit = error.match(/^Воспроизведение ограничено (\d+) символами\.$/)
	if (limit) {
		return t('play.limitChars', { count: Number(limit[1]) })
	}
	return error
}

/** Maps the stable phrase-lock reason onto the active locale. */
export function localizePracticeBlockReason (
	reason: string,
	t: (key: MessageKey) => string,
): string {
	if (reason === 'Фразы откроются после изучения большего количества букв.') {
		return t('daily.phrasesLocked')
	}
	return reason
}

/**
 * Maps stable Russian domain lesson-result copy onto the active locale.
 * Lesson ids and analytics payloads stay unchanged.
 */
export function localizeLessonResultCopy (
	copy: { title: string; message: string },
	t: (key: MessageKey, params?: Record<string, string | number>) => string,
	counts: { correct: number; total: number },
): { title: string; message: string } {
	if (copy.title === 'Первый шаг сделан!') {
		return { title: t('lesson.firstDone'), message: t('lesson.firstDoneBody') }
	}
	if (copy.title === 'Хорошее начало') {
		return {
			title: t('lesson.goodStart'),
			message: t('lesson.goodStartBody', counts),
		}
	}
	if (copy.message === 'Отличная работа. Следующий урок уже открыт.') {
		return { title: t('lesson.done'), message: t('lesson.doneBody') }
	}
	return { title: t('lesson.done'), message: t('lesson.retryBody') }
}

/** Returns learning topics with localized titles, paragraphs and actions. */
export function localizedLearningTopics (locale: AppLocale): LearningTopic[] {
	const t = createTranslator(locale)
	return LEARNING_TOPICS.map((topic) => {
		const keys = TOPIC_KEYS[topic.id]
		if (!keys) {
			return topic
		}
		return {
			...topic,
			title: t(keys.title),
			paragraphs: keys.paragraphs.map((key) => t(key)),
			action: topic.action
				? {
						...topic.action,
						label: keys.action ? t(keys.action) : topic.action.label,
					}
				: undefined,
		}
	})
}
