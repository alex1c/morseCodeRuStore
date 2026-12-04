/**
 * Ads feature barrel — re-exports Phase R1 `src/ads` surface.
 * Keeps historical import paths working.
 */

export {
	AdsProvider,
	useAds,
	BannerAdSlot,
	evaluateInterstitialEligibility,
	tryShowInterstitial,
	countMeaningfulSessions,
	runAfterInterstitial,
	useRunAfterInterstitial,
	useAdsProtectedFlow,
	useAdsProtectionFlag,
	ADS_ELIGIBILITY_REASONS,
	INTERSTITIAL_GLOBAL_COOLDOWN_MS,
	INTERSTITIAL_MAX_PER_SESSION,
	MIN_MEANINGFUL_SESSIONS_FOR_INTERSTITIAL,
	initializeYandexAds,
	resetYandexAdsModuleCache,
	type InterstitialTrigger,
} from '@/src/ads'

/** @deprecated Use BannerAdSlot in Screen footer. */
export { BannerAdSlot as AdBanner } from '@/src/ads'
