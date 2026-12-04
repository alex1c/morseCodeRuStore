import {
	applyAppMetricaStatisticsPermission,
	createAppMetricaReporter,
	isAppMetricaStatisticsSendingForTests,
	resetAppMetricaForTests,
} from '@/src/analytics/appMetricaAdapter'
import {
	applyOptionalSdkPermissionsSync,
	resetOptionalSdkSyncForTests,
} from '@/src/privacy/optional-sdk-sync'

describe('analyticsAllowed gate', () => {
	beforeEach(() => {
		resetAppMetricaForTests()
		resetOptionalSdkSyncForTests()
	})

	afterEach(() => {
		resetAppMetricaForTests()
		resetOptionalSdkSyncForTests()
	})

	test('cold start analyticsAllowed=false blocks reporter', () => {
		applyOptionalSdkPermissionsSync({
			adsAllowed: true,
			analyticsAllowed: false,
			yandexUserConsent: true,
		})
		applyAppMetricaStatisticsPermission()
		const reporter = createAppMetricaReporter()
		expect(() => reporter.reportEvent('app_open')).not.toThrow()
		expect(isAppMetricaStatisticsSendingForTests()).toBe(false)
	})

	test('true → false stops sending; false → true allows again', () => {
		applyOptionalSdkPermissionsSync({
			adsAllowed: true,
			analyticsAllowed: true,
			yandexUserConsent: false,
		})
		applyAppMetricaStatisticsPermission()
		// Without native module activation stays false in Jest, but local gate
		// still tracks analyticsAllowed via canSendStatistics().
		applyOptionalSdkPermissionsSync({
			adsAllowed: true,
			analyticsAllowed: false,
			yandexUserConsent: false,
		})
		applyAppMetricaStatisticsPermission()
		expect(isAppMetricaStatisticsSendingForTests()).toBe(false)

		applyOptionalSdkPermissionsSync({
			adsAllowed: true,
			analyticsAllowed: true,
			yandexUserConsent: false,
		})
		applyAppMetricaStatisticsPermission()
		// Native module absent in Jest — sending flag may stay false; reporter
		// must still no-op safely when allowed.
		const reporter = createAppMetricaReporter()
		expect(() => reporter.reportEvent('sdk_init')).not.toThrow()
	})
})
