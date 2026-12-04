/**
 * Optional AppMetrica native bridge — null when module unavailable.
 * `analyticsAllowed` independently gates activation and event reporting.
 * Advertising personalization consent is NOT equivalent to analytics permission.
 */

import { Platform } from 'react-native'

import { getAppMetricaApiKey } from '@/src/config/ads'
import { getOptionalSdkPermissions } from '@/src/privacy/optional-sdk-sync'

type AppMetricaModule =
	typeof import('@appmetrica/react-native-analytics').default

let cachedModule: AppMetricaModule | null | undefined
let activated = false
let statisticsSending = false

/** Lazily loads AppMetrica on supported native platforms. */
export function getAppMetricaModule (): AppMetricaModule | null {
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

function canSendStatistics (): boolean {
	return getOptionalSdkPermissions().analyticsAllowed
}

/**
 * Apply current analyticsAllowed to the native SDK when already activated.
 * Uses setStatisticsSending when available (AppMetrica RN API).
 */
export function applyAppMetricaStatisticsPermission (): void {
	const allowed = canSendStatistics()
	statisticsSending = allowed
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
		const maybeSet = (
			mod as {
				setStatisticsSending?: (enabled: boolean) => void
			}
		).setStatisticsSending
		if (typeof maybeSet === 'function') {
			maybeSet.call(mod, allowed)
		}
	} catch {
		// Best-effort — reporter still gates locally.
	}
}

/** Activates AppMetrica once — non-blocking, never throws. Never logs the key. */
export function initializeAppMetrica (): void {
	if (!canSendStatistics()) {
		statisticsSending = false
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
		statisticsSending = true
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
			if (!canSendStatistics() || !statisticsSending) {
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

/** Whether the adapter currently allows sending (tests / diagnostics). */
export function isAppMetricaStatisticsSendingForTests (): boolean {
	return statisticsSending && canSendStatistics()
}

/** Resets activation state — test helper. */
export function resetAppMetricaForTests (): void {
	cachedModule = undefined
	activated = false
	statisticsSending = false
}
