/**
 * Persistent cold-launch interstitial counter.
 * Counts meaningful JS cold starts only (module flag). Does not count
 * Fast Refresh re-renders, navigation, or AppState resume.
 */

import AsyncStorage from '@react-native-async-storage/async-storage'

import {
	isProductionAppIdentity,
	isQaAppIdentity,
	resolveAuthoritativeAppVariant,
} from '@/src/config/app-identity'

import {
	LAUNCH_THRESHOLD_MAX,
	LAUNCH_THRESHOLD_MIN,
} from './adsMonetizationParams'
import { ADS_LAUNCH_COUNTER_STORAGE_KEY } from './adsStorageKeys'

export {
	LAUNCH_THRESHOLD_MAX,
	LAUNCH_THRESHOLD_MIN,
} from './adsMonetizationParams'

export const ADS_LAUNCH_COUNTER_SCHEMA_VERSION = 1

export type LaunchCounterState = {
	schemaVersion: number
	launchCount: number
	nextThreshold: number
}

export function getLaunchThresholdBounds (): {
	min: number
	max: number
} {
	const variant = resolveAuthoritativeAppVariant()
	if (isProductionAppIdentity(variant)) {
		return { min: LAUNCH_THRESHOLD_MIN, max: LAUNCH_THRESHOLD_MAX }
	}
	if (isQaAppIdentity(variant)) {
		const forced = Number(process.env.EXPO_PUBLIC_QA_LAUNCH_THRESHOLD)
		if (
			Number.isFinite(forced) &&
			forced >= 1 &&
			forced <= LAUNCH_THRESHOLD_MAX
		) {
			const value = Math.floor(forced)
			return { min: value, max: value }
		}
	}
	return { min: LAUNCH_THRESHOLD_MIN, max: LAUNCH_THRESHOLD_MAX }
}

const DEFAULT_STATE = (): LaunchCounterState => {
	const bounds = getLaunchThresholdBounds()
	return {
		schemaVersion: ADS_LAUNCH_COUNTER_SCHEMA_VERSION,
		launchCount: 0,
		nextThreshold: bounds.min,
	}
}

/** Inclusive random integer in [min, max]. */
export function pickLaunchThreshold (
	random: () => number = Math.random,
	bounds: { min: number; max: number } = getLaunchThresholdBounds(),
): number {
	const min = bounds.min
	const max = bounds.max
	const span = max - min + 1
	return min + Math.floor(random() * span)
}

function parseState (raw: unknown): LaunchCounterState | null {
	if (!raw || typeof raw !== 'object') {
		return null
	}
	const obj = raw as Record<string, unknown>
	if (obj.schemaVersion !== ADS_LAUNCH_COUNTER_SCHEMA_VERSION) {
		return null
	}
	if (
		typeof obj.launchCount !== 'number' ||
		typeof obj.nextThreshold !== 'number'
	) {
		return null
	}
	const bounds = getLaunchThresholdBounds()
	if (
		obj.nextThreshold < bounds.min ||
		obj.nextThreshold > Math.max(bounds.max, LAUNCH_THRESHOLD_MAX)
	) {
		return null
	}
	return {
		schemaVersion: ADS_LAUNCH_COUNTER_SCHEMA_VERSION,
		launchCount: Math.max(0, Math.floor(obj.launchCount)),
		nextThreshold: Math.floor(obj.nextThreshold),
	}
}

export async function readLaunchCounterState (): Promise<LaunchCounterState> {
	try {
		const body = await AsyncStorage.getItem(ADS_LAUNCH_COUNTER_STORAGE_KEY)
		if (!body) {
			return DEFAULT_STATE()
		}
		const parsed = parseState(JSON.parse(body) as unknown)
		return parsed ?? DEFAULT_STATE()
	} catch {
		return DEFAULT_STATE()
	}
}

export async function writeLaunchCounterState (
	state: LaunchCounterState,
): Promise<void> {
	await AsyncStorage.setItem(
		ADS_LAUNCH_COUNTER_STORAGE_KEY,
		JSON.stringify({
			schemaVersion: ADS_LAUNCH_COUNTER_SCHEMA_VERSION,
			launchCount: state.launchCount,
			nextThreshold: state.nextThreshold,
		}),
	)
}

export async function clearLaunchCounterState (): Promise<void> {
	await AsyncStorage.removeItem(ADS_LAUNCH_COUNTER_STORAGE_KEY)
}

export type ColdLaunchIncrementResult = {
	state: LaunchCounterState
	thresholdReached: boolean
}

export function applyColdLaunchIncrement (
	current: LaunchCounterState,
	random: () => number = Math.random,
): ColdLaunchIncrementResult {
	const bounds = getLaunchThresholdBounds()
	const nextCount = current.launchCount + 1
	const threshold =
		current.nextThreshold >= bounds.min &&
		current.nextThreshold <= Math.max(bounds.max, LAUNCH_THRESHOLD_MAX)
			? current.nextThreshold
			: pickLaunchThreshold(random, bounds)

	if (nextCount >= threshold) {
		return {
			thresholdReached: true,
			state: {
				schemaVersion: ADS_LAUNCH_COUNTER_SCHEMA_VERSION,
				launchCount: 0,
				nextThreshold: pickLaunchThreshold(random),
			},
		}
	}

	return {
		thresholdReached: false,
		state: {
			schemaVersion: ADS_LAUNCH_COUNTER_SCHEMA_VERSION,
			launchCount: nextCount,
			nextThreshold: threshold,
		},
	}
}

let countedThisRuntime = false

export function resetColdLaunchRuntimeFlagForTests (): void {
	countedThisRuntime = false
}

export async function recordMeaningfulColdLaunch (options: {
	random?: () => number
	force?: boolean
} = {}): Promise<ColdLaunchIncrementResult> {
	if (countedThisRuntime && options.force !== true) {
		const state = await readLaunchCounterState()
		return { state, thresholdReached: false }
	}
	countedThisRuntime = true

	const current = await readLaunchCounterState()
	const seeded: LaunchCounterState =
		current.launchCount === 0 &&
		current.nextThreshold === LAUNCH_THRESHOLD_MIN &&
		!(await AsyncStorage.getItem(ADS_LAUNCH_COUNTER_STORAGE_KEY))
			? {
					...current,
					nextThreshold: pickLaunchThreshold(options.random),
				}
			: current

	const result = applyColdLaunchIncrement(seeded, options.random)
	await writeLaunchCounterState(result.state)
	return result
}
