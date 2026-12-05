import { getLearningProgress, updateLearningProgress } from '@/src/storage'
import type { LessonResumeState } from '@/src/types'

const RESUME_STAGES = new Set(['basics', 'intro', 'quiz'])

/** Accept only a complete snapshot so a corrupt record cannot break the lesson. */
export function parseLessonResume (raw: unknown): LessonResumeState | null {
	if (!raw || typeof raw !== 'object') {
		return null
	}
	const value = raw as Partial<LessonResumeState>
	if (
		typeof value.lessonId !== 'string' ||
		typeof value.courseId !== 'string' ||
		typeof value.stage !== 'string' ||
		!RESUME_STAGES.has(value.stage) ||
		typeof value.introIndex !== 'number' ||
		typeof value.questionIndex !== 'number' ||
		typeof value.startedAtMs !== 'number' ||
		!Array.isArray(value.results)
	) {
		return null
	}
	const results = value.results.filter((item) => (
		item &&
		typeof item.questionId === 'string' &&
		typeof item.expectedSymbolId === 'string' &&
		(item.selectedSymbolId === null || typeof item.selectedSymbolId === 'string') &&
		typeof item.correct === 'boolean'
	))
	return {
		lessonId: value.lessonId,
		courseId: value.courseId,
		stage: value.stage,
		introIndex: Math.max(0, Math.floor(value.introIndex)),
		questionIndex: Math.max(0, Math.floor(value.questionIndex)),
		results,
		startedAtMs: value.startedAtMs,
	}
}

/** Read the unfinished lesson snapshot from existing progress storage. */
export async function getLessonResume (): Promise<LessonResumeState | null> {
	const progress = await getLearningProgress()
	return parseLessonResume(progress.lessonResume)
}

/** Persist answered questions and the current lesson stage. */
export async function saveLessonResume (
	resume: LessonResumeState,
): Promise<void> {
	await updateLearningProgress({ lessonResume: resume })
}

/** Clear the snapshot after the lesson is finished or abandoned for another id. */
export async function clearLessonResume (): Promise<void> {
	await updateLearningProgress({ lessonResume: null })
}
