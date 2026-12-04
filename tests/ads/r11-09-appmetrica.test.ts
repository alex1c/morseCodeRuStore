/**
 * R11-09 — real AppMetrica 4.2.0 API setDataSendingEnabled + APP_OPEN once.
 */

import {
	__setAppMetricaModuleForTests,
	applyAppMetricaStatisticsPermission,
	createAppMetricaReporter,
	initializeAppMetrica,
	isAppMetricaActivatedForTests,
	isAppMetricaStatisticsSendingForTests,
	resetAppMetricaForTests,
} from '@/src/analytics/appMetricaAdapter'
import {
	applyOptionalSdkPermissionsSync,
	resetOptionalSdkSyncForTests,
} from '@/src/privacy/optional-sdk-sync'
import { setAppVariantForTests } from '@/src/config/app-identity'

describe('R11-09 AppMetrica permission API', () => {
	const calls: { method: string; args: unknown[] }[] = []

	beforeEach(() => {
		calls.length = 0
		resetAppMetricaForTests()
		resetOptionalSdkSyncForTests()
		setAppVariantForTests('development')
		__setAppMetricaModuleForTests({
			activate: (...args: unknown[]) => {
				calls.push({ method: 'activate', args })
			},
			setDataSendingEnabled: (...args: unknown[]) => {
				calls.push({ method: 'setDataSendingEnabled', args })
			},
			reportEvent: (...args: unknown[]) => {
				calls.push({ method: 'reportEvent', args })
			},
		} as never)
	})

	afterEach(() => {
		resetAppMetricaForTests()
		resetOptionalSdkSyncForTests()
		setAppVariantForTests(null)
	})

	test('uses setDataSendingEnabled — not setStatisticsSending', () => {
		applyOptionalSdkPermissionsSync({
			adsAllowed: true,
			analyticsAllowed: true,
			yandexUserConsent: false,
		})
		initializeAppMetrica()
		expect(isAppMetricaActivatedForTests()).toBe(true)
		expect(
			calls.some((c) => c.method === 'setDataSendingEnabled'),
		).toBe(true)
		expect(
			calls.some((c) => c.method === 'setStatisticsSending'),
		).toBe(false)

		applyOptionalSdkPermissionsSync({
			adsAllowed: true,
			analyticsAllowed: false,
			yandexUserConsent: false,
		})
		applyAppMetricaStatisticsPermission()
		const last = [...calls]
			.reverse()
			.find((c) => c.method === 'setDataSendingEnabled')
		expect(last?.args[0]).toBe(false)
		expect(isAppMetricaStatisticsSendingForTests()).toBe(false)
	})

	test('reporter no-ops when analyticsAllowed=false', () => {
		applyOptionalSdkPermissionsSync({
			adsAllowed: true,
			analyticsAllowed: false,
			yandexUserConsent: false,
		})
		applyAppMetricaStatisticsPermission()
		createAppMetricaReporter().reportEvent('app_open')
		expect(calls.some((c) => c.method === 'reportEvent')).toBe(false)
	})
})
