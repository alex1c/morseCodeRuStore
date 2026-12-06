import {
	getLearningProgress,
	saveLearningProgress,
	updateLearningProgress,
} from '@/src/storage'
import {
	COURSES,
	getCourseById,
	getLessonById,
	LESSON_PASS_THRESHOLD_PERCENT,
	type CourseId,
	type LessonResult,
} from '@/src/domain/learning'
import { toLocalDateString } from '@/src/features/learning/time'
import type { LearningProgress } from '@/src/types'

function firstLessonIdForCourse (courseId: CourseId): string {
	const course = getCourseById(courseId)
	return course?.lessons[0]?.id ?? 'ru-lesson-1'
}

export async function chooseCurrentCourse (
	courseId: CourseId,
): Promise<LearningProgress> {
	const current = reconcileUnlockedLessons(await getLearningProgress())
	const currentLessonId = current.unlockedLessonIds.find((id) =>
		id.startsWith(courseId === 'ru-main' ? 'ru-' : 'latin-'),
	) ?? firstLessonIdForCourse(courseId)
	return updateLearningProgress({
		currentCourseId: courseId,
		currentLessonId,
		unlockedLessonIds: current.unlockedLessonIds,
	})
}

/**
 * Keep both course entry lessons open, preserve every stored lesson id,
 * and unlock the lesson that now follows
 * each completed lesson. Inserted lessons become reachable without
 * dropping previously unlocked ids such as the digit lessons.
 */
export function reconcileUnlockedLessons (
	progress: LearningProgress,
): LearningProgress {
	const unlocked = new Set(progress.unlockedLessonIds)
	const completed = new Set(progress.completedLessonIds)

	for (const course of COURSES) {
		// Entry lessons have no prerequisite, including for legacy one-course data.
		const firstLesson = course.lessons[0]
		if (firstLesson) {
			unlocked.add(firstLesson.id)
		}
		for (let index = 0; index < course.lessons.length; index += 1) {
			const lesson = course.lessons[index]
			if (!completed.has(lesson.id)) {
				continue
			}
			// A completed lesson stays open, and the next catalog lesson unlocks.
			unlocked.add(lesson.id)
			const nextLesson = course.lessons[index + 1]
			if (nextLesson) {
				unlocked.add(nextLesson.id)
			}
		}
	}

	let currentLessonId = progress.currentLessonId
	const currentCourse = COURSES.find(
		(course) => course.id === progress.currentCourseId,
	)
	if (currentCourse && completed.has(currentLessonId)) {
		const index = currentCourse.lessons.findIndex(
			(lesson) => lesson.id === currentLessonId,
		)
		const nextLesson = index >= 0 ? currentCourse.lessons[index + 1] : undefined
		// Finished users whose last lesson is no longer the course end continue forward.
		if (nextLesson) {
			currentLessonId = nextLesson.id
			unlocked.add(nextLesson.id)
		}
	}

	const unlockedLessonIds = [...unlocked]
	const unlockedChanged =
		unlockedLessonIds.length !== progress.unlockedLessonIds.length ||
		unlockedLessonIds.some(
			(id, index) => id !== progress.unlockedLessonIds[index],
		)

	if (!unlockedChanged && currentLessonId === progress.currentLessonId) {
		return progress
	}

	return {
		...progress,
		currentLessonId,
		unlockedLessonIds,
	}
}

export async function ensureCourseDefaults (
	preferred: 'RU' | 'LATIN' | 'BOTH',
): Promise<LearningProgress> {
	const progress = await getLearningProgress()
	if (progress.currentLessonId.startsWith('lesson-')) {
		const mappedCourse = preferred === 'LATIN' ? 'latin-main' : 'ru-main'
		const firstLessonId = firstLessonIdForCourse(mappedCourse)
		const normalized = reconcileUnlockedLessons({
			...progress,
			currentCourseId: mappedCourse,
			currentLessonId: firstLessonId,
			unlockedLessonIds: [
				firstLessonId,
				...progress.unlockedLessonIds.filter((id) => id !== firstLessonId),
			],
		})
		await saveLearningProgress(normalized)
		return normalized
	}

	const reconciled = reconcileUnlockedLessons(progress)
	if (reconciled !== progress) {
		await saveLearningProgress(reconciled)
	}
	return reconciled
}

export async function saveLessonResultAndProgress (
	result: LessonResult,
): Promise<LearningProgress> {
	const current = await getLearningProgress()
	const lesson = getLessonById(result.lessonId)
	if (!lesson) {
		return current
	}
	const completed = new Set(current.completedLessonIds)
	completed.add(lesson.id)
	const bestMap = {
		...current.bestLessonScorePercentById,
		[lesson.id]: Math.max(
			current.bestLessonScorePercentById[lesson.id] ?? 0,
			result.accuracyPercent,
		),
	}
	const knownSymbols = new Set(current.knownSymbolIds)
	lesson.newSymbolIds.forEach((id) => {
		knownSymbols.add(id)
	})
	const course = COURSES.find((item) => item.id === lesson.courseId)
	const idx = course?.lessons.findIndex((item) => item.id === lesson.id) ?? -1
	const nextLessonId = idx >= 0 ? course?.lessons[idx + 1]?.id : undefined
	const unlocked = new Set(current.unlockedLessonIds)
	unlocked.add(lesson.id)
	if (nextLessonId) {
		// Soft-unlock next lesson after completion attempt.
		unlocked.add(nextLessonId)
	}
	const currentLessonId = nextLessonId ?? lesson.id
	return updateLearningProgress({
		currentCourseId: lesson.courseId,
		currentLessonId,
		completedLessonIds: [...completed],
		unlockedLessonIds: [...unlocked],
		knownSymbolIds: [...knownSymbols],
		bestLessonScorePercentById: bestMap,
		lastSessionDate: toLocalDateString(),
		// The finished lesson must not reopen from a leftover snapshot.
		lessonResume: null,
	})
}

export function hasLessonPassed (percent: number): boolean {
	return percent >= LESSON_PASS_THRESHOLD_PERCENT
}
