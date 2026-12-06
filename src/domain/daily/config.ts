/**
 * Daily mix configuration — percentages live here, not in UI.
 */

export const DAILY_TARGET_ITEMS = 48
export const DAILY_TARGET_ITEMS_STARTER = 12
export const DAILY_TARGET_ITEMS_GROWING = 24

/** Pool composition for adaptive symbol selection inside Daily. */
export const DAILY_POOL_MIX = {
	current: 0.5,
	weak: 0.25,
	overdue: 0.15,
	strongReview: 0.1,
} as const

export const DAILY_ESTIMATE_LABEL = '≈ 5 минут'

/**
 * Daily length grows with completed lessons of the current course.
 * 0–2 → 12, 3–7 → 24, 8+ → the original 48-item session.
 */
export function dailyTargetItemsForCompletedLessons (
	completedLessonCount: number,
): number {
	if (completedLessonCount <= 2) {
		return DAILY_TARGET_ITEMS_STARTER
	}
	if (completedLessonCount <= 7) {
		return DAILY_TARGET_ITEMS_GROWING
	}
	return DAILY_TARGET_ITEMS
}

/** Coarse duration label that stays aligned with the 48-item / 5-minute default. */
export function dailyEstimateLabel (totalItems: number): string {
	if (totalItems <= DAILY_TARGET_ITEMS_STARTER) {
		return '≈ 2 минуты'
	}
	if (totalItems <= DAILY_TARGET_ITEMS_GROWING) {
		return '≈ 3 минуты'
	}
	return DAILY_ESTIMATE_LABEL
}

export const DAILY_STATUS_NOT_STARTED = 'Не начато'
export const DAILY_STATUS_DONE_TODAY = 'Выполнено сегодня'
export const STREAK_AT_RISK_MESSAGE =
	'Пройди тренировку сегодня, чтобы сохранить серию'
export const FARNSWORTH_HINT =
	'Символы звучат с выбранной скоростью, а паузы между ними увеличиваются.'

/** Keep at most this many completion date keys. */
export const DAILY_COMPLETION_MAX_DATES = 400

export function masteryLevelFromKnownCount (
	knownLetterCount: number,
): import('./types').DailyMasteryLevel {
	if (knownLetterCount < 8) {
		return 'beginner'
	}
	if (knownLetterCount < 16) {
		return 'intermediate'
	}
	return 'advanced'
}
