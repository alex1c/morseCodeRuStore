/**
 * Cold-launch opportunity must survive temporary ad unreadiness.
 */

jest.mock('@/src/storage', () => ({
	getSessionHistory: jest.fn(async () => ({
		schemaVersion: 1,
		sessions: [
			{
				id: 's1',
				source: 'receive',
				startedAtMs: 1,
				finishedAtMs: 2,
				itemCount: 1,
				correctItems: 1,
				itemAccuracyPercent: 100,
			},
		],
	})),
}))

jest.mock('@/src/ads/interstitialReadyStore', () => {
	const actual = jest.requireActual('@/src/ads/interstitialReadyStore')
	return {
		...actual,
		isInterstitialReady: jest.fn(() => false),
		isInterstitialShowUnsafe: jest.fn(() => false),
		preloadInterstitialAd: jest.fn(),
	}
})

import { createAdsSessionState } from '@/src/ads/adsSessionPolicy'
import { ADS_ELIGIBILITY_REASONS } from '@/src/ads/eligibilityReasons'
import { tryShowInterstitial } from '@/src/ads/interstitialController'
import { applyOptionalSdkPermissionsSync, resetOptionalSdkSyncForTests } from '@/src/privacy/optional-sdk-sync'
import { preloadInterstitialAd } from '@/src/ads/interstitialReadyStore'

describe('launch opportunity retention', () => {
	beforeEach(() => {
		resetOptionalSdkSyncForTests()
		applyOptionalSdkPermissionsSync({
			adsAllowed: true,
			analyticsAllowed: false,
			yandexUserConsent: false,
		})
		jest.mocked(preloadInterstitialAd).mockClear()
	})

	test('does not burn pendingLaunchOpportunity when ad is not ready', async () => {
		const state = {
			...createAdsSessionState({ isFirstLaunchSession: false }),
			pendingLaunchOpportunity: true,
			meaningfulSessionCount: 1,
		}
		const { result, state: next } = await tryShowInterstitial(
			state,
			'launch_threshold',
			{ sdkReady: true },
		)
		expect(result.shown).toBe(false)
		expect(result).toMatchObject({
			reason: ADS_ELIGIBILITY_REASONS.AD_NOT_READY,
		})
		expect(next.pendingLaunchOpportunity).toBe(true)
		expect(preloadInterstitialAd).toHaveBeenCalled()
	})
})
