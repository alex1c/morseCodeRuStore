/**
 * International Morse timing + WPM + Farnsworth spacing.
 * Single source of truth — UI must not hardcode unit ratios.
 */

/** Canonical unit ratios (International Morse). */
export const TIMING_UNITS = {
	dot: 1,
	dash: 3,
	intraSymbolGap: 1,
	letterGap: 3,
	wordGap: 7,
} as const

/**
 * PARIS standard word: 50 units total.
 * 31 units are character elements; 19 units are inter-character / word spacing.
 */
export const PARIS_UNITS = {
	characters: 31,
	spacing: 19,
	total: 50,
} as const

/**
 * PARIS convention: unit duration in milliseconds.
 * unitMs = 1200 / WPM
 */
export function unitMsFromWpm (wpm: number): number {
	if (!(wpm > 0) || !Number.isFinite(wpm)) {
		throw new Error(`WPM must be a positive finite number, got ${wpm}`)
	}
	return 1200 / wpm
}

/**
 * Centralized duration rounding — avoids float drift across a long timeline.
 * All timeline event durations must go through this helper.
 */
export function durationMsFromUnits (
	units: number,
	unitMs: number,
	spacingMultiplier = 1,
): number {
	return Math.round(units * unitMs * spacingMultiplier)
}

export type TimingModel = {
	/** Speed of dots/dashes/intra-element gaps (character speed). */
	characterWpm: number
	/**
	 * Multiplier applied only to letter/word gaps (Farnsworth).
	 * 1 = standard International spacing.
	 */
	farnsworthMultiplier: number
	/**
	 * Overall PARIS speed. Equals characterWpm when spacing is standard.
	 * Present when the model was built from character + effective WPM.
	 */
	effectiveWpm: number
	/** Base unit at character speed (may be fractional before rounding). */
	unitMs: number
	dotMs: number
	dashMs: number
	intraGapMs: number
	letterGapMs: number
	wordGapMs: number
}

export type CreateTimingModelInput = {
	characterWpm: number
	/** Defaults to 1. Must be >= 1 for slower spacing; values in (0,1) allowed but unusual. */
	farnsworthMultiplier?: number
	/**
	 * When set, letter/word gaps are redistributed with the ARRL PARIS
	 * Farnsworth formula. Takes precedence over farnsworthMultiplier.
	 */
	effectiveWpm?: number
}

/**
 * Build a timing model.
 * Farnsworth stretches letter/word gaps only — never dots, dashes, or intra gaps.
 */
export function createTimingModel (
	input: CreateTimingModelInput,
): TimingModel {
	const characterWpm = input.characterWpm
	if (input.effectiveWpm != null) {
		return createTimingModelFromEffectiveWpm(
			characterWpm,
			input.effectiveWpm,
		)
	}
	const farnsworthMultiplier = input.farnsworthMultiplier ?? 1
	if (!(farnsworthMultiplier > 0) || !Number.isFinite(farnsworthMultiplier)) {
		throw new Error(
			`farnsworthMultiplier must be a positive finite number, got ${farnsworthMultiplier}`,
		)
	}
	const unitMs = unitMsFromWpm(characterWpm)
	return {
		characterWpm,
		farnsworthMultiplier,
		effectiveWpm: effectiveWpmFromMultiplier(
			characterWpm,
			farnsworthMultiplier,
		),
		unitMs,
		dotMs: durationMsFromUnits(TIMING_UNITS.dot, unitMs),
		dashMs: durationMsFromUnits(TIMING_UNITS.dash, unitMs),
		intraGapMs: durationMsFromUnits(TIMING_UNITS.intraSymbolGap, unitMs),
		letterGapMs: durationMsFromUnits(
			TIMING_UNITS.letterGap,
			unitMs,
			farnsworthMultiplier,
		),
		wordGapMs: durationMsFromUnits(
			TIMING_UNITS.wordGap,
			unitMs,
			farnsworthMultiplier,
		),
	}
}

/**
 * ARRL Farnsworth timing from the PARIS standard.
 * Characters keep characterWpm. Extra time needed to reach effectiveWpm
 * is placed only into the 19 PARIS spacing units.
 */
