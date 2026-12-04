/**
 * Sticky banner slot pinned via Screen `footer` (outside ScrollView).
 * Load policy: bannerFocusSession + bounded retry 30s/60s/120s.
 * Impression analytics only on SDK onAdImpression via impression gate.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import {
	AppState,
	Dimensions,
	Keyboard,
	StyleSheet,
	View,
	type AppStateStatus,
	type StyleProp,
	type ViewStyle,
} from 'react-native'
import { useFocusEffect, useIsFocused } from '@react-navigation/native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { trackAnalyticsEvent, ANALYTICS_EVENTS } from '@/src/analytics'
import {
	areStoreAdsChannelEnabled,
	getActiveStoreId,
} from '@/src/config/active-store'
import {
	resolveBannerUnitId,
	type BannerPlacement,
} from '@/src/config/ads'
import { getOptionalSdkPermissions } from '@/src/privacy/optional-sdk-sync'
import { spacing } from '@/src/theme'

import { useAds } from './AdsProvider'
import { createBannerFocusSession } from './bannerFocusSession'
import { createBannerImpressionGate } from './bannerImpressionGate'
import { createBannerRetryScheduler } from './bannerRetryScheduler'
import { normalizeAdErrorBucket } from './errorBuckets'
import { loadYandexAds } from './yandexAdsNative'

type BannerAdSlotProps = {
	placement: BannerPlacement
	style?: StyleProp<ViewStyle>
	/** When false (default for Morse stack), apply full bottom safe-area. */
	aboveTabBar?: boolean
}

