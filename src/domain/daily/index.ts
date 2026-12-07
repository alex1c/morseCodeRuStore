/**
 * Public Daily domain API.
 */

export {
	WEEKDAY_LABELS_RU,
	addLocalDays,
	diffLocalDays,
	getDayNowMs,
	localWeekdayIndex,
	parseLocalDateKey,
	resetDayClockForTests,
	setDayClockForTests,
	toLocalDateKey,
	type DayClock,
	type LocalDateString,
} from './date'

export {
	DAILY_COMPLETION_MAX_DATES,
	DAILY_ESTIMATE_LABEL,
	DAILY_POOL_MIX,
	DAILY_STATUS_DONE_TODAY,
	DAILY_STATUS_NOT_STARTED,
	DAILY_TARGET_ITEMS,
	DAILY_TARGET_ITEMS_GROWING,
	DAILY_TARGET_ITEMS_STARTER,
	FARNSWORTH_HINT,
	STREAK_AT_RISK_MESSAGE,
	dailyEstimateLabel,
	dailyTargetItemsForCompletedLessons,
	masteryLevelFromKnownCount,
} from './config'

export type {
	DailyAlphabet,
	DailyCompletion,
	DailyMasteryLevel,
	DailyPlan,
	DailySegment,
	DailySegmentKind,
	DailyState,
	StreakState,
	StreakStatus,
	TrainingDayAggregate,
} from './types'
export { dailySegmentToContentKind } from './types'

export {
	applyDailyCompletion,
	computeStreakState,
	emptyDailyState,
	reuseStartedDailyPlan,
} from './streak'

export {
	buildDailyPlan,
	dailySeedFor,
	mixSummaryKey,
	type BuildDailyPlanInput,
} from './plan'