export function createTimingModelFromEffectiveWpm (
	characterWpm: number,
	effectiveWpm: number,
): TimingModel {
	if (!(effectiveWpm > 0) || !Number.isFinite(effectiveWpm)) {
		throw new Error(
			`effectiveWpm must be a positive finite number, got ${effectiveWpm}`,
		)
	}
	const unitMs = unitMsFromWpm(characterWpm)
	const clampedEffective = Math.min(effectiveWpm, characterWpm)
	let spacingUnitMs = unitMs
	if (clampedEffective < characterWpm) {
		const wordDurationMs = 60_000 / clampedEffective
		const characterPortionMs = PARIS_UNITS.characters * unitMs
		const remainingMs = Math.max(0, wordDurationMs - characterPortionMs)
		spacingUnitMs = remainingMs / PARIS_UNITS.spacing
	}
	const farnsworthMultiplier = spacingUnitMs / unitMs
	return {
		characterWpm,
		farnsworthMultiplier,
		effectiveWpm: clampedEffective,
		unitMs,
		dotMs: durationMsFromUnits(TIMING_UNITS.dot, unitMs),
		dashMs: durationMsFromUnits(TIMING_UNITS.dash, unitMs),
		intraGapMs: durationMsFromUnits(TIMING_UNITS.intraSymbolGap, unitMs),
		letterGapMs: Math.round(TIMING_UNITS.letterGap * spacingUnitMs),
		wordGapMs: Math.round(TIMING_UNITS.wordGap * spacingUnitMs),
	}
}

/**
 * Resolve a stored effective WPM, falling back to the legacy multiplier.
 * Missing values never rewrite persisted data by themselves.
 */
export function resolveEffectiveWpm (input: {
	characterWpm: number
	farnsworthMultiplier: number
	effectiveWpm?: number | null
	minWpm?: number
}): number {
	if (
		typeof input.effectiveWpm === 'number' &&
		Number.isFinite(input.effectiveWpm)
	) {
		// Stored selectable speeds stay at or above 5; display must not
		// invent a higher value than the saved choice.
		return Math.min(input.characterWpm, Math.round(input.effectiveWpm))
	}
	return effectiveWpmFromMultiplier(
		input.characterWpm,
		input.farnsworthMultiplier,
	)
}

/**
 * Overall PARIS speed produced by a legacy Farnsworth multiplier.
 * Character elements stay at characterWpm; only the 19 spacing units stretch.
 */
export function effectiveWpmFromMultiplier (
	characterWpm: number,
	farnsworthMultiplier: number,
): number {
	const unitMs = unitMsFromWpm(characterWpm)
	const multiplier = Math.max(farnsworthMultiplier, 1)
	const wordMs =
		PARIS_UNITS.characters * unitMs +
		PARIS_UNITS.spacing * unitMs * multiplier
	const derived = 60_000 / wordMs
	const capped = Math.min(characterWpm, derived)
	// Keep ordinary labels as whole WPM. Below the selectable floor,
	// show the actual PARIS speed instead of clamping it up to 5.
	if (capped < 5) {
		return Number(capped.toFixed(2))
	}
	return Math.round(capped)
}

/** Minimum speed the user can choose. Actual Farnsworth speed may be lower. */
export const MIN_SELECTABLE_WPM = 5

/** Whole WPM used by steppers and legacy playback decisions. */
export function selectableEffectiveWpm (input: {
	characterWpm: number
	farnsworthMultiplier: number
	effectiveWpm?: number | null
}): number {
	return Math.max(
		MIN_SELECTABLE_WPM,
		Math.round(resolveEffectiveWpm(input)),
	)
}

/** Keep the legacy multiplier field aligned with character/effective speeds. */
export function multiplierFromEffectiveWpm (
	characterWpm: number,
	effectiveWpm: number,
): number {
	const model = createTimingModelFromEffectiveWpm(characterWpm, effectiveWpm)
	return Number(model.farnsworthMultiplier.toFixed(3))
}

/**
 * Compatibility helper for Phase 1 preferences
 * (`targetWpm` + `farnsworthMultiplier`).
 */
export function createTimingModelFromPreferences (prefs: {
	targetWpm: number
	farnsworthMultiplier: number
	effectiveWpm?: number
}): TimingModel {
	return createTimingModel({
		characterWpm: prefs.targetWpm,
		farnsworthMultiplier: prefs.farnsworthMultiplier,
		effectiveWpm: prefs.effectiveWpm,
	})
}

/**
 * Optional future-facing API: derive a Farnsworth multiplier from
 * characterWpm + effectiveWpm (effective <= character).
 *
 * Uses a simplified gap scale: multiplier = characterWpm / effectiveWpm.
 * Documented in docs/morse-reference.md — not a full ARRL PARIS redistributor.
 */
export function farnsworthMultiplierFromSpeeds (
	characterWpm: number,
	effectiveWpm: number,
): number {
	if (!(characterWpm > 0) || !(effectiveWpm > 0)) {
		throw new Error('WPM values must be positive')
	}
	if (effectiveWpm > characterWpm) {
		return 1
	}
	return characterWpm / effectiveWpm
}
