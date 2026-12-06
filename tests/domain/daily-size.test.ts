import {
	DAILY_STATUS_DONE_TODAY,
	DAILY_STATUS_NOT_STARTED,
	DAILY_TARGET_ITEMS,
	FARNSWORTH_HINT,
	STREAK_AT_RISK_MESSAGE,
	applyDailyCompletion,
	buildDailyPlan,
	countCompletedCourseLessons,
	dailyTargetItemsForCompletedLessons,
	emptyDailyState,
	reuseStartedDailyPlan,
} from '@/src/domain'
import { buildDailyLaunch } from '@/src/features/daily'

const KNOWN = ['ru-a', 'ru-t', 'ru-n', 'ru-o']

describe('adaptive daily size and frozen plan', () => {
	test('completed course lessons select 12 / 24 / 48 items', () => {
		expect(dailyTargetItemsForCompletedLessons(0)).toBe(12)
		expect(dailyTargetItemsForCompletedLessons(2)).toBe(12)
		expect(dailyTargetItemsForCompletedLessons(3)).toBe(24)
		expect(dailyTargetItemsForCompletedLessons(7)).toBe(24)
		expect(dailyTargetItemsForCompletedLessons(8)).toBe(DAILY_TARGET_ITEMS)
	})

	test('plan uses adaptive size while keeping the existing mix rules', () => {
		const starter = buildDailyPlan({
			dateKey: '2026-09-10',
			alphabet: 'RU',
			knownSymbolIds: KNOWN,
			statsMap: {},
			completedLessonCount: 1,
		})
		const grown = buildDailyPlan({
			dateKey: '2026-09-10',
			alphabet: 'RU',
			knownSymbolIds: KNOWN,
			statsMap: {},
			completedLessonCount: 5,
		})
		expect(starter.totalItems).toBe(12)
		expect(grown.totalItems).toBe(24)
		expect(starter.segments.map((segment) => segment.kind)).toEqual(
			grown.segments.map((segment) => segment.kind),
		)
	})

	test('started plan is reused after lesson progress changes', () => {
		const started = buildDailyPlan({
			dateKey: '2026-09-10',
			alphabet: 'RU',
			knownSymbolIds: KNOWN,
			statsMap: {},
			completedLessonCount: 1,
		})
		const launch = buildDailyLaunch({
			alphabet: 'RU',
			knownSymbolIds: [...KNOWN, 'ru-i', 'ru-s'],
			statsMap: {},
			dateKey: '2026-09-10',
			completedLessonCount: 8,
			startedPlan: started,
		})
		expect(launch.plan.totalItems).toBe(12)
		expect(launch.plan.seed).toBe(started.seed)
		expect(reuseStartedDailyPlan({
			...emptyDailyState(),
			startedPlan: started,
		}, '2026-09-10')?.totalItems).toBe(12)
		expect(reuseStartedDailyPlan({
			...emptyDailyState(),
			startedPlan: started,
		}, '2026-09-11')).toBeNull()
	})

	test('completion keeps the frozen daily plan and history fields', () => {
		const started = buildDailyPlan({
			dateKey: '2026-09-10',
			alphabet: 'RU',
			knownSymbolIds: KNOWN,
			statsMap: {},
			completedLessonCount: 0,
		})
		const next = applyDailyCompletion(
			{ ...emptyDailyState(), startedPlan: started },
			{
				dateKey: '2026-09-10',
				completedAt: '2026-09-10T10:00:00.000Z',
				itemsCorrect: 10,
				itemsTotal: 12,
				characterAccuracyPercent: 83,
				durationMs: 90_000,
			},
		)
		expect(next.startedPlan?.totalItems).toBe(12)
		expect(next.completedDates).toEqual(['2026-09-10'])
		expect(next.lastCompletion?.itemsTotal).toBe(12)
	})

	test('course lesson count ignores the other course', () => {
		expect(countCompletedCourseLessons('ru-main', [
			'ru-lesson-1',
			'latin-lesson-1',
			'ru-lesson-2',
		])).toBe(2)
	})

	test('home and Farnsworth copy stay explicit', () => {
		expect(DAILY_STATUS_NOT_STARTED).toBe('Не начато')
		expect(DAILY_STATUS_DONE_TODAY).toBe('Выполнено сегодня')
		expect(STREAK_AT_RISK_MESSAGE).toBe(
			'Пройди тренировку сегодня, чтобы сохранить серию',
		)
		expect(FARNSWORTH_HINT).toContain('выбранной скоростью')
		expect(FARNSWORTH_HINT).toContain('паузы')
	})
})
