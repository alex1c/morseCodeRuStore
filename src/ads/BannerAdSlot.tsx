/**
 * Sticky banner slot pinned via Screen `footer` (outside ScrollView).
 *
 * Native BannerView is mounted only while the host screen is focused.
 * Retry budget is session-lifetime for this slot instance (not reset on blur).
 * Impression analytics only on SDK onAdImpression via generation-owned gate.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import type { BannerCallbackOwner } from './bannerImpressionGate'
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
	const instanceGenRef = useRef(0)
	const [adSize, setAdSize] = useState<unknown>(null)
	const [failed, setFailed] = useState(false)
	const [loaded, setLoaded] = useState(false)
	const [requestKey, setRequestKey] = useState(0)
	const [focusEpoch, setFocusEpoch] = useState(0)
	const [nativeMounted, setNativeMounted] = useState(false)
	const unitId = areStoreAdsChannelEnabled()
		? resolveBannerUnitId(placement)
		: null
	const [keyboardOpen, setKeyboardOpen] = useState(false)
	const requestedKeyRef = useRef<number | null>(null)
	const retryCallbackRef = useRef<((attempt: number) => void) | null>(null)

	const cancelPendingRetryTimer = useCallback(() => {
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
		const onFire = (attempt: number) => {
			if (!canServeAdsNow()) {
				// Keep budget; resume path / next focus can continue.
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
			instanceGenRef.current += 1
			setFailed(false)
			setLoaded(false)
			setAdSize(null)
			setRequestKey(plan.requestKey)
			setFocusEpoch((value) => value + 1)
		}
		retryCallbackRef.current = onFire
		const result = retryRef.current.scheduleAfterFailure(onFire)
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
				retryRef.current.pause()
				return
			}
			const resumed = retryRef.current.resume()
			if (resumed?.kind === 'scheduled') {
				trackAnalyticsEvent(ANALYTICS_EVENTS.BANNER_LIFECYCLE, {
					store: getActiveStoreId(),
					format: 'banner',
					placement,
					outcome: 'retry_resumed',
				})
			}
		}
		const sub = AppState.addEventListener('change', onAppState)
		return () => {
			sub.remove()
		}
	}, [placement])

	useFocusEffect(
		useCallback(() => {
			const plan = sessionRef.current.onFocus()
			trackAnalyticsEvent(ANALYTICS_EVENTS.BANNER_LIFECYCLE, {
				store: getActiveStoreId(),
				format: 'banner',
				placement,
				outcome: 'focus',
			})
			// Resume budgeted retry if it was paused while away / backgrounded.
			retryRef.current.resume()
			setNativeMounted(true)
			if (plan.shouldStartLoad) {
				// Fresh focus load after native release (success→blur→focus).
				impressionGateRef.current.reset()
				requestedKeyRef.current = null
				instanceGenRef.current += 1
				setFailed(false)
				setLoaded(false)
				setAdSize(null)
				setRequestKey(plan.requestKey)
				setFocusEpoch((value) => value + 1)
			}
			return () => {
				// Pause retry (keep budget); release native ownership.
				retryRef.current.pause()
				sessionRef.current.onBlur()
				sessionRef.current.markNativeReleased()
				setNativeMounted(false)
				setAdSize(null)
				instanceGenRef.current += 1
				impressionGateRef.current.invalidate('blur')
				trackAnalyticsEvent(ANALYTICS_EVENTS.BANNER_LIFECYCLE, {
					store: getActiveStoreId(),
					format: 'banner',
					placement,
					outcome: 'blur',
				})
			}
		}, [placement]),
	)

	useEffect(() => {
		const session = sessionRef.current
		const retry = retryRef.current
		const gate = impressionGateRef.current
		return () => {
			retry.dispose()
			session.dispose()
			gate.invalidate('unmount')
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
			cancelPendingRetryTimer()
		}
	}, [cancelPendingRetryTimer, ready, sdkAvailable, unitId])

	// App-level sticky size request when focused and eligible.
	useEffect(() => {
		if (
			!canServeAdsNow() ||
			!unitId ||
			!isFocused ||
			!nativeMounted ||
			keyboardOpen
		) {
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
		const generation = instanceGenRef.current
		if (!yandex) {
			sessionRef.current.markLoadFailed()
			// Defer setState out of the synchronous effect body (lint).
			queueMicrotask(() => {
				if (generation === instanceGenRef.current) {
					setFailed(true)
				}
			})
			return
		}
		let cancelled = false
		trackAnalyticsEvent(ANALYTICS_EVENTS.BANNER_REQUESTED, {
			store,
			format: 'banner',
			placement,
			outcome: 'app_request',
		})
		trackAnalyticsEvent(ANALYTICS_EVENTS.AD_REQUEST, {
			store,
			format: 'banner',
			placement,
			outcome: 'app_request',
		})
		const width = Math.floor(Dimensions.get('window').width)
		void yandex.BannerAdSize.stickySize(width)
			.then((size) => {
				if (
					cancelled ||
					sessionRef.current.isDisposed() ||
					generation !== instanceGenRef.current
				) {
					return
				}
				bannerOwnerRef.current =
					impressionGateRef.current.createOwner(key)
				setAdSize(size)
				setRequestKey(key)
			})
			.catch((error: unknown) => {
				if (
					cancelled ||
					sessionRef.current.isDisposed() ||
					generation !== instanceGenRef.current
				) {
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
		nativeMounted,
		placement,
		scheduleBoundedRetry,
		unitId,
	])

	/** Captured at native mount decision time — handlers close over this ref. */
	const bannerOwnerRef = useRef<BannerCallbackOwner | null>(null)

	const handleLoaded = useCallback(() => {
		const owner = bannerOwnerRef.current
		if (!owner || !impressionGateRef.current.onLoaded(owner)) {
			return
		}
		sessionRef.current.markLoadSucceeded()
		retryRef.current.resetAttempts()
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
	}, [placement])

	const handleFailed = useCallback(
		(event: unknown) => {
			const owner = bannerOwnerRef.current
			if (!owner || !impressionGateRef.current.onFailed(owner)) {
				return
			}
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
		const owner = bannerOwnerRef.current
		if (!owner || !impressionGateRef.current.onImpression(owner)) {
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
	}, [placement])

	// Focus-only native ownership: blurred screens must not keep BannerView.
	if (
		!unitId ||
		!ready ||
		!sdkAvailable ||
		!getOptionalSdkPermissions().adsAllowed ||
		!isFocused ||
		!nativeMounted ||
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