export function BannerAdSlot ({
	placement,
	style,
	aboveTabBar = false,
}: BannerAdSlotProps) {
	const insets = useSafeAreaInsets()
	const isFocused = useIsFocused()
	const { ready, sdkAvailable } = useAds()
	const sessionRef = useRef(createBannerFocusSession())
	const retryRef = useRef(createBannerRetryScheduler())
	const impressionGateRef = useRef(createBannerImpressionGate())
	const [adSize, setAdSize] = useState<unknown>(null)
	const [failed, setFailed] = useState(false)
	const [loaded, setLoaded] = useState(false)
	const [requestKey, setRequestKey] = useState(0)
	const [focusEpoch, setFocusEpoch] = useState(0)
	const unitId = areStoreAdsChannelEnabled()
		? resolveBannerUnitId(placement)
		: null
	const [keyboardOpen, setKeyboardOpen] = useState(false)
	const requestedKeyRef = useRef<number | null>(null)

	const cancelRetry = useCallback(() => {
		retryRef.current.cancel()
	}, [])

	const canServeAdsNow = useCallback((): boolean => {
		return (
			Boolean(unitId) &&
			areStoreAdsChannelEnabled() &&
			getOptionalSdkPermissions().adsAllowed &&
			ready &&
			sdkAvailable &&
			!sessionRef.current.isDisposed() &&
			sessionRef.current.isFocused() &&
			AppState.currentState === 'active'
		)
	}, [ready, sdkAvailable, unitId])

	const scheduleBoundedRetry = useCallback(() => {
		const store = getActiveStoreId()
		const result = retryRef.current.scheduleAfterFailure((attempt) => {
			if (!canServeAdsNow()) {
				return
			}
			const plan = sessionRef.current.prepareTimedRetry()
			if (!plan) {
				return
			}
			trackAnalyticsEvent(ANALYTICS_EVENTS.BANNER_RETRY, {
				store,
				format: 'banner',
				placement,
				retry_attempt: attempt,
				outcome: 'retry',
			})
			impressionGateRef.current.reset()
			requestedKeyRef.current = null
			setFailed(false)
			setLoaded(false)
			setAdSize(null)
			setRequestKey(plan.requestKey)
			setFocusEpoch((value) => value + 1)
		})
		if (result.kind === 'exhausted') {
			trackAnalyticsEvent(ANALYTICS_EVENTS.BANNER_RETRY_EXHAUSTED, {
				store,
				format: 'banner',
				placement,
				outcome: 'exhausted',
			})
		}
	}, [canServeAdsNow, placement])

	useEffect(() => {
		const show = Keyboard.addListener('keyboardDidShow', () => {
			setKeyboardOpen(true)
		})
		const hide = Keyboard.addListener('keyboardDidHide', () => {
			setKeyboardOpen(false)
		})
		return () => {
			show.remove()
			hide.remove()
		}
	}, [])

	useEffect(() => {
		const onAppState = (next: AppStateStatus) => {
			if (next !== 'active') {
				cancelRetry()
			}
		}
		const sub = AppState.addEventListener('change', onAppState)
		return () => {
			sub.remove()
		}
	}, [cancelRetry])

	useFocusEffect(
		useCallback(() => {
			cancelRetry()
			retryRef.current.resetAttempts()
			const plan = sessionRef.current.onFocus()
			trackAnalyticsEvent(ANALYTICS_EVENTS.BANNER_LIFECYCLE, {
				store: getActiveStoreId(),
				format: 'banner',
				placement,
				outcome: 'focus',
			})
			if (plan.retriedAfterBlur) {
				impressionGateRef.current.reset()
				requestedKeyRef.current = null
				setFailed(false)
				setLoaded(false)
				setAdSize(null)
				setRequestKey(plan.requestKey)
			}
			if (plan.shouldStartLoad) {
				setFocusEpoch((value) => value + 1)
			}
			return () => {
				cancelRetry()
				sessionRef.current.onBlur()
				trackAnalyticsEvent(ANALYTICS_EVENTS.BANNER_LIFECYCLE, {
					store: getActiveStoreId(),
					format: 'banner',
					placement,
					outcome: 'blur',
				})
			}
		}, [cancelRetry, placement]),
	)

	useEffect(() => {
		const session = sessionRef.current
		const retry = retryRef.current
		return () => {
			retry.dispose()
			session.dispose()
		}
	}, [])

	useEffect(() => {
		if (
			!unitId ||
			!getOptionalSdkPermissions().adsAllowed ||
			!areStoreAdsChannelEnabled() ||
			!ready ||
			!sdkAvailable
		) {
			cancelRetry()
		}
	}, [cancelRetry, ready, sdkAvailable, unitId])

	// Request sticky size + remount BannerView when focus epoch / key changes.
	useEffect(() => {
		if (!canServeAdsNow() || !unitId || !isFocused || keyboardOpen) {
			return
		}
		if (!sessionRef.current.canStartLoad()) {
			return
		}
		if (!sessionRef.current.markLoadStarted()) {
			return
		}
		const key = sessionRef.current.getRequestKey()
		if (requestedKeyRef.current === key) {
			return
		}
		requestedKeyRef.current = key
		const store = getActiveStoreId()
		const yandex = loadYandexAds()
		if (!yandex) {
			sessionRef.current.markLoadFailed()
			setFailed(true)
			return
		}
		let cancelled = false
		trackAnalyticsEvent(ANALYTICS_EVENTS.BANNER_REQUESTED, {
			store,
			format: 'banner',
			placement,
			outcome: 'requested',
		})
		trackAnalyticsEvent(ANALYTICS_EVENTS.AD_REQUEST, {
			store,
			format: 'banner',
			placement,
			outcome: 'requested',
		})
		const width = Math.floor(Dimensions.get('window').width)
		void yandex.BannerAdSize.stickySize(width)
			.then((size) => {
				if (cancelled || sessionRef.current.isDisposed()) {
					return
				}
				setAdSize(size)
				setRequestKey(key)
			})
			.catch((error: unknown) => {
				if (cancelled || sessionRef.current.isDisposed()) {
					return
				}
				sessionRef.current.markLoadFailed()
				setFailed(true)
				setAdSize(null)
				trackAnalyticsEvent(ANALYTICS_EVENTS.BANNER_LOAD_FAILED, {
					store,
					format: 'banner',
					placement,
					error_bucket: normalizeAdErrorBucket(error),
					outcome: 'size_failed',
				})
				scheduleBoundedRetry()
			})
		return () => {
			cancelled = true
		}
	}, [
		canServeAdsNow,
		focusEpoch,
		isFocused,
		keyboardOpen,
		placement,
		scheduleBoundedRetry,
		unitId,
	])

	const handleLoaded = useCallback(() => {
		const key = requestKey
		sessionRef.current.markLoadSucceeded()
		retryRef.current.resetAttempts()
		impressionGateRef.current.onLoaded(key)
		setLoaded(true)
		setFailed(false)
		trackAnalyticsEvent(ANALYTICS_EVENTS.BANNER_LOADED, {
			store: getActiveStoreId(),
			format: 'banner',
			placement,
			outcome: 'loaded',
		})
		trackAnalyticsEvent(ANALYTICS_EVENTS.AD_LOADED, {
			store: getActiveStoreId(),
			format: 'banner',
			placement,
			outcome: 'loaded',
		})
	}, [placement, requestKey])

	const handleFailed = useCallback(
		(event: unknown) => {
			sessionRef.current.markLoadFailed()
			setFailed(true)
			setLoaded(false)
			trackAnalyticsEvent(ANALYTICS_EVENTS.BANNER_LOAD_FAILED, {
				store: getActiveStoreId(),
				format: 'banner',
				placement,
				error_bucket: normalizeAdErrorBucket(event),
				outcome: 'load_failed',
			})
			const bucket = normalizeAdErrorBucket(event)
			if (bucket === 'no_fill') {
				trackAnalyticsEvent(ANALYTICS_EVENTS.AD_NO_FILL, {
					store: getActiveStoreId(),
					format: 'banner',
					placement,
					outcome: 'no_fill',
				})
			}
			scheduleBoundedRetry()
		},
		[placement, scheduleBoundedRetry],
	)

	const handleImpression = useCallback(() => {
		const key = requestKey
		if (!impressionGateRef.current.onImpression(key)) {
			return
		}
		trackAnalyticsEvent(ANALYTICS_EVENTS.BANNER_IMPRESSION, {
			store: getActiveStoreId(),
			format: 'banner',
			placement,
			outcome: 'impressed',
		})
		trackAnalyticsEvent(ANALYTICS_EVENTS.AD_IMPRESSION, {
			store: getActiveStoreId(),
			format: 'banner',
			placement,
			outcome: 'impressed',
		})
	}, [placement, requestKey])

	if (
		!unitId ||
		!ready ||
		!sdkAvailable ||
		!getOptionalSdkPermissions().adsAllowed ||
		keyboardOpen ||
		failed ||
		!adSize
	) {
		return null
	}

	const yandex = loadYandexAds()
	if (!yandex) {
		return null
	}

	const { BannerView } = yandex
	const bottomPad = aboveTabBar
		? spacing.sm
		: Math.max(insets.bottom, spacing.md)

	return (
		<View
			style={[
				styles.container,
				{ paddingBottom: bottomPad },
				style,
			]}
			accessibilityElementsHidden
			importantForAccessibility="no-hide-descendants"
			pointerEvents={loaded ? 'auto' : 'none'}
		>
			<BannerView
				key={`banner-${placement}-${requestKey}`}
				size={adSize as never}
				adRequest={{ adUnitId: unitId }}
				onAdLoaded={handleLoaded}
				onAdFailedToLoad={handleFailed}
				onAdImpression={handleImpression}
				style={styles.banner}
			/>
		</View>
	)
}

const styles = StyleSheet.create({
	container: {
		alignItems: 'center',
		width: '100%',
		paddingTop: spacing.sm,
	},
	banner: {
		width: '100%',
		minHeight: 50,
	},
})
