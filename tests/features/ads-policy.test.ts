/**
 * Legacy path — policy now lives in src/ads session policy (Phase R1).
 */

import {
	ADS_ELIGIBILITY_REASONS,
	createAdsSessionState,
	evaluateInterstitialEligibility,
} from '@/src/ads'

describe('interstitial policy (compat)', () => {
	test('delegates to R1 session policy', () => {
		const state = {
			...createAdsSessionState({ isFirstLaunchSession: false }),
			meaningfulSessionCount: 2,
		}
		expect(evaluateInterstitialEligibility(state, 'result_home')).toEqual({
			allowed: true,
		})
		expect(
			evaluateInterstitialEligibility(
				{ ...state, meaningfulSessionCount: 0 },
				'result_home',
			),
		).toEqual({
			allowed: false,
			reason: ADS_ELIGIBILITY_REASONS.FIRST_TRAINING_PROTECTED,
		})
	})
})
