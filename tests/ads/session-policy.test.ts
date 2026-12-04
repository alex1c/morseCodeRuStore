/**
 * Interstitial session policy — Phase R1 parameters.
 */

import {
	ADS_ELIGIBILITY_REASONS,
	INTERSTITIAL_GLOBAL_COOLDOWN_MS,
	INTERSTITIAL_MAX_PER_SESSION,
	createAdsSessionState,
	evaluateInterstitialEligibility,
	markInterstitialShown,
} from '@/src/ads'

function base (
	overrides: Partial<ReturnType<typeof createAdsSessionState>> = {},
) {
	return {
		...createAdsSessionState({ isFirstLaunchSession: false }),
		meaningfulSessionCount: 2,
		...overrides,
	}
}

describe('ads session policy R1', () => {
	test('allows result_home when gates pass', () => {
		expect(
			evaluateInterstitialEligibility(base(), 'result_home'),
		).toEqual({ allowed: true })
	})

	test('protects first completed training (count < 2)', () => {
		const decision = evaluateInterstitialEligibility(
			base({ meaningfulSessionCount: 1 }),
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

	test('enforces cooldown 90s and session cap 3', () => {
		expect(INTERSTITIAL_GLOBAL_COOLDOWN_MS).toBe(90_000)
		expect(INTERSTITIAL_MAX_PER_SESSION).toBe(3)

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
				1_000 + 90_000,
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
