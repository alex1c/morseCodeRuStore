import { buildLessonResult, type LessonQuestionResult, type LessonResult } from '@/src/domain/learning'
import { saveLessonResultAndProgress } from '@/src/features/learning/progress'
import {
	buildLessonSessionSummary,
	createSessionId,
} from '@/src/features/session-history'
import { appendSessionRecord } from '@/src/storage'
import { wallTimeMs } from '@/src/utils/clock'

export type CompleteLessonAttemptInput = {
	lessonId: string
	courseId: LessonResult['courseId']
	results: LessonQuestionResult[]
	startedAtMs: number
	/** When true, session history is left unchanged. */
	historyAlreadyWritten: boolean
}

/**
 * Shared lesson completion: persist progress and write history once.
 * Resume-after-last-answer and the normal last-question path both use this.
 */
export async function completeLessonAttempt (
	input: CompleteLessonAttemptInput,
): Promise<{ result: LessonResult; historyWritten: boolean }> {
	const result = buildLessonResult(
		input.lessonId,
		input.courseId,
		input.results,
	)
	await saveLessonResultAndProgress(result)
	if (input.historyAlreadyWritten) {
		return { result, historyWritten: true }
	}
	const durationMs = Math.min(
		Math.max(0, wallTimeMs() - input.startedAtMs),
		45 * 60 * 1000,
	)
	await appendSessionRecord(
		buildLessonSessionSummary({
			id: createSessionId('lesson'),
			result,
			durationMs,
		}),
	)
	return { result, historyWritten: true }
}
