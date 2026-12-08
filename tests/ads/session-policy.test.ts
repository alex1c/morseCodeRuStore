/**
 * Interstitial session policy — G4 Business First parameters.
 */

import {
	ADS_ELIGIBILITY_REASONS,
	INTERSTITIAL_GLOBAL_COOLDOWN_MS,
	INTERSTITIAL_MAX_PER_SESSION,
	MIN_MEANINGFUL_SESSIONS_FOR_INTERSTITIAL,
	createAdsSessionState,
	evaluateInterstitialEligibility,
	markInterstitialShown,
} from '@/src/ads'

function base (
	overrides: Partial<ReturnType<typeof createAdsSessionState>> = {},
) {
	return {
		...createAdsSessionState({ isFirstLaunchSession: false }),
		meaningfulSessionCount: MIN_MEANINGFUL_SESSIONS_FOR_INTERSTITIAL,
		...overrides,
	}
}

describe('ads session policy G4', () => {
	test('allows result_home when gates pass', () => {
		expect(
			evaluateInterstitialEligibility(base(), 'result_home'),
		).toEqual({ allowed: true })
	})

	test('protects first completed training (count < 1)', () => {
		const decision = evaluateInterstitialEligibility(
			base({ meaningfulSessionCount: 0 }),
			'result_home',
		)
		expect(decision).toEqual({
			allowed: false,
			reason: ADS_ELIGIBILITY_REASONS.FIRST_TRAINING_PROTECTED,
		})
	})

	test('does not specially exclude daily_result_continue', () => {
		expect(
			evaluateInterstitialEligibility(base(), 'daily_result_continue'),
		).toEqual({ allowed: true })
	})

	test('enforces cooldown 60s and session cap 3', () => {
		expect(INTERSTITIAL_GLOBAL_COOLDOWN_MS).toBe(60_000)
		expect(INTERSTITIAL_MAX_PER_SESSION).toBe(3)
		expect(MIN_MEANINGFUL_SESSIONS_FOR_INTERSTITIAL).toBe(1)

		const afterShow = markInterstitialShown(base(), 1_000)
		expect(
			evaluateInterstitialEligibility(afterShow, 'result_retry', 1_000 + 10_000),
		).toEqual({
			allowed: false,
			reason: ADS_ELIGIBILITY_REASONS.COOLDOWN,
		})
		expect(
			evaluateInterstitialEligibility(
				afterShow,
				'result_retry',
				1_000 + 60_000,
			),
		).toEqual({ allowed: true })

		let state = base()
		state = markInterstitialShown(state, 1)
		state = markInterstitialShown(state, 100_000)
		state = markInterstitialShown(state, 200_000)
		expect(state.interstitialCountThisSession).toBe(3)
		expect(
			evaluateInterstitialEligibility(state, 'result_home', 300_000),
		).toEqual({
			allowed: false,
			reason: ADS_ELIGIBILITY_REASONS.SESSION_CAP,
		})
	})

	test('blocks training, audio, onboarding, background, protected', () => {
		expect(
			evaluateInterstitialEligibility(
				base({ isTrainingActive: true }),
				'result_home',
			).allowed,
		).toBe(false)
		expect(
			evaluateInterstitialEligibility(
				base({ isAudioActive: true }),
				'result_home',
			).allowed,
		).toBe(false)
		expect(
			evaluateInterstitialEligibility(
				base({ isOnboardingActive: true }),
				'result_home',
			).allowed,
		).toBe(false)
		expect(
			evaluateInterstitialEligibility(
				base({ isAppActive: false }),
				'result_home',
			).allowed,
		).toBe(false)
		expect(
			evaluateInterstitialEligibility(
				base({ protectedDepth: 1 }),
				'result_home',
			).allowed,
		).toBe(false)
	})

	test('launch_threshold requires pending opportunity', () => {
		expect(
			evaluateInterstitialEligibility(base(), 'launch_threshold'),
		).toEqual({
			allowed: false,
			reason: ADS_ELIGIBILITY_REASONS.NO_LAUNCH_OPPORTUNITY,
		})
		expect(
			evaluateInterstitialEligibility(
				base({ pendingLaunchOpportunity: true }),
				'launch_threshold',
			),
		).toEqual({ allowed: true })
	})
})
