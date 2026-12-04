/**
 * Ads React context — session policy, SDK init, protected flows, interstitial.
 * Initializes Yandex only after store channel + advertising availability allow it.
 * MobileAds.setUserConsent follows yandexUserConsent, never adsAllowed.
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
import { areStoreAdsChannelEnabled, getActiveStoreId } from '@/src/config/active-store'
import { isAdsTestMode } from '@/src/config/ads'
import {
	applyYandexLocationConsentDenied,
	applyYandexUserConsent,
} from '@/src/privacy/sdk-consent-bridge'
import {
	bootstrapRustoreAdsConsent,
} from '@/src/privacy/rustore-ads-consent'
import {
	getOptionalSdkPermissions,
	subscribeOptionalSdkPermissions,
	type OptionalSdkPermissions,
} from '@/src/privacy/optional-sdk-sync'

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
import { recordMeaningfulColdLaunch } from './launchCounter'
import { loadYandexAds } from './yandexAdsNative'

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
	requestInterstitial: (trigger: InterstitialTrigger) => Promise<boolean>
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
	requestInterstitial: async () => false,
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
	const preloadGeneration = useRef(0)

	useEffect(() => {
		sessionRef.current = session
	}, [session])

	useEffect(() => {
		return subscribeOptionalSdkPermissions((next) => {
			setAdsAllowed(next.adsAllowed)
			applyAuthoritativeYandexUserConsent(next)
			if (!next.adsAllowed) {
				initGeneration.current += 1
				setSdkAvailable(false)
				setReady(false)
				setSession((current) => consumeLaunchOpportunity(current))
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
					setSession((current) => ({
						...current,
						isFirstLaunchSession: seen !== '1',
					}))
				}
			} catch {
				// Default to cautious first-launch blocking.
			}

			const launch = await recordMeaningfulColdLaunch()
			if (!cancelled && launch.thresholdReached) {
				setSession((current) =>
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
			setSession((current) => setAppActive(current, next === 'active'))
		}
		const sub = AppState.addEventListener('change', onAppState)
		return () => {
			sub.remove()
		}
	}, [])

	useEffect(() => {
		const show = Keyboard.addListener('keyboardDidShow', () => {
			setSession((current) => setKeyboardVisible(current, true))
		})
		const hide = Keyboard.addListener('keyboardDidHide', () => {
			setSession((current) => setKeyboardVisible(current, false))
		})
		return () => {
			show.remove()
			hide.remove()
		}
	}, [])

	// Manual SDK init after consent flags are applied.
	useEffect(() => {
		if (!adsAllowed || !areStoreAdsChannelEnabled()) {
			setReady(false)
			setSdkAvailable(false)
			return
		}
		const generation = ++initGeneration.current
		let cancelled = false
		void (async () => {
			const store = getActiveStoreId()
			try {
				applyAuthoritativeYandexUserConsent()
				const sdk = loadYandexAds()
				if (!sdk) {
					if (!cancelled && generation === initGeneration.current) {
						setSdkAvailable(false)
						setReady(true)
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
				setSdkAvailable(true)
				setReady(true)
				trackAnalyticsEvent(ANALYTICS_EVENTS.SDK_INIT, {
					store,
					format: 'sdk',
					outcome: 'ok',
				})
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
		}
	}, [adsAllowed])

	const recordInteraction = useCallback((amount = 1) => {
		setSession((current) => recordAdsInteraction(current, amount))
	}, [])

	const enterProtected = useCallback(() => {
		setSession((current) => enterProtectedFlow(current))
	}, [])

	const exitProtected = useCallback(() => {
		setSession((current) => exitProtectedFlow(current))
	}, [])

	const setOnboarding = useCallback((active: boolean) => {
		setSession((current) => setOnboardingActive(current, active))
	}, [])

	const setTrainingActive = useCallback((active: boolean) => {
		setSession((current) => setTrainingActiveFlag(current, active))
	}, [])

	const setAudioActive = useCallback((active: boolean) => {
		setSession((current) => setAudioActiveFlag(current, active))
	}, [])

	const markMainReached = useCallback(async () => {
		try {
			await AsyncStorage.setItem(ADS_FIRST_LAUNCH_STORAGE_KEY, '1')
		} catch {
			// Ignore persistence failures.
		}
		setSession((current) => ({
			...current,
			isFirstLaunchSession: false,
		}))
	}, [])

	const armLaunchOpportunity = useCallback(() => {
		setSession((current) => setPendingLaunchOpportunity(current, true))
	}, [])

	const requestInterstitial = useCallback(
		async (trigger: InterstitialTrigger): Promise<boolean> => {
			if (showingRef.current) {
				return false
			}
			showingRef.current = true
			try {
				const { result, state: next } = await tryShowInterstitial(
					sessionRef.current,
					trigger,
					{
						sdkReady: sdkAvailable && ready,
						showInProgress: false,
						getCurrentState: () => sessionRef.current,
						shouldAbort: () => !getOptionalSdkPermissions().adsAllowed,
					},
				)
				setSession(next)
				// Reload after a completed show — next opportunity needs a fresh ad.
				if (result.shown) {
					preloadGeneration.current += 1
				}
				return result.shown
			} finally {
				showingRef.current = false
			}
		},
		[ready, sdkAvailable],
	)

	const value = useMemo<AdsContextValue>(
		() => ({
			ready,
			sdkAvailable,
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
			ready,
			sdkAvailable,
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
