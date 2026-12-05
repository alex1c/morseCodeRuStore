import { getSymbolById, sequenceToPattern } from '@/src/domain/morse'
import { describeMorsePattern } from '@/src/features/translator'
import type { Lesson, LessonQuestionResult } from './types'

/** First lessons of each course use the beginner-friendly short flow. */
export function isStarterLesson (lessonId: string): boolean {
	return lessonId === 'ru-lesson-1' || lessonId === 'latin-lesson-1'
}

/** Stable seed so a resumed lesson rebuilds the same question list. */
export function lessonSessionSeed (lessonId: string): number {
	return lessonId
		.split('')
		.reduce((sum, ch) => sum + ch.charCodeAt(0), 0)
}

/** Catalog ids used to play a lone dot and a lone dash without new audio APIs. */
export function starterToneSymbolIds (courseId: string): {
	dotSymbolId: string
	dashSymbolId: string
} {
	if (courseId === 'latin-main') {
		return { dotSymbolId: 'latin-e', dashSymbolId: 'latin-t' }
	}
	return { dotSymbolId: 'ru-e', dashSymbolId: 'ru-t' }
}

/** Count of training questions generated for a lesson. */
export function lessonQuestionTotal (lesson: Lesson): number {
	return (
		lesson.questionCount.recognition +
		lesson.questionCount.review +
		lesson.questionCount.miniCheck
	)
}

/**
 * Beginner-facing answer feedback.
 * Starter lessons explain the Morse rhythm; later lessons keep the short copy.
 */
export function buildLessonAnswerFeedback (input: {
	lessonId: string
	isCorrect: boolean
	expectedSymbolId: string
}): { title: string; detail: string | null } {
	const symbol = getSymbolById(input.expectedSymbolId)
	const character = symbol?.character ?? '?'
	const rhythm = symbol
		? describeMorsePattern(sequenceToPattern(symbol.code))
		: ''

	if (!isStarterLesson(input.lessonId)) {
		return {
			title: input.isCorrect
				? 'Верно!'
				: `Неверно. Правильный ответ: ${character}`,
			detail: null,
		}
	}

	if (input.isCorrect) {
		return {
			title: `Верно! Это ${character}.`,
			detail: rhythm ? `Ритм: ${rhythm}.` : null,
		}
	}

	return {
		title: `Почти. Правильный ответ: ${character}.`,
		detail: rhythm
			? `Слушай ритм: ${rhythm}. Можно прослушать ещё раз.`
			: 'Послушай сигнал ещё раз и сравни с вариантами.',
	}
}

/** Motivating result copy; first-lesson success is called out separately. */
export function buildLessonResultCopy (input: {
	lessonId: string
	passed: boolean
	correct: number
	total: number
}): { title: string; message: string } {
	if (isStarterLesson(input.lessonId)) {
		if (input.passed) {
			return {
				title: 'Первый шаг сделан!',
				message:
					'Ты уже различаешь первые сигналы Морзе. Следующий урок продолжит этот ритм.',
			}
		}
		return {
			title: 'Хорошее начало',
			message:
				`Верных ответов: ${input.correct} из ${input.total}. ` +
				'Можно пройти урок ещё раз — первые буквы запоминаются повторением.',
		}
	}

	if (input.passed) {
		return {
			title: 'Урок завершён',
			message: 'Отличная работа. Следующий урок уже открыт.',
		}
	}

	return {
		title: 'Урок завершён',
		message: 'Можно повторить, следующий урок уже доступен.',
	}
}

/**
 * Home learning CTA depends on completed lessons or an unfinished snapshot.
 */
export function homeLearningCtaLabel (input: {
	completedLessonCount: number
	hasLessonResume: boolean
}): 'Начать обучение' | 'Продолжить обучение' {
	if (input.completedLessonCount > 0 || input.hasLessonResume) {
		return 'Продолжить обучение'
	}
	return 'Начать обучение'
}

/** True when the stored snapshot still belongs to the lesson about to open. */
export function resumeMatchesLesson (
	resume: { lessonId: string } | null | undefined,
	lessonId: string,
): boolean {
	return Boolean(resume && resume.lessonId === lessonId)
}

/** Next unanswered question after restoring a snapshot. */
export function nextUnansweredQuestionIndex (
	results: LessonQuestionResult[],
	questionCount: number,
): number {
	return Math.min(results.length, Math.max(questionCount, 0))
}
