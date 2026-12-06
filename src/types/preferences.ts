/**
 * User preference contracts persisted locally (Phase 1 foundation).
 */

/** Which Morse alphabet the learner wants to study. */
export type SelectedAlphabet = 'RU' | 'LATIN' | 'BOTH'

/** Theme preference stored in settings (system follows OS). */
export type ThemePreference = 'light' | 'dark' | 'system'

export type UserPreferences = {
	/** First-run onboarding completed when alphabet was chosen. */
	onboardingCompleted: boolean
	selectedAlphabet: SelectedAlphabet
	/** Sidetone frequency in Hz for future Morse audio engine. */
	toneFrequencyHz: number
	/** Target words-per-minute for character timing. */
	targetWpm: number
	/**
	 * Farnsworth spacing multiplier applied to letter/word gaps only.
	 * Character elements (dot/dash/intra) use targetWpm unchanged.
	 * Domain: createTimingModel({ characterWpm, farnsworthMultiplier }).
	 */
	farnsworthMultiplier: number
	/**
	 * Optional overall PARIS speed. Missing values keep the legacy
	 * farnsworthMultiplier timing until the user saves a new speed.
	 */
	effectiveWpm?: number
	soundEnabled: boolean
	vibrationEnabled: boolean
	themePreference: ThemePreference
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
	onboardingCompleted: false,
	selectedAlphabet: 'RU',
	toneFrequencyHz: 600,
	targetWpm: 15,
	farnsworthMultiplier: 1.5,
	soundEnabled: true,
	vibrationEnabled: true,
	themePreference: 'system',
}
