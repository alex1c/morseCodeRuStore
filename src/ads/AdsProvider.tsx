/**
 * Ads React context — session policy, SDK init, protected flows, interstitial.
 * Initializes Yandex only after store channel + advertising availability allow it.
 * MobileAds.setUserConsent follows yandexUserConsent, never adsAllowed.
 *
 * Interstitials are preload-first: user transitions never await network load.
 */

import AsyncStorage from '@react-native-async-storage/async-storage'
import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
	type ReactNode,
} from 'react'
import { AppState, Keyboard, type AppStateStatus } from 'react-native'

import { ANALYTICS_EVENTS, trackAnalyticsEvent } from '@/src/analytics'
import {
	areStoreAdsChannelEnabled,
	getActiveStoreId,
} from '@/src/config/active-store'
import { isAdsTestMode } from '@/src/config/ads'
import {
	applyYandexLocationConsentDenied,
	applyYandexUserConsent,
} from '@/src/privacy/sdk-consent-bridge'
import { bootstrapRustoreAdsConsent } from '@/src/privacy/rustore-ads-consent'
import {
	getOptionalSdkPermissions,
	subscribeOptionalSdkPermissions,
	type OptionalSdkPermissions,
} from '@/src/privacy/optional-sdk-sync'

import {
	cancelActiveAdOpportunity,
	type AdOpportunity,
} from './adOpportunity'
import { ADS_FIRST_LAUNCH_STORAGE_KEY } from './adsStorageKeys'
import {
	consumeLaunchOpportunity,
	createAdsSessionState,
	enterProtectedFlow,
	exitProtectedFlow,
	recordAdsInteraction,
	setAppActive,
	setAudioActiveFlag,
	setKeyboardVisible,
	setOnboardingActive,
	setPendingLaunchOpportunity,
	setTrainingActiveFlag,
	type AdsSessionState,
	type InterstitialTrigger,
} from './adsSessionPolicy'
import { tryShowInterstitial } from './interstitialController'
import {
	disposeInterstitialStore,
	setInterstitialAppActive,
	setInterstitialRuntimeReady,
	preloadInterstitialAd,
	reopenInterstitialStore,
} from './interstitialReadyStore'
import { recordMeaningfulColdLaunch } from './launchCounter'
import {
	isPlaybackProtected,
	subscribePlaybackProtection,
} from './playbackProtection'
import { loadYandexAds } from './yandexAdsNative'

export type RequestInterstitialResult = {
	shown: boolean
	missingTerminal?: boolean
	continuation: 'safe' | 'unsafe'
}

type AdsContextValue = {
	ready: boolean
	sdkAvailable: boolean
	session: AdsSessionState
	recordInteraction: (amount?: number) => void
	enterProtected: () => void
	exitProtected: () => void
	setOnboarding: (active: boolean) => void
	setTrainingActive: (active: boolean) => void
	setAudioActive: (active: boolean) => void
	requestInterstitial: (
		trigger: InterstitialTrigger,
		options?: {
			opportunity?: AdOpportunity | null
			routeKey?: string | null
		},
	) => Promise<RequestInterstitialResult>
	markMainReached: () => Promise<void>
	armLaunchOpportunity: () => void
}

const AdsContext = createContext<AdsContextValue>({
	ready: false,
	sdkAvailable: false,
	session: createAdsSessionState(),
	recordInteraction: () => undefined,
	enterProtected: () => undefined,
	exitProtected: () => undefined,
	setOnboarding: () => undefined,
	setTrainingActive: () => undefined,
	setAudioActive: () => undefined,
	requestInterstitial: async () => ({
		shown: false,
		continuation: 'safe',
	}),
	markMainReached: async () => undefined,
	armLaunchOpportunity: () => undefined,
})

type AdsProviderProps = {
	children: ReactNode
}

function applyAuthoritativeYandexUserConsent (
	permissions: OptionalSdkPermissions = getOptionalSdkPermissions(),
): void {
	applyYandexUserConsent(
		permissions.yandexUserConsent ? 'granted' : 'denied',
		{ force: true },
	)
	applyYandexLocationConsentDenied({ force: true })
}

function patchSessionRef (
	sessionRef: { current: AdsSessionState },
	setSession: (
		value:
			| AdsSessionState
			| ((current: AdsSessionState) => AdsSessionState),
	) => void,
	updater: (current: AdsSessionState) => AdsSessionState,
): void {
	// Keep sessionRef synchronous for eligibility reads during show.
	const next = updater(sessionRef.current)
	sessionRef.current = next
	setSession(next)
}

