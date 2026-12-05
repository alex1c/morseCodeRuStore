import { isStarterLesson } from '@/src/domain/learning'
import { mapCourse, sanitizeLessonId } from './buckets'
import type { SafeAnalyticsProps } from './events'

export type LessonFunnelResult = 'passed' | 'failed' | 'incomplete'

/**
 * Privacy-safe lesson funnel payload.
 * Keeps existing course / lesson_id keys and adds coarse progress fields.
 */
export function buildLessonFunnelProps (input: {
	courseId: string
	lessonId: string
	answeredCount: number
	result?: LessonFunnelResult
	accuracyPercent?: number
}): SafeAnalyticsProps {
	const lessonId = sanitizeLessonId(input.lessonId)
	return {
		course: mapCourse(input.courseId),
		...(lessonId ? { lesson_id: lessonId } : {}),
		answered_count: Math.max(0, Math.floor(input.answeredCount)),
		first_lesson: isStarterLesson(input.lessonId),
		...(input.result ? { result: input.result } : {}),
	}
}
