/**
 * Resolve playback timing without rewriting stored speed settings.
 * Legacy Farnsworth multipliers keep the previous gap scale until the
 * user saves an explicit effective WPM.
 */

import {
	MIN_SELECTABLE_WPM,
	resolveEffectiveWpm,
	selectableEffectiveWpm,
} from '@/src/domain/morse'

export type StoredSpeedSettings = {
	characterWpm: number
	farnsworthMultiplier: number
	effectiveWpm?: number | null
	toneFrequencyHz: number
}

export type ResolvedPlaybackTiming = {
	characterWpm: number
	farnsworthMultiplier: number
	effectiveWpm?: number
	frequencyHz: number
}

/** Character/effective WPM shown in UI, derived from stored fields. */
export function displayedEffectiveWpm (settings: {
	characterWpm: number
	farnsworthMultiplier: number
	effectiveWpm?: number | null
}): number {
	return resolveEffectiveWpm(settings)
}

/** Selectable whole WPM for steppers; never raises the displayed actual speed. */
export function selectableDisplayedEffectiveWpm (settings: {
	characterWpm: number
	farnsworthMultiplier: number
	effectiveWpm?: number | null
}): number {
	return selectableEffectiveWpm(settings)
}

/**
 * Build playback options. PARIS spacing is used only after effectiveWpm
 * has been saved, so older sessions keep their original multiplier timing.
 */
export function playbackTimingFromSettings (
	settings: StoredSpeedSettings,
	override?: {
		farnsworthMultiplier?: number
		effectiveWpm?: number
	},
): ResolvedPlaybackTiming {
	const useParis =
		typeof (override?.effectiveWpm ?? settings.effectiveWpm) === 'number'
	return {
		characterWpm: settings.characterWpm,
		farnsworthMultiplier:
			override?.farnsworthMultiplier ?? settings.farnsworthMultiplier,
		effectiveWpm: useParis
			? (override?.effectiveWpm ?? settings.effectiveWpm ?? undefined)
			: undefined,
		frequencyHz: settings.toneFrequencyHz,
	}
}

/** Patch that turns a new effective WPM into stored speed fields. */
export function speedPatchFromEffectiveWpm (input: {
	characterWpm: number
	effectiveWpm: number
	farnsworthMultiplier: number
}): {
	characterWpm: number
	effectiveWpm: number
	farnsworthMultiplier: number
} {
	const characterWpm = input.characterWpm
	const effectiveWpm = Math.max(
		MIN_SELECTABLE_WPM,
		Math.min(characterWpm, Math.round(input.effectiveWpm)),
	)
	return {
		characterWpm,
		effectiveWpm,
		// Keep the legacy field populated for callers that have not switched.
		farnsworthMultiplier:
			effectiveWpm >= characterWpm
				? 1
				: Number((characterWpm / effectiveWpm).toFixed(3)),
	}
}
