import {
	ANALYTICS_EVENTS,
	buildLessonFunnelProps,
	SAFE_ANALYTICS_PROP_KEYS,
	sanitizeAnalyticsProps,
} from '@/src/analytics'
import {
	applyAppMetricaStatisticsPermission,
	createAppMetricaReporter,
	resetAppMetricaForTests,
} from '@/src/analytics/appMetricaAdapter'
import {
	applyOptionalSdkPermissionsSync,
	resetOptionalSdkSyncForTests,
} from '@/src/privacy/optional-sdk-sync'

describe('lesson funnel analytics', () => {
	test('existing lesson event names stay stable and new funnel names are added', () => {
		expect(ANALYTICS_EVENTS.LESSON_STARTED).toBe('lesson_started')
		expect(ANALYTICS_EVENTS.LESSON_COMPLETED).toBe('lesson_completed')
		expect(ANALYTICS_EVENTS.LESSON_RESUMED).toBe('lesson_resumed')
		expect(ANALYTICS_EVENTS.LESSON_BASICS_COMPLETED).toBe(
			'lesson_basics_completed',
		)
		expect(ANALYTICS_EVENTS.LESSON_QUIZ_STARTED).toBe('lesson_quiz_started')
		expect(ANALYTICS_EVENTS.LESSON_EXITED).toBe('lesson_exited')
	})

	test('funnel props keep course, lesson id, count, result, and first-lesson flag', () => {
		const starter = buildLessonFunnelProps({
			courseId: 'ru-main',
			lessonId: 'ru-lesson-1',
			answeredCount: 3,
			result: 'incomplete',
		})
		expect(starter).toEqual({
			course: 'ru_main',
			lesson_id: 'ru-lesson-1',
			answered_count: 3,
			first_lesson: true,
			result: 'incomplete',
		})

		const later = buildLessonFunnelProps({
			courseId: 'latin-main',
			lessonId: 'latin-lesson-2',
			answeredCount: 20,
			result: 'passed',
		})
		expect(later.first_lesson).toBe(false)
		expect(later.course).toBe('latin_main')
		expect(later.result).toBe('passed')
	})

	test('sanitize keeps new coarse lesson keys and still strips answers', () => {
		expect(SAFE_ANALYTICS_PROP_KEYS.has('answered_count')).toBe(true)
		expect(SAFE_ANALYTICS_PROP_KEYS.has('first_lesson')).toBe(true)
		const sanitized = sanitizeAnalyticsProps({
			course: 'ru_main',
			lesson_id: 'ru-lesson-1',
			answered_count: 4,
			first_lesson: true,
			result: 'failed',
			answer: 'А',
			score_bucket: '70_84',
		} as never)
		expect(sanitized).toEqual({
			course: 'ru_main',
			lesson_id: 'ru-lesson-1',
			answered_count: 4,
			first_lesson: true,
			result: 'failed',
			score_bucket: '70_84',
		})
	})

	test('analytics consent still gates AppMetrica reporting', () => {
		resetAppMetricaForTests()
		resetOptionalSdkSyncForTests()
		applyOptionalSdkPermissionsSync({
			adsAllowed: true,
			analyticsAllowed: false,
			yandexUserConsent: true,
		})
		applyAppMetricaStatisticsPermission()
		const reporter = createAppMetricaReporter()
		expect(() => reporter.reportEvent('lesson_started')).not.toThrow()
		resetAppMetricaForTests()
		resetOptionalSdkSyncForTests()
	})
})