export function AdsProvider ({ children }: AdsProviderProps) {
	const [session, setSession] = useState<AdsSessionState>(() =>
		createAdsSessionState({ isFirstLaunchSession: true }),
	)
	const [ready, setReady] = useState(false)
	const [sdkAvailable, setSdkAvailable] = useState(false)
	const [adsAllowed, setAdsAllowed] = useState(
		() => getOptionalSdkPermissions().adsAllowed,
	)
	const sessionRef = useRef(session)
	const showingRef = useRef(false)
	const initGeneration = useRef(0)

	useEffect(() => {
		sessionRef.current = session
	}, [session])

	useEffect(() => {
		return subscribeOptionalSdkPermissions((next) => {
			setAdsAllowed(next.adsAllowed)
			applyAuthoritativeYandexUserConsent(next)
			if (!next.adsAllowed) {
				initGeneration.current += 1
				cancelActiveAdOpportunity('consent_revoked')
				disposeInterstitialStore()
				setSdkAvailable(false)
				setReady(false)
				patchSessionRef(sessionRef, setSession, (current) =>
					consumeLaunchOpportunity(current),
				)
			}
		})
	}, [])

	useEffect(() => {
		let cancelled = false
		void (async () => {
			await bootstrapRustoreAdsConsent()
			if (cancelled) {
				return
			}
			try {
				const seen = await AsyncStorage.getItem(
					ADS_FIRST_LAUNCH_STORAGE_KEY,
				)
				if (!cancelled) {
					patchSessionRef(sessionRef, setSession, (current) => ({
						...current,
						isFirstLaunchSession: seen !== '1',
					}))
				}
			} catch {
				// Default to cautious first-launch blocking.
			}

			const launch = await recordMeaningfulColdLaunch()
			if (!cancelled && launch.thresholdReached) {
				patchSessionRef(sessionRef, setSession, (current) =>
					setPendingLaunchOpportunity(current, true),
				)
			}
		})()
		return () => {
			cancelled = true
		}
	}, [])

	useEffect(() => {
		const onAppState = (next: AppStateStatus) => {
			const active = next === 'active'
			setInterstitialAppActive(active)
			patchSessionRef(sessionRef, setSession, (current) =>
				setAppActive(current, active),
			)
			if (!active) {
				cancelActiveAdOpportunity('app_background')
			}
		}
		const sub = AppState.addEventListener('change', onAppState)
		return () => {
			sub.remove()
		}
	}, [])

	useEffect(() => {
		const show = Keyboard.addListener('keyboardDidShow', () => {
			patchSessionRef(sessionRef, setSession, (current) =>
				setKeyboardVisible(current, true),
			)
		})
		const hide = Keyboard.addListener('keyboardDidHide', () => {
			patchSessionRef(sessionRef, setSession, (current) =>
				setKeyboardVisible(current, false),
			)
		})
		return () => {
			show.remove()
			hide.remove()
		}
	}, [])

	// Mirror token-based Morse output protection into session for React UI.
	useEffect(() => {
		return subscribePlaybackProtection((active) => {
			patchSessionRef(sessionRef, setSession, (current) =>
				setAudioActiveFlag(current, active || isPlaybackProtected()),
			)
		})
	}, [])

	const channelEnabled = adsAllowed && areStoreAdsChannelEnabled()

	// Manual SDK init after consent flags are applied.
	useEffect(() => {
		if (!channelEnabled) {
			return
		}
		const generation = ++initGeneration.current
		let cancelled = false
		// Re-open store after prior dispose (consent revoke / remount).
		reopenInterstitialStore()
		setInterstitialRuntimeReady(false)
		void (async () => {
			const store = getActiveStoreId()
			// Reset gates asynchronously before initialize (avoids sync setState-in-effect).
			if (!cancelled && generation === initGeneration.current) {
				setSdkAvailable(false)
				setReady(false)
			}
			try {
				applyAuthoritativeYandexUserConsent()
				const sdk = loadYandexAds()
				if (!sdk) {
					if (!cancelled && generation === initGeneration.current) {
						setSdkAvailable(false)
						setReady(true)
						trackAnalyticsEvent(ANALYTICS_EVENTS.AD_ERROR, {
							store,
							format: 'sdk',
							outcome: 'sdk_unavailable',
							error_bucket: 'sdk_missing',
						})
					}
					return
				}
				if (isAdsTestMode()) {
					try {
						sdk.MobileAds.enableLogging(true)
					} catch {
						// Optional.
					}
				}
				await sdk.MobileAds.initialize()
				if (cancelled || generation !== initGeneration.current) {
					return
				}
				// Refusal must win races after async initialize.
				applyAuthoritativeYandexUserConsent()
				setSdkAvailable(true)
				setReady(true)
				trackAnalyticsEvent(ANALYTICS_EVENTS.SDK_INIT, {
					store,
					format: 'sdk',
					outcome: 'ok',
				})
				// Background preload — never awaited on user navigation.
				setInterstitialRuntimeReady(true)
				preloadInterstitialAd({ force: true })
			} catch {
				if (!cancelled && generation === initGeneration.current) {
					setSdkAvailable(false)
					setReady(true)
					trackAnalyticsEvent(ANALYTICS_EVENTS.SDK_INIT_FAILED, {
						store,
						format: 'sdk',
						outcome: 'failed',
						error_bucket: 'sdk_error',
					})
				}
			}
		})()
		return () => {
			cancelled = true
			initGeneration.current += 1
			setInterstitialRuntimeReady(false)
			cancelActiveAdOpportunity('provider_teardown')
			disposeInterstitialStore()
		}
	}, [channelEnabled])

	const effectiveReady = channelEnabled ? ready : false
	const effectiveSdkAvailable = channelEnabled ? sdkAvailable : false

	const recordInteraction = useCallback((amount = 1) => {
		patchSessionRef(sessionRef, setSession, (current) =>
			recordAdsInteraction(current, amount),
		)
	}, [])

	const enterProtected = useCallback(() => {
		patchSessionRef(sessionRef, setSession, (current) =>
			enterProtectedFlow(current),
		)
	}, [])

	const exitProtected = useCallback(() => {
		patchSessionRef(sessionRef, setSession, (current) =>
			exitProtectedFlow(current),
		)
	}, [])

	const setOnboarding = useCallback((active: boolean) => {
		patchSessionRef(sessionRef, setSession, (current) =>
			setOnboardingActive(current, active),
		)
	}, [])

	const setTrainingActive = useCallback((active: boolean) => {
		patchSessionRef(sessionRef, setSession, (current) =>
			setTrainingActiveFlag(current, active),
		)
	}, [])

	const setAudioActive = useCallback((active: boolean) => {
		patchSessionRef(sessionRef, setSession, (current) =>
			setAudioActiveFlag(
				current,
				active || isPlaybackProtected(),
			),
		)
	}, [])

	const markMainReached = useCallback(async () => {
		try {
			await AsyncStorage.setItem(ADS_FIRST_LAUNCH_STORAGE_KEY, '1')
		} catch {
			// Ignore persistence failures.
		}
		patchSessionRef(sessionRef, setSession, (current) => ({
			...current,
			isFirstLaunchSession: false,
		}))
	}, [])

	const armLaunchOpportunity = useCallback(() => {
		patchSessionRef(sessionRef, setSession, (current) =>
			setPendingLaunchOpportunity(current, true),
		)
	}, [])

	const requestInterstitial = useCallback(
		async (
			trigger: InterstitialTrigger,
			options: {
				opportunity?: AdOpportunity | null
				routeKey?: string | null
			} = {},
		): Promise<RequestInterstitialResult> => {
			if (showingRef.current) {
				return { shown: false, continuation: 'safe' }
			}
			showingRef.current = true
			try {
				const { result, state: next } = await tryShowInterstitial(
					sessionRef.current,
					trigger,
					{
						sdkReady: effectiveSdkAvailable && effectiveReady,
						showInProgress: false,
						getCurrentState: () => sessionRef.current,
						shouldAbort: () =>
							!getOptionalSdkPermissions().adsAllowed,
						opportunity: options.opportunity,
						routeKey: options.routeKey,
						correlationId: options.opportunity?.id,
					},
				)
				sessionRef.current = next
				setSession(next)
				return {
					shown: result.shown,
					missingTerminal:
						result.shown && 'missingTerminal' in result
							? Boolean(result.missingTerminal)
							: undefined,
					continuation: result.continuation,
				}
			} finally {
				showingRef.current = false
			}
		},
		[effectiveReady, effectiveSdkAvailable],
	)

	const value = useMemo<AdsContextValue>(
		() => ({
			ready: effectiveReady,
			sdkAvailable: effectiveSdkAvailable,
			session,
			recordInteraction,
			enterProtected,
			exitProtected,
			setOnboarding,
			setTrainingActive,
			setAudioActive,
			requestInterstitial,
			markMainReached,
			armLaunchOpportunity,
		}),
		[
			effectiveReady,
			effectiveSdkAvailable,
			session,
			recordInteraction,
			enterProtected,
			exitProtected,
			setOnboarding,
			setTrainingActive,
			setAudioActive,
			requestInterstitial,
			markMainReached,
			armLaunchOpportunity,
		],
	)

	return (
		<AdsContext.Provider value={value}>{children}</AdsContext.Provider>
	)
}

export function useAds (): AdsContextValue {
	return useContext(AdsContext)
}
