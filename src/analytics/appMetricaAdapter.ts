/**
 * Optional AppMetrica native bridge — AppMetrica RN 4.2.0.
 * Real permission API: setDataSendingEnabled (NOT setStatisticsSending).
 * `analyticsAllowed` independently gates activation and event reporting.
 */

import { Platform } from 'react-native'

import { getAppMetricaApiKey } from '@/src/config/ads'
import { getOptionalSdkPermissions } from '@/src/privacy/optional-sdk-sync'

type AppMetricaModule =
	typeof import('@appmetrica/react-native-analytics').default

let cachedModule: AppMetricaModule | null | undefined
let activated = false
let dataSendingEnabled = false
/** Test injection of a real-shaped AppMetrica module. */
let testModule: AppMetricaModule | null | undefined

/** Lazily loads AppMetrica on supported native platforms. */
export function getAppMetricaModule (): AppMetricaModule | null {
	if (testModule !== undefined) {
		return testModule
	}
	if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
		return null
	}
	if (cachedModule !== undefined) {
		return cachedModule
	}
	try {
		// eslint-disable-next-line @typescript-eslint/no-require-imports
		const loaded = require('@appmetrica/react-native-analytics')
			.default as AppMetricaModule
		cachedModule = loaded
	} catch {
		cachedModule = null
	}
	return cachedModule
}

export function __setAppMetricaModuleForTests (
	mod: AppMetricaModule | null | undefined,
): void {
	testModule = mod
}

function canSendStatistics (): boolean {
	return getOptionalSdkPermissions().analyticsAllowed
}

/**
 * Apply current analyticsAllowed via the real AppMetrica 4.2.0 API.
 */
export function applyAppMetricaStatisticsPermission (): void {
	const allowed = canSendStatistics()
	dataSendingEnabled = allowed
	if (!activated) {
		if (allowed) {
			initializeAppMetrica()
		}
		return
	}
	const mod = getAppMetricaModule()
	if (!mod) {
		return
	}
	try {
		mod.setDataSendingEnabled(allowed)
		dataSendingEnabled = allowed
	} catch {
		// Best-effort — reporter still gates locally.
	}
}

/** Activates AppMetrica once — non-blocking, never throws. Never logs the key. */
export function initializeAppMetrica (): void {
	if (!canSendStatistics()) {
		dataSendingEnabled = false
		return
	}
	if (activated) {
		applyAppMetricaStatisticsPermission()
		return
	}
	const mod = getAppMetricaModule()
	const apiKey = getAppMetricaApiKey()
	if (!mod || !apiKey) {
		return
	}
	try {
		mod.activate({
			apiKey,
			sessionTimeout: 300,
			logs: false,
			statisticsSending: true,
			locationTracking: false,
			advIdentifiersTracking: false,
		})
		activated = true
		mod.setDataSendingEnabled(true)
		dataSendingEnabled = true
	} catch {
		// Analytics stays disabled when native module is missing.
	}
}

export type AnalyticsReporter = {
	reportEvent: (
		eventName: string,
		attributes?: Record<string, string | number | boolean>,
	) => void
}

/** Default reporter backed by AppMetrica — swallows all errors. */
export function createAppMetricaReporter (): AnalyticsReporter {
	return {
		reportEvent: (eventName, attributes) => {
			if (!canSendStatistics() || !dataSendingEnabled) {
				return
			}
			if (!getAppMetricaApiKey()) {
				return
			}
			const mod = getAppMetricaModule()
			if (!mod) {
				return
			}
			try {
				if (attributes && Object.keys(attributes).length > 0) {
					mod.reportEvent(eventName, attributes)
				} else {
					mod.reportEvent(eventName)
				}
			} catch {
				// Best-effort analytics must never surface errors to the UI.
			}
		},
	}
}

export function isAppMetricaStatisticsSendingForTests (): boolean {
	return dataSendingEnabled && canSendStatistics()
}

export function isAppMetricaActivatedForTests (): boolean {
	return activated
}

/** Resets activation state — test helper. */
export function resetAppMetricaForTests (): void {
	cachedModule = undefined
	testModule = undefined
	activated = false
	dataSendingEnabled = false
}
