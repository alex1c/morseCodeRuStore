/**
 * Public ads module surface (Phase R1).
 */

export { AdsProvider, useAds } from './AdsProvider'
export { BannerAdSlot } from './BannerAdSlot'
export {
	BANNER_MAX_AUTO_RETRIES,
	BANNER_RETRY_DELAYS_MS,
	INTERSTITIAL_GLOBAL_COOLDOWN_MS,
	INTERSTITIAL_MAX_PER_SESSION,
	MIN_MEANINGFUL_SESSIONS_FOR_INTERSTITIAL,
} from './adsMonetizationParams'
export {
	createAdsSessionState,
	evaluateInterstitialEligibility,
	markInterstitialShown,
	consumeLaunchOpportunity,
	setPendingLaunchOpportunity,
	type AdsSessionState,
	type InterstitialTrigger,
	type InterstitialDecision,
} from './adsSessionPolicy'
export { ADS_ELIGIBILITY_REASONS } from './eligibilityReasons'
export {
	countMeaningfulSessions,
	tryShowInterstitial,
} from './interstitialController'
export {
	runAfterInterstitial,
	useRunAfterInterstitial,
	resetInterstitialNavigationLockForTests,
	isInterstitialNavigationLockedForTests,
} from './runAfterInterstitial'
export {
	createAdOpportunity,
	cancelAdOpportunity,
	cancelActiveAdOpportunity,
	isAdOpportunityLive,
	getActiveAdOpportunity,
	resetAdOpportunityForTests,
} from './adOpportunity'
export {
	acquirePlaybackProtection,
	isPlaybackProtected,
	resetPlaybackProtectionForTests,
	subscribePlaybackProtection,
} from './playbackProtection'
export {
	preloadInterstitialAd,
	presentReadyInterstitial,
	isInterstitialReady,
	isInterstitialShowUnsafe,
	getInterstitialStorePhase,
	injectReadyInterstitialForTests,
	resetInterstitialStoreForTests,
	disposeInterstitialStore,
	reopenInterstitialStore,
} from './interstitialReadyStore'
export {
	useAdsProtectedFlow,
	useAdsProtectionFlag,
} from './useAdsProtectedFlow'
export {
	applyColdLaunchIncrement,
	pickLaunchThreshold,
	recordMeaningfulColdLaunch,
	resetColdLaunchRuntimeFlagForTests,
	LAUNCH_THRESHOLD_MIN,
	LAUNCH_THRESHOLD_MAX,
} from './launchCounter'
export {
	createBannerRetryScheduler,
} from './bannerRetryScheduler'
export { createBannerImpressionGate } from './bannerImpressionGate'
export { createBannerFocusSession } from './bannerFocusSession'
export {
	loadYandexAds,
	getYandexAdsModule,
	initializeYandexAds,
	resetYandexAdsModuleCache,
	__resetYandexAdsCacheForTests,
	__setYandexAdsModuleForTests,
} from './yandexAdsNative'
export {
	INTERSTITIAL_PRELOAD_TIMEOUT_MS,
	getInterstitialLoadGenerationForTests,
} from './interstitialReadyStore'
